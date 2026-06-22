from __future__ import annotations

import logging
import threading
from dataclasses import dataclass
from typing import Optional

import numpy as np
from sqlalchemy.orm import Session, joinedload

from app.db.models import Employee, FaceEmbedding

logger = logging.getLogger(__name__)


def normalize_embedding(vector: np.ndarray) -> np.ndarray:
    """L2-normalize a single embedding vector for stable cosine matching."""
    normalized = np.asarray(vector, dtype=np.float32).flatten()
    norm = np.linalg.norm(normalized)
    if norm > 0:
        normalized = normalized / norm
    return normalized


@dataclass
class EmbeddingCacheSnapshot:
    embeddings: np.ndarray
    employee_ids: np.ndarray
    employee_names: list[str]
    employee_codes: list[str]
    count: int


class EmbeddingCache:
    """Thread-safe in-memory cache of all active employee embeddings."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._embeddings = np.empty((0, 512), dtype=np.float32)
        self._employee_ids = np.empty((0,), dtype=np.int64)
        self._employee_names: list[str] = []
        self._employee_codes: list[str] = []

    @property
    def count(self) -> int:
        with self._lock:
            return len(self._employee_ids)

    def snapshot(self) -> EmbeddingCacheSnapshot:
        with self._lock:
            return EmbeddingCacheSnapshot(
                embeddings=self._embeddings.copy(),
                employee_ids=self._employee_ids.copy(),
                employee_names=list(self._employee_names),
                employee_codes=list(self._employee_codes),
                count=len(self._employee_ids),
            )

    def load_from_db(self, db: Session) -> int:
        rows = (
            db.query(FaceEmbedding)
            .join(Employee)
            .filter(Employee.is_active.is_(True))
            .options(joinedload(FaceEmbedding.employee))
            .order_by(FaceEmbedding.id.asc())
            .all()
        )

        if not rows:
            with self._lock:
                self._embeddings = np.empty((0, 512), dtype=np.float32)
                self._employee_ids = np.empty((0,), dtype=np.int64)
                self._employee_names = []
                self._employee_codes = []
            logger.info("Embedding cache loaded: 0 embeddings")
            return 0

        embeddings: list[np.ndarray] = []
        employee_ids: list[int] = []
        employee_names: list[str] = []
        employee_codes: list[str] = []

        for row in rows:
            vector = np.frombuffer(row.embedding_bytes, dtype=np.float32)
            if row.embedding_dim and vector.size != row.embedding_dim:
                logger.warning(
                    "Skipping embedding id=%s: dim mismatch (%s vs %s)",
                    row.id,
                    vector.size,
                    row.embedding_dim,
                )
                continue

            embeddings.append(normalize_embedding(vector))
            employee = row.employee
            employee_ids.append(employee.id)
            employee_names.append(employee.name)
            employee_codes.append(employee.employee_code)

        matrix = np.vstack(embeddings).astype(np.float32) if embeddings else np.empty(
            (0, 512), dtype=np.float32
        )
        ids = np.asarray(employee_ids, dtype=np.int64)

        with self._lock:
            self._embeddings = matrix
            self._employee_ids = ids
            self._employee_names = employee_names
            self._employee_codes = employee_codes

        logger.info("Embedding cache loaded: %s embeddings", len(employee_ids))
        return len(employee_ids)

    def refresh(self, db: Session) -> int:
        """Reload the full cache from PostgreSQL (callable after enrollment)."""
        return self.load_from_db(db)

    def add_embedding(
        self,
        employee_id: int,
        employee_name: str,
        employee_code: str,
        embedding: np.ndarray,
    ) -> None:
        """Append a single embedding without a full DB reload."""
        vector = normalize_embedding(embedding)

        with self._lock:
            if self._embeddings.size == 0:
                self._embeddings = vector.reshape(1, -1)
            else:
                self._embeddings = np.vstack([self._embeddings, vector.reshape(1, -1)])

            self._employee_ids = np.append(self._employee_ids, employee_id)
            self._employee_names.append(employee_name)
            self._employee_codes.append(employee_code)

        logger.info("Embedding cache appended for employee_id=%s", employee_id)


def embedding_to_bytes(embedding: np.ndarray) -> tuple[bytes, int]:
    vector = normalize_embedding(embedding)
    return vector.tobytes(), int(vector.size)
