# Face Attendance Engine

CPU-only FastAPI service for face detection (MediaPipe), encoding (InsightFace ArcFace), and in-memory cosine matching against PostgreSQL-stored embeddings.

## Stack

- **Detection**: MediaPipe Face Detection (short-range, CPU)
- **Recognition**: InsightFace `buffalo_s` / `buffalo_sc` via `onnxruntime` (CPU)
- **Matching**: NumPy brute-force cosine similarity (in-memory cache)
- **Database**: PostgreSQL (`bytea` embeddings, pgvector-ready schema)

## Environment

Copy the project root `.env.example` to `.env` and adjust as needed:

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql+psycopg2://...` | SQLAlchemy connection string |
| `MAX_WORKERS` | `4` | Thread pool size for concurrent verify/enroll jobs |
| `MATCH_THRESHOLD` | `0.5` | Minimum cosine similarity for a positive match |
| `MODEL_NAME` | `buffalo_s` | InsightFace model pack (`buffalo_s` or `buffalo_sc`) |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Model load status and cache count |
| `POST` | `/api/attendance/verify` | Verify attendance from JPEG upload |
| `GET` | `/api/employees` | List active employees |
| `GET` | `/api/employees/{id}` | Get active employee |
| `POST` | `/api/employees` | Create employee (+ optional face enrollment) |
| `POST` | `/api/employees/{id}/enroll` | Enroll or replace face embedding |
| `DELETE` | `/api/employees/{id}` | Soft delete (deactivate) employee |
| `POST` | `/api/employees/cache/refresh` | Reload in-memory embedding cache |

Interactive docs: `GET /docs` (Swagger). Admin integration guide: frontend `/api-docs` (set `VITE_API_PUBLIC_URL` for the base URL shown to external apps).

Authentication is not implemented yet. Routes use FastAPI dependency injection (`app/api/deps.py`) so an API-key middleware can be added later without changing engine logic.

---

## Employee Face Enrollment Flow

1. **Create employee record** (with optional enrollment image):

```bash
curl -X POST "http://localhost:8000/api/employees" \
  -F "employee_code=EMP001" \
  -F "name=Jane Doe" \
  -F "department=Radiology" \
  -F "image=@/path/to/face.jpg"
```

2. **Enroll or update face** for an existing employee:

```bash
curl -X POST "http://localhost:8000/api/employees/1/enroll" \
  -F "image=@/path/to/face.jpg"
```

3. **Cache refresh** happens automatically on enroll. For bulk DB changes, call:

```bash
curl -X POST "http://localhost:8000/api/employees/cache/refresh"
```

### Enrollment photo guidelines

- Single face, frontal, well-lit, neutral expression
- JPEG format (client compresses to ~75% quality before upload in the web UI)
- Avoid masks, heavy shadows, or extreme head angles
- Use the same camera distance/angle as the attendance kiosk when possible

The pipeline: **JPEG decode → MediaPipe detect → InsightFace encode → store `float32` bytes in `face_embeddings` → append to in-memory cache**.

---

## Tuning `MATCH_THRESHOLD`

The default `0.5` is a **starting point only**. ArcFace cosine thresholds depend on camera quality, lighting, enrollment photos, and acceptable false accept/reject rates.

### Recommended tuning process

1. Enroll a representative set of employees (50–100+ if possible).
2. Capture **genuine** attendance photos for enrolled staff at each kiosk location.
3. Capture **impostor** photos (non-enrolled people) at the same kiosks.
4. Call `POST /api/attendance/verify` for each test image and record `confidence_score`.
5. Plot or tabulate score distributions:
   - Genuine matches should cluster **above** the threshold.
   - Impostors should cluster **below** the threshold.
6. Choose a threshold that minimizes false accepts while keeping false rejects acceptable for your workflow.
7. Set `MATCH_THRESHOLD` in `.env` and restart the face-engine container.

Monitor `processing_time_ms` in responses alongside match quality during pilot runs.

---

## Known Limitations

- **Brute-force NumPy matching** is intentional for ~1,000–5,000 faces. It is simple, predictable, and fast enough on CPU at this scale.
- If employee count grows beyond **~10,000**, revisit with **FAISS** or **pgvector** (the `face_embeddings` table is designed to allow a `vector(512)` column migration).
- MediaPipe provides bounding boxes only; landmark positions are estimated for InsightFace alignment. For difficult environments, consider upgrading to a landmark detector.
- No authentication — deploy on internal network only until API-key middleware is added.

## Local Development (without Docker)

```bash
cd face-engine
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL=postgresql+psycopg2://attendance:attendance@localhost:5432/attendance
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

InsightFace downloads model weights on first startup into `~/.insightface` (or `INSIGHTFACE_HOME`).
