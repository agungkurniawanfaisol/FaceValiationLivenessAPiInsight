# Face Attendance System

Dockerized face recognition attendance for hospital/university staff (1000+ faces, CPU-only).

## Quick Start

```bash
cd face-attendance-system
cp .env.example .env
docker compose up --build
```

| Service | URL |
|---------|-----|
| Frontend (nginx) | http://localhost:8080 |
| Face engine API | http://localhost:8000 |
| API docs | http://localhost:8000/docs |
| PostgreSQL | localhost:5432 |

First startup downloads InsightFace model weights into the `insightface_models` Docker volume (may take a few minutes).

## Architecture

```
Camera capture (React) → POST /api/attendance/verify
  → MediaPipe face detection
  → InsightFace ArcFace encoding
  → NumPy cosine match (in-memory cache)
  → PostgreSQL attendance log
```

See [face-engine/README.md](face-engine/README.md) for enrollment flow, threshold tuning, and scaling notes.

## AI agents

If you are an AI assistant (or switching models mid-project), read these first:

| Doc | Purpose |
|-----|---------|
| [agent.md](agent.md) | Primary onboarding — architecture, conventions, API, pitfalls |
| [memory.md](memory.md) | Session handoff — recent work and follow-ups |
| [skills.md](skills.md) | Skills manifest, Cursor rules, task routing |
| `./skills.sh` | Bootstrap [skills.sh](https://skills.sh) packages + verify project skills |

Cursor rules live in [`.cursor/rules/`](.cursor/rules/) (CPU-only, pipeline separation, kiosk capture).

```bash
./skills.sh project   # verify .cursor/skills/ present
./skills.sh list      # print full manifest
```
