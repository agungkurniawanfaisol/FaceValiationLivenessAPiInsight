---
name: face-attendance-onboarding
description: >-
  Onboards AI agents to the Face Attendance System — CPU-only FastAPI face engine,
  React kiosk, Docker Compose. Use when starting work in this repo, asking about
  structure, architecture assumptions, or where to add features.
disable-model-invocation: true
---

# Face Attendance — Onboarding

## First action

Read **`agent.md`** at the repository root, then **`memory.md`** for recent session context.

## Stack (one line)

React (Vite) kiosk → FastAPI face-engine → MediaPipe detect → InsightFace encode → NumPy cosine match → PostgreSQL.

## Non-negotiables

1. **CPU-only** — `onnxruntime` CPU, no GPU/CUDA.  
2. **MediaPipe detects, InsightFace encodes** — skill: `face-attendance-face-pipeline`.  
3. **In-memory embedding cache** — not FAISS/pgvector yet (~1k–5k faces).  
4. **Engine vs transport** — `FaceEngine` has no HTTP; routes are swappable to WebSocket.  
5. **Done = verified** — skill: `face-attendance-regression-checklist`.

## Where to put code

| Change | Location |
|--------|----------|
| New API route | `face-engine/app/api/routes_*.py` |
| Pipeline logic | `face-engine/app/services/face_engine.py` or specific service |
| Config / env | `face-engine/app/core/config.py`, `.env.example` |
| DB model | `face-engine/app/db/models.py` |
| Frontend UI | `frontend/src/components/` |
| API client | `frontend/src/services/api.js` |
| Docker | `docker-compose.yml`, service `Dockerfile` |

## Key services

| Service | Port | Role |
|---------|------|------|
| `frontend` | 8080 | nginx + React static |
| `face-engine` | 8000 | FastAPI + models |
| `postgres` | 5432 | employees, embeddings, logs |

## Commands

```bash
docker compose up --build -d
curl -s http://localhost:8000/health
./skills.sh project
```

## Do not guess

- `MATCH_THRESHOLD` — tune empirically; see `face-engine/README.md`  
- Which DB column holds embeddings — `face_embeddings.embedding_bytes` (bytea)  
- Model load timing — once at startup in `main.py` lifespan, not per request
