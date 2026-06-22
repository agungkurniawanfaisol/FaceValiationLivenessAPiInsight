# agent.md — Face Attendance System

**Read this file first** when working in this repo with any AI assistant (Cursor, Codex, Claude Code, etc.).

Internal microservice for hospital/university staff face recognition attendance (1000+ registered faces, multi-location kiosks). CPU-only rewrite of a legacy PHP system — not published externally yet.

| Layer | Path | Stack |
|-------|------|-------|
| Face engine | `face-engine/` | Python 3.11, FastAPI, MediaPipe, InsightFace, onnxruntime (CPU), SQLAlchemy, PostgreSQL |
| Frontend | `frontend/` | React 18, Vite, react-webcam, nginx (production) |
| Data | `postgres` service | Employee records, `bytea` embeddings, attendance logs |
| Agent docs | repo root | `agent.md`, `memory.md`, `skills.md`, `skills.sh` |
| Project skills | `.cursor/skills/` | Domain workflows for this repo |
| Agent rules | `.cursor/rules/` | Always-on and file-scoped constraints |

---

## 1. Start here (60 seconds)

1. **Architecture & conventions** → this file §2–§6  
2. **Session handoff (recent work, follow-ups)** → **`memory.md`** — read after this file when resuming or switching AI/model  
3. **Skills index** → **`skills.md`** then `./skills.sh project`  
4. **Install external skills** → `./skills.sh list` then `./skills.sh all`  
5. **Enrollment & threshold tuning** → `face-engine/README.md`  
6. **Run stack** → `docker compose up --build`  
7. **Env** → copy `.env.example` → `.env`

**Do not treat as source of truth:** guessed `MATCH_THRESHOLD` values — tune empirically per deployment (see `face-engine/README.md`).

---

## 2. Repository map

```
face-attendance-system/
├── agent.md                 ← you are here
├── memory.md                ← AI session handoff (delta)
├── skills.md                ← skills manifest
├── skills.sh                ← bootstrap skills.sh registry
├── docker-compose.yml
├── .env.example
├── face-engine/
│   ├── app/
│   │   ├── main.py          # FastAPI lifespan, /health, model load at startup
│   │   ├── core/config.py   # pydantic-settings (env-driven)
│   │   ├── services/
│   │   │   ├── face_detector.py    # MediaPipe wrapper
│   │   │   ├── face_encoder.py     # InsightFace (loaded once at startup)
│   │   │   ├── matcher.py          # cosine similarity
│   │   │   ├── embedding_cache.py  # in-memory numpy cache + refresh
│   │   │   └── face_engine.py      # transport-agnostic pipeline
│   │   ├── api/
│   │   │   ├── routes_attendance.py
│   │   │   ├── routes_employee.py
│   │   │   └── deps.py             # future API-key DI hooks
│   │   └── db/
│   │       ├── models.py
│   │       └── session.py
│   ├── Dockerfile           # multi-stage; no gcc in runtime
│   ├── requirements.txt
│   ├── requirements-insightface.txt
│   └── README.md
└── frontend/
    ├── src/
    │   ├── components/WebcamCapture.jsx   # JPEG ~75% quality
    │   ├── components/AttendanceResult.jsx
    │   └── services/api.js
    ├── nginx.conf           # proxies /api → face-engine
    └── Dockerfile
```

---

## 3. Architecture

### Interaction pattern

Single capture per attendance event (not continuous frame streaming). User stands at kiosk → one photo → detection + match.

```mermaid
flowchart LR
  webcam[React WebcamCapture] -->|JPEG multipart| verify[POST /api/attendance/verify]
  verify --> engine[FaceEngine]
  engine --> mp[MediaPipe detect]
  mp --> if[InsightFace encode]
  if --> match[NumPy cosine vs cache]
  match --> log[PostgreSQL AttendanceLog]
```

### Layer separation (important)

- **`FaceEngine`** (`face_engine.py`) — decode image, detect, encode, match. No HTTP knowledge.  
- **Routes** (`routes_*.py`) — frame intake (multipart upload today; WebSocket later).  
- **Do not** put HTTP or DB logic inside detector/encoder/matcher.

### Concurrency

`ThreadPoolExecutor` sized by `MAX_WORKERS` (default 4). Verify/enroll run via `loop.run_in_executor(face_engine.executor, ...)` so multiple kiosks do not block the event loop.

---

## 4. Non-negotiable assumptions

| Topic | Rule |
|-------|------|
| **CPU only** | `onnxruntime` (CPU build). Never `onnxruntime-gpu`, CUDA images, or GPU providers. |
| **Detection** | MediaPipe Face Detection in `face_detector.py`. |
| **Encoding** | InsightFace `buffalo_s` or `buffalo_sc` via `MODEL_NAME` env. Model loaded **once** at FastAPI startup in `encoder.load()`. |
| **Matching** | Brute-force NumPy cosine similarity against in-memory cache. **Not** FAISS/Milvus/pgvector for now (~1k–5k faces). |
| **Embeddings storage** | PostgreSQL `bytea` (`embedding_bytes`) in `face_embeddings`. Schema is pgvector-ready but extension not installed. |
| **Cache refresh** | `embedding_cache.refresh(db)` after enrollment; `add_embedding()` for single append without full reload. |
| **Threshold** | `MATCH_THRESHOLD` env (default 0.5) — starting point only; tune per deployment. |
| **Auth** | None yet — internal network only. Use `deps.py` for future API-key middleware. |
| **OpenCV** | `opencv-python-headless` only (no GUI deps in container). |
| **Scope** | Minimize diff; do not add unrelated features or auth unless requested. |

---

## 5. API surface

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/health` | `model_loaded`, cache count, `match_threshold` |
| `POST` | `/api/attendance/verify` | JPEG + optional `location` → match result + attendance log |
| `GET` | `/api/employees` | List active employees |
| `GET` | `/api/employees/{id}` | Get active employee |
| `POST` | `/api/employees` | Create employee (+ optional face image) |
| `POST` | `/api/employees/{id}/enroll` | Enroll/replace face embedding |
| `DELETE` | `/api/employees/{id}` | Soft delete (deactivate) employee |
| `POST` | `/api/employees/cache/refresh` | Reload in-memory cache from DB |

**Integration guide (admin UI):** http://localhost:8080/api-docs — curl, fetch, and Laravel examples for cross-server apps. Swagger: http://localhost:8000/docs (also proxied at `:8080/docs`).

### Verify response shape

```json
{
  "matched": true,
  "employee_id": 1,
  "employee_name": "Jane Doe",
  "employee_code": "EMP001",
  "confidence_score": 0.72,
  "processing_time_ms": 145.23,
  "face_detected": true,
  "error": null
}
```

---

## 6. Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql+psycopg2://attendance:attendance@postgres:5432/attendance` | SQLAlchemy URL |
| `MAX_WORKERS` | `4` | Thread pool for verify/enroll |
| `MATCH_THRESHOLD` | `0.5` | Cosine similarity minimum for match |
| `MODEL_NAME` | `buffalo_s` | InsightFace pack (`buffalo_s` or `buffalo_sc`) |
| `LOG_LEVEL` | `INFO` | Python logging level |
| `INSIGHTFACE_HOME` | `/models` (in Docker) | Model weights volume |
| `VITE_API_PUBLIC_URL` | `http://localhost:8000` | Base URL shown in admin API Docs for external integrations |

---

## 7. Commands (Docker-first)

```bash
# Stack
docker compose up --build -d
docker compose ps

# Health (wait for model download on first boot)
curl -s http://localhost:8000/health | jq

# Logs
docker logs -f face-attendance-engine

# Rebuild face-engine only
docker compose build face-engine && docker compose up -d face-engine

# Agent skills
./skills.sh project
./skills.sh list
```

**Ports:** frontend `8080`, API `8000`, PostgreSQL `5432`.

---

## 8. Workflow for AI agents

### New feature checklist

- [ ] Identify layer: route vs `FaceEngine` vs service vs frontend  
- [ ] Keep pipeline transport-agnostic — WebSocket must not require engine changes  
- [ ] After enrollment, update cache (`add_embedding` or `refresh`)  
- [ ] If schema changes, update `models.py` with pgvector migration path in mind  
- [ ] Run `./skills.sh project` and skill `face-attendance-regression-checklist` before done  
- [ ] Update `memory.md` after large sessions  

### Debugging order

1. `GET /health` — is `model_loaded` true?  
2. `embedding_cache_count` — are embeddings loaded?  
3. Face detected? (`face_detected` in verify response)  
4. `confidence_score` vs `MATCH_THRESHOLD`  
5. Docker logs for InsightFace/model download errors  
6. Image quality (JPEG compression, lighting, single face)  

### Skills by task

| Task | Skill |
|------|--------|
| First task in repo | `face-attendance-onboarding` |
| Docker / health / build | `face-attendance-docker` |
| Detection / encoding / matching | `face-attendance-face-pipeline` |
| Employee enroll / CRUD | `face-attendance-enrollment` |
| Before claiming done | `face-attendance-regression-checklist` |
| Threshold tuning | `face-attendance-threshold-tuning` |

Cursor rules in `.cursor/rules/` enforce CPU-only, pipeline separation, and regression — see `skills.md`.

---

## 9. Known pitfalls

- **InsightFace import** requires `albumentations` (pinned in `requirements.txt`) even though inference does not use it for augmentation.  
- **Full model pack** must load at startup (InsightFace asserts detection module exists); pipeline still uses MediaPipe for detection. Landmarks for alignment are **estimated** from MediaPipe bbox in `face_encoder.py`.  
- **First startup** downloads model weights into Docker volume `insightface_models` — healthcheck `start_period: 120s`.  
- **Docker build** uses multi-stage: `insightface` installed `--no-deps` in runtime; do not `pip install /wheels/*` blindly (triggers source builds).  
- **MATCH_THRESHOLD** 0.5 is not universal — collect genuine/impostor scores before production lock-in.  
- **Scale limit** — brute-force NumPy fine to ~5k faces; revisit FAISS/pgvector beyond ~10k.  
- **No git remote** — workspace may not be initialized as git repo yet.

---

## 10. Future extension hooks

| Extension | Where |
|-----------|--------|
| API-key auth | `app/api/deps.py` — `require_api_client` dependency on routes |
| WebSocket frame intake | New route layer calling `FaceEngine.verify_from_image(bytes)` |
| pgvector | Add `vector(512)` column to `face_embeddings`; backfill from `embedding_bytes` |
| Vector index | Replace `matcher.py` gallery scan or add FAISS sidecar |

---

## 11. Human docs

| Doc | Path |
|-----|------|
| Quick start | `README.md` |
| Enrollment & threshold tuning | `face-engine/README.md` |
| AI session handoff | `memory.md` |
| Skills manifest | `skills.md` |

---

*Last updated for AI onboarding. When in doubt: read code in `face-engine/app/services/`, verify `/health`, follow `.cursor/skills/`.*
