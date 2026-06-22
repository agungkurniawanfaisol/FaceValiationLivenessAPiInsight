---
name: face-attendance-docker
description: >-
  Face Attendance Docker Compose setup — face-engine, postgres, frontend nginx,
  InsightFace model volume, healthchecks. Use when fixing connection errors,
  build failures, or local dev environment.
disable-model-invocation: true
---

# Face Attendance — Docker

## Services (`docker-compose.yml`)

| Service | Role |
|---------|------|
| `postgres` | PostgreSQL 16, volume `postgres_data`, port 5432 |
| `face-engine` | FastAPI + MediaPipe + InsightFace, port 8000, healthcheck `/health` |
| `frontend` | nginx serves React build, proxies `/api` → face-engine, port 8080 |

## Volumes

| Volume | Purpose |
|--------|---------|
| `postgres_data` | Persistent employee/embedding/attendance data |
| `insightface_models` | Downloaded InsightFace weights (`INSIGHTFACE_HOME=/models`) |

## Env (`.env`)

```env
DATABASE_URL=postgresql+psycopg2://attendance:attendance@postgres:5432/attendance
MAX_WORKERS=4
MATCH_THRESHOLD=0.5
MODEL_NAME=buffalo_s
```

## Startup

```bash
docker compose up --build -d
docker compose ps
curl -s http://localhost:8000/health
```

Wait for `face-engine` **healthy** on first boot (model download may take 1–2 minutes; `start_period: 120s`).

## Build pitfalls (face-engine)

- **Multi-stage Dockerfile** — builder has `gcc`; runtime does not.  
- **`requirements-insightface.txt`** — installed with `--no-deps` to avoid pulling jax/stringzilla builds.  
- **`albumentations==1.4.21`** required — InsightFace imports it at module load.  
- Do **not** change runtime to `pip install /wheels/*` glob without `--no-index` — triggers source compiles.

## Logs & debug

```bash
docker logs -f face-attendance-engine
docker compose build --no-cache face-engine
docker compose restart face-engine
```

## Frontend proxy

`frontend/nginx.conf` proxies `/api/` and `/health` to `http://face-engine:8000`. Browser uses relative URLs (`VITE_API_BASE_URL` empty in Docker).

## Python import check

```bash
docker compose exec face-engine python -c "from app.main import app; print('ok')"
```
