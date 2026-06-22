---
name: face-attendance-threshold-tuning
description: >-
  Guides empirical tuning of MATCH_THRESHOLD for ArcFace cosine matching in Face
  Attendance. Use when adjusting match sensitivity, analyzing confidence_score
  distributions, or setting production thresholds after kiosk testing.
disable-model-invocation: true
---

# Face Attendance — Threshold Tuning

## Context

- Env var: `MATCH_THRESHOLD` (default `0.5` in `.env.example`).
- Matcher: `face-engine/app/services/matcher.py` — cosine similarity vs in-memory cache.
- **0.5 is a starting point only** — not valid for all cameras/lighting/enrollment quality.

## Tuning workflow

1. Enroll a representative sample (50–100+ employees if possible).
2. Capture **genuine** kiosk photos for enrolled staff at each location.
3. Capture **impostor** photos (non-enrolled people) at the same kiosks.
4. Call `POST /api/attendance/verify` for each test image; record `confidence_score`.
5. Tabulate score distributions:
   - Genuine matches should cluster **above** threshold.
   - Impostors should cluster **below** threshold.
6. Set `MATCH_THRESHOLD` in `.env` and restart `face-engine`.
7. Monitor `processing_time_ms` alongside false accept/reject rates in production pilot.

## curl probe

```bash
curl -X POST "http://localhost:8000/api/attendance/verify" \
  -F "image=@test.jpg" -F "location=Pilot-Kiosk"
# Note: confidence_score, matched, processing_time_ms
```

## Do not

- Hardcode threshold in Python as if universal.
- Lower threshold to "fix" bad enrollment photos — re-enroll with better images first.
- Add FAISS/pgvector just to fix threshold issues.

## See also

- `face-engine/README.md` — full enrollment + tuning section
- Skill `face-attendance-face-pipeline` — matcher implementation
