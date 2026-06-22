from __future__ import annotations

import logging
from typing import Optional

import cv2
import numpy as np
from insightface.app import FaceAnalysis
from insightface.app.common import Face

from app.services.face_detector import DetectedFace

logger = logging.getLogger(__name__)


class FaceEncoder:
    """InsightFace recognition encoder.

    The model is loaded once at application startup via ``load()`` and reused
    for every request. Detection is handled separately by MediaPipe; this class
    only runs the ArcFace recognition head on a cropped face region.
    """

    def __init__(self, model_name: str = "buffalo_s") -> None:
        self._model_name = model_name
        self._app: Optional[FaceAnalysis] = None
        self._loaded = False

    @property
    def is_loaded(self) -> bool:
        return self._loaded

    @property
    def model_name(self) -> str:
        return self._model_name

    def load(self) -> None:
        if self._loaded:
            return

        logger.info("Loading InsightFace model '%s' (CPU)", self._model_name)
        app = FaceAnalysis(
            name=self._model_name,
            providers=["CPUExecutionProvider"],
        )
        app.prepare(ctx_id=-1, det_size=(640, 640))
        self._app = app
        self._loaded = True
        logger.info("InsightFace model '%s' ready", self._model_name)

    @staticmethod
    def _estimate_keypoints(bbox: tuple[int, int, int, int]) -> np.ndarray:
        """Fallback 5-point landmarks when Face Mesh keypoints are unavailable."""
        x1, y1, x2, y2 = bbox
        width = x2 - x1
        height = y2 - y1
        return np.array(
            [
                [x1 + 0.35 * width, y1 + 0.35 * height],
                [x1 + 0.65 * width, y1 + 0.35 * height],
                [x1 + 0.50 * width, y1 + 0.55 * height],
                [x1 + 0.35 * width, y1 + 0.80 * height],
                [x1 + 0.65 * width, y1 + 0.80 * height],
            ],
            dtype=np.float32,
        )

    @staticmethod
    def _resolve_keypoints(detected_face: DetectedFace) -> np.ndarray:
        keypoints = detected_face.keypoints
        if keypoints is not None and keypoints.shape == (5, 2):
            return keypoints.astype(np.float32)
        return FaceEncoder._estimate_keypoints(detected_face.bbox)

    def encode(self, image_bgr: np.ndarray, detected_face: DetectedFace) -> np.ndarray:
        if not self._loaded or self._app is None:
            raise RuntimeError("FaceEncoder is not loaded. Call load() at startup.")

        image_rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)
        rec_model = self._app.models.get("recognition")
        if rec_model is None:
            raise RuntimeError("Recognition model not available in InsightFace app")

        face = Face(bbox=np.array(detected_face.bbox, dtype=np.float32))
        face.kps = self._resolve_keypoints(detected_face)

        embedding = rec_model.get(image_rgb, face)
        if embedding is None:
            raise ValueError("Failed to produce face embedding")

        vector = np.asarray(embedding, dtype=np.float32).flatten()
        norm = np.linalg.norm(vector)
        if norm > 0:
            vector = vector / norm
        return vector
