---
name: face-attendance-face-pipeline
description: >-
  Face detection → encoding → matching pipeline for Face Attendance. Use when
  changing MediaPipe detection, InsightFace encoding, cosine matching, threshold
  tuning, or FaceEngine behavior.
disable-model-invocation: true
---

# Face Attendance — Face Pipeline

## Flow

```
JPEG bytes
  → FaceEngine.decode_image (OpenCV)
  → FaceDetector.detect_largest_face (MediaPipe)
  → FaceEncoder.encode (InsightFace ArcFace, landmark estimate from bbox)
  → FaceMatcher.match (cosine vs EmbeddingCache snapshot)
  → VerificationResult
```

## Key files

| Step | File |
|------|------|
| Orchestration | `face-engine/app/services/face_engine.py` |
| Detection | `face-engine/app/services/face_detector.py` |
| Encoding | `face-engine/app/services/face_encoder.py` |
| Matching | `face-engine/app/services/matcher.py` |
| Cache | `face-engine/app/services/embedding_cache.py` |

## Model loading

- InsightFace loaded **once** in `main.py` lifespan via `encoder.load()`.  
- Full `buffalo_s`/`buffalo_sc` pack required (detection module must exist in InsightFace app even though MediaPipe handles detection in our pipeline).  
- `MODEL_NAME` env selects pack.

## MATCH_THRESHOLD

- Env var, default `0.5`.  
- **Not universal** — ArcFace cosine thresholds depend on camera, lighting, enrollment quality.  
- Tuning process documented in `face-engine/README.md`: collect genuine + impostor scores, pick threshold from distribution.  
- Comment in `matcher.py` reminds agents not to hardcode as production truth.

## Concurrency

Heavy work runs in `face_engine.executor` (`ThreadPoolExecutor`, `MAX_WORKERS`). Do not block the asyncio event loop with sync inference in routes.

## Alignment caveat

MediaPipe provides bbox only. `face_encoder.py` estimates 5-point landmarks from bbox proportions for InsightFace `norm_crop`. If accuracy is insufficient, consider MediaPipe Face Mesh or InsightFace landmarks — but document the architectural change.

## Scale

Brute-force NumPy is intentional for ~1k–5k faces. Beyond ~10k, plan FAISS or pgvector migration (`embedding_bytes` → `vector(512)`).

## Do not

- Add GPU/onnxruntime-gpu without explicit user request.  
- Put HTTP or SQLAlchemy code inside detector/encoder/matcher.  
- Reload InsightFace model per request.
