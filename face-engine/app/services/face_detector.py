from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import cv2
import mediapipe as mp
import numpy as np

# MediaPipe Face Mesh indices aligned with InsightFace 5-point layout:
# left eye, right eye, nose tip, left mouth corner, right mouth corner
FACE_MESH_KEYPOINT_INDICES = (33, 263, 1, 61, 291)


@dataclass(frozen=True)
class DetectedFace:
    bbox: tuple[int, int, int, int]  # x1, y1, x2, y2
    confidence: float
    keypoints: Optional[np.ndarray] = None  # shape (5, 2) in pixel coordinates


class FaceDetector:
    """MediaPipe face detection with Face Mesh landmarks for ArcFace alignment."""

    def __init__(self, min_detection_confidence: float = 0.6) -> None:
        self._mp_face_detection = mp.solutions.face_detection
        self._mp_face_mesh = mp.solutions.face_mesh
        self._detector = self._mp_face_detection.FaceDetection(
            model_selection=0,
            min_detection_confidence=min_detection_confidence,
        )
        self._face_mesh = self._mp_face_mesh.FaceMesh(
            static_image_mode=True,
            max_num_faces=3,
            refine_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5,
        )

    @staticmethod
    def _bbox_from_landmarks(
        face_landmarks,
        width: int,
        height: int,
    ) -> tuple[int, int, int, int]:
        xs = [lm.x * width for lm in face_landmarks.landmark]
        ys = [lm.y * height for lm in face_landmarks.landmark]
        x1 = max(0, int(min(xs)))
        y1 = max(0, int(min(ys)))
        x2 = min(width, int(max(xs)))
        y2 = min(height, int(max(ys)))
        return (x1, y1, x2, y2)

    @staticmethod
    def _keypoints_from_landmarks(
        face_landmarks,
        width: int,
        height: int,
    ) -> np.ndarray:
        points: list[list[float]] = []
        for index in FACE_MESH_KEYPOINT_INDICES:
            landmark = face_landmarks.landmark[index]
            points.append([landmark.x * width, landmark.y * height])
        return np.asarray(points, dtype=np.float32)

    def _detect_with_face_mesh(
        self, image_rgb: np.ndarray, width: int, height: int
    ) -> Optional[DetectedFace]:
        results = self._face_mesh.process(image_rgb)
        if not results.multi_face_landmarks:
            return None

        best: Optional[DetectedFace] = None
        best_area = 0

        for face_landmarks in results.multi_face_landmarks:
            bbox = self._bbox_from_landmarks(face_landmarks, width, height)
            x1, y1, x2, y2 = bbox
            area = max(0, x2 - x1) * max(0, y2 - y1)
            if area <= best_area:
                continue

            best_area = area
            keypoints = self._keypoints_from_landmarks(face_landmarks, width, height)
            best = DetectedFace(
                bbox=bbox,
                confidence=1.0,
                keypoints=keypoints,
            )

        return best

    def detect_largest_face(self, image_bgr: np.ndarray) -> Optional[DetectedFace]:
        if image_bgr is None or image_bgr.size == 0:
            return None

        image_rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)
        height, width = image_bgr.shape[:2]

        mesh_face = self._detect_with_face_mesh(image_rgb, width, height)
        if mesh_face is not None:
            return mesh_face

        results = self._detector.process(image_rgb)
        if not results.detections:
            return None

        best: Optional[DetectedFace] = None
        best_area = 0

        for detection in results.detections:
            score = float(detection.score[0]) if detection.score else 0.0
            bbox = detection.location_data.relative_bounding_box
            x1 = max(0, int(bbox.xmin * width))
            y1 = max(0, int(bbox.ymin * height))
            x2 = min(width, int((bbox.xmin + bbox.width) * width))
            y2 = min(height, int((bbox.ymin + bbox.height) * height))
            area = max(0, x2 - x1) * max(0, y2 - y1)

            if area > best_area:
                best_area = area
                best = DetectedFace(bbox=(x1, y1, x2, y2), confidence=score)

        return best

    def close(self) -> None:
        self._detector.close()
        self._face_mesh.close()
