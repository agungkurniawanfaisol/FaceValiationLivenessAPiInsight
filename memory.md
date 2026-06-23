# memory.md — Handoff for AI / next model

> **Read after `agent.md`** on a new session or when switching assistants. This file records recent work context and follow-ups — not a substitute for official docs.

**Last updated:** 2026-06-23

---

## 1. Start here (60 seconds)

| Priority | Source |
|----------|--------|
| Architecture & commands | `agent.md` |
| Project skills | `skills.md`, `./skills.sh project` |
| Onboarding skill | `.cursor/skills/face-attendance-onboarding/SKILL.md` |
| Enrollment & threshold | `face-engine/README.md` |
| Docker / health | `.cursor/skills/face-attendance-docker/SKILL.md` |

---

## 2. Mandatory conventions

1. **CPU-only** — `onnxruntime` CPU build; no GPU/CUDA anywhere.  
2. **MediaPipe detects, InsightFace encodes** — do not swap detection to InsightFace in the verify path without explicit request.  
3. **In-memory cache** — embeddings loaded at startup; `refresh()` after bulk DB changes; `add_embedding()` after single enroll.  
4. **Transport vs engine** — HTTP routes call `FaceEngine`; keep engine free of FastAPI imports.  
5. **Minimize diff** — Python type hints; early returns; match existing service patterns.  
6. **Docker-first** — run and test via `docker compose`; first boot downloads InsightFace weights to `insightface_models` volume.  
7. **No auth yet** — internal network only; structure middleware via `deps.py` when requested.

---

## 3. Completed work (initial build)

### 3.1 Full scaffold

- `face-engine/` — FastAPI app with lifespan model load, `/health`, attendance verify, employee CRUD/enroll  
- `frontend/` — React kiosk UI (webcam capture, JPEG compression, verify + enroll forms)  
- `docker-compose.yml` — postgres, face-engine (healthcheck), frontend (nginx proxy)  
- `.env.example` — `DATABASE_URL`, `MAX_WORKERS`, `MATCH_THRESHOLD`, `MODEL_NAME`

### 3.2 Pipeline

- MediaPipe largest-face detection → estimated 5-point landmarks → InsightFace ArcFace embedding → cosine match vs cache → `AttendanceLog`  
- `ThreadPoolExecutor` for concurrent verify/enroll (`MAX_WORKERS`)

### 3.3 Docker build fixes (important for future changes)

| Issue | Fix |
|-------|-----|
| Runtime tried to compile `insightface`/`stringzilla` | Multi-stage Dockerfile; wheels in builder; runtime `pip install --no-index --find-links` |
| `ModuleNotFoundError: albumentations` | Added `albumentations==1.4.21` to `requirements.txt` |
| `AssertionError: 'detection' in self.models` | Load full InsightFace pack (not `allowed_modules=['recognition']` only) |
| Heavy deps from insightface meta | `requirements-insightface.txt` installed with `--no-deps` |

### 3.4 Verified runtime

- `docker compose up` — all services running  
- `GET /health` → `model_loaded: true`, `model_name: buffalo_s`  
- Frontend at `:8080`, API at `:8000`

### 3.5 AI handoff docs (this session)

- `agent.md`, `memory.md`, `skills.md`, `skills.sh`  
- Project skills in `.cursor/skills/face-attendance-*`
- Cursor rules in `.cursor/rules/*.mdc` (onboarding, CPU-only, pipeline, regression)
- New skill: `face-attendance-threshold-tuning`
- External skills via `skills.sh` (15 total): superpowers, security, `fastapi-python`, `computer-vision-opencv`, `vitest`, `vercel-react-best-practices`, `vite`, `shadcn`, `tailwind-design-system`, `python-testing-patterns`, `postgresql-table-design`, `multi-stage-dockerfile`, `database-migration`, `debugging-strategies`

---

## 4. Key files per feature

| Feature | Files |
|---------|--------|
| Startup / health | `face-engine/app/main.py` |
| Config | `face-engine/app/core/config.py` |
| Pipeline | `face-engine/app/services/face_engine.py` |
| Detection | `face-engine/app/services/face_detector.py` |
| Encoding | `face-engine/app/services/face_encoder.py` |
| Matching | `face-engine/app/services/matcher.py` |
| Cache | `face-engine/app/services/embedding_cache.py` |
| Verify API | `face-engine/app/api/routes_attendance.py` |
| Employee API | `face-engine/app/api/routes_employee.py` |
| DB models | `face-engine/app/db/models.py` |
| Future auth | `face-engine/app/api/deps.py` |
| Webcam UI | `frontend/src/components/WebcamCapture.jsx` |
| API client | `frontend/src/services/api.js` |

---

## 5. Follow-ups / risks

| Priority | Item |
|----------|------|
| High | **Re-enroll all employees** after Face Mesh alignment deploy (embeddings from bbox-only keypoints are incompatible) |
| High | Tune `MATCH_THRESHOLD` with real kiosk photos (default lowered to **0.42** — validate with Backtest page) |
| High | API-key middleware on routes (hooks exist in `deps.py`) |
| Medium | Alembic migrations (currently `Base.metadata.create_all` at startup) |
| Medium | pytest for `matcher.py`, `embedding_cache.py` — added under `face-engine/tests/` |
| Medium | Batch enrollment script (folder of images → employees) |
| Low | Employee update/delete endpoints |
| Low | Git init + `.gitignore` if repo not yet tracked |
| Scale | Beyond ~10k faces → FAISS or pgvector (schema ready via `embedding_bytes`) |

### Verify matching fix (2026-06-22)

- **Root cause:** bbox-estimated landmarks + capture after head-turn lowered cosine scores below `MATCH_THRESHOLD`.
- **Backend:** MediaPipe Face Mesh 5-point keypoints in `face_detector.py`; `embedding_cache` L2-normalizes on load.
- **Frontend:** `centerFace` liveness step + 400ms hold before JPEG capture; reject modal shows `confidence_score` vs threshold.
- **After deploy:** Re-enroll every employee (`/enroll` or Employees → Re-enroll), then `POST /api/employees/cache/refresh` or restart `face-engine`.

```bash
curl -X POST http://localhost:8000/api/employees/cache/refresh
```

---

## 6. Quick commands

```bash
docker compose up -d
curl -s http://localhost:8000/health

# Enroll (example)
curl -X POST "http://localhost:8000/api/employees" \
  -F "employee_code=EMP001" \
  -F "name=Jane Doe" \
  -F "image=@/path/to/face.jpg"

# Verify (example)
curl -X POST "http://localhost:8000/api/attendance/verify" \
  -F "image=@/path/to/capture.jpg" \
  -F "location=Building A"

./skills.sh project
```

---

## 7. How to update this file

After a major feature or before switching AI:

1. Summarize **what was completed** + **key files**  
2. Update **follow-ups** (remove done items)  
3. Note **product decisions** not obvious from code (thresholds, deployment constraints)  
4. Do not copy all of `agent.md` — pointers + session delta only  

---

*Handoff for Face Attendance System — source of truth remains: code + `agent.md` + manual verification.*
