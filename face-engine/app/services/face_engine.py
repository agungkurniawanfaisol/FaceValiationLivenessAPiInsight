from __future__ import annotations

import logging
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from typing import Optional

import cv2
import numpy as np

from app.core.config import Settings
from app.services.embedding_cache import EmbeddingCache
from app.services.face_detector import FaceDetector, DetectedFace
from app.services.face_encoder import FaceEncoder
from app.services.matcher import FaceMatcher, MatchResult

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class VerificationResult:
    matched: bool
    employee_id: Optional[int]
    employee_name: Optional[str]
    employee_code: Optional[str]
    confidence_score: float
    processing_time_ms: float
    face_detected: bool
    error: Optional[str] = None


@dataclass(frozen=True)
class EnrollmentResult:
    success: bool
    embedding: Optional[np.ndarray]
    face_detected: bool
    error: Optional[str] = None


class FaceEngine:
    """Core face pipeline decoupled from HTTP/WebSocket transport."""

    def __init__(
        self,
        settings: Settings,
        detector: FaceDetector,
        encoder: FaceEncoder,
        matcher: FaceMatcher,
        cache: EmbeddingCache,
    ) -> None:
        self._settings = settings
        self._detector = detector
        self._encoder = encoder
        self._matcher = matcher
        self._cache = cache
        self._executor = ThreadPoolExecutor(max_workers=settings.max_workers)

    @property
    def encoder(self) -> FaceEncoder:
        return self._encoder

    @property
    def cache(self) -> EmbeddingCache:
        return self._cache

    @property
    def executor(self) -> ThreadPoolExecutor:
        return self._executor

    def shutdown(self) -> None:
        self._executor.shutdown(wait=False, cancel_futures=True)
        self._detector.close()

    @staticmethod
    def decode_image(image_bytes: bytes) -> np.ndarray:
        array = np.frombuffer(image_bytes, dtype=np.uint8)
        image = cv2.imdecode(array, cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError("Unable to decode image bytes")
        return image

    def _detect_face(self, image_bgr: np.ndarray) -> Optional[DetectedFace]:
        return self._detector.detect_largest_face(image_bgr)

    def enroll_from_image(self, image_bytes: bytes) -> EnrollmentResult:
        try:
            image_bgr = self.decode_image(image_bytes)
        except ValueError as exc:
            return EnrollmentResult(
                success=False,
                embedding=None,
                face_detected=False,
                error=str(exc),
            )

        detected = self._detect_face(image_bgr)
        if detected is None:
            return EnrollmentResult(
                success=False,
                embedding=None,
                face_detected=False,
                error="No face detected in image",
            )

        try:
            embedding = self._encoder.encode(image_bgr, detected)
        except (RuntimeError, ValueError) as exc:
            return EnrollmentResult(
                success=False,
                embedding=None,
                face_detected=True,
                error=str(exc),
            )

        return EnrollmentResult(
            success=True,
            embedding=embedding,
            face_detected=True,
            error=None,
        )

    def verify_from_image(self, image_bytes: bytes) -> VerificationResult:
        started = time.perf_counter()

        try:
            image_bgr = self.decode_image(image_bytes)
        except ValueError as exc:
            elapsed_ms = (time.perf_counter() - started) * 1000
            return VerificationResult(
                matched=False,
                employee_id=None,
                employee_name=None,
                employee_code=None,
                confidence_score=0.0,
                processing_time_ms=elapsed_ms,
                face_detected=False,
                error=str(exc),
            )

        detected = self._detect_face(image_bgr)
        if detected is None:
            elapsed_ms = (time.perf_counter() - started) * 1000
            return VerificationResult(
                matched=False,
                employee_id=None,
                employee_name=None,
                employee_code=None,
                confidence_score=0.0,
                processing_time_ms=elapsed_ms,
                face_detected=False,
                error="No face detected in image",
            )

        try:
            query_embedding = self._encoder.encode(image_bgr, detected)
        except (RuntimeError, ValueError) as exc:
            elapsed_ms = (time.perf_counter() - started) * 1000
            return VerificationResult(
                matched=False,
                employee_id=None,
                employee_name=None,
                employee_code=None,
                confidence_score=0.0,
                processing_time_ms=elapsed_ms,
                face_detected=True,
                error=str(exc),
            )

        snapshot = self._cache.snapshot()
        match: MatchResult = self._matcher.match(
            query_embedding=query_embedding,
            gallery_embeddings=snapshot.embeddings,
            employee_ids=snapshot.employee_ids,
            employee_names=snapshot.employee_names,
            employee_codes=snapshot.employee_codes,
        )

        elapsed_ms = (time.perf_counter() - started) * 1000
        return VerificationResult(
            matched=match.matched,
            employee_id=match.employee_id,
            employee_name=match.employee_name,
            employee_code=match.employee_code,
            confidence_score=match.confidence_score,
            processing_time_ms=elapsed_ms,
            face_detected=True,
            error=None,
        )
