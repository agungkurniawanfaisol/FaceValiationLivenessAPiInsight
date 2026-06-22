from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import numpy as np


@dataclass(frozen=True)
class MatchResult:
    matched: bool
    employee_id: Optional[int]
    employee_name: Optional[str]
    employee_code: Optional[str]
    confidence_score: float
    best_index: Optional[int]


def cosine_similarity(query: np.ndarray, gallery: np.ndarray) -> np.ndarray:
    """Compute cosine similarity between a query vector and a gallery matrix."""
    if gallery.size == 0:
        return np.array([], dtype=np.float32)

    query_norm = query / (np.linalg.norm(query) + 1e-8)
    gallery_norm = gallery / (np.linalg.norm(gallery, axis=1, keepdims=True) + 1e-8)
    return gallery_norm @ query_norm


class FaceMatcher:
    """Brute-force cosine similarity matcher against an in-memory embedding cache."""

    def __init__(self, threshold: float = 0.5) -> None:
        # ArcFace-style cosine thresholds are deployment-specific. A value of 0.5
        # is only a starting point — tune MATCH_THRESHOLD using real capture data
        # from your cameras before locking it in production.
        self._threshold = threshold

    @property
    def threshold(self) -> float:
        return self._threshold

    def match(
        self,
        query_embedding: np.ndarray,
        gallery_embeddings: np.ndarray,
        employee_ids: np.ndarray,
        employee_names: list[str],
        employee_codes: list[str],
    ) -> MatchResult:
        if gallery_embeddings.size == 0:
            return MatchResult(
                matched=False,
                employee_id=None,
                employee_name=None,
                employee_code=None,
                confidence_score=0.0,
                best_index=None,
            )

        scores = cosine_similarity(query_embedding, gallery_embeddings)
        best_index = int(np.argmax(scores))
        best_score = float(scores[best_index])
        matched = best_score >= self._threshold

        if not matched:
            return MatchResult(
                matched=False,
                employee_id=None,
                employee_name=None,
                employee_code=None,
                confidence_score=best_score,
                best_index=best_index,
            )

        employee_id = int(employee_ids[best_index])
        return MatchResult(
            matched=True,
            employee_id=employee_id,
            employee_name=employee_names[best_index],
            employee_code=employee_codes[best_index],
            confidence_score=best_score,
            best_index=best_index,
        )
