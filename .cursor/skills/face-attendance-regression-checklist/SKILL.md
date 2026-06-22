---
name: face-attendance-regression-checklist
description: >-
  Verification checklist before claiming Face Attendance work is complete. Use
  after code changes to face-engine, frontend, or Docker config.
disable-model-invocation: true
---

# Face Attendance — Regression Checklist

Run through this list before saying a task is done.

## 1. Stack health

```bash
docker compose ps
curl -s http://localhost:8000/health
```

Expect:

- `status`: `"ok"`  
- `model_loaded`: `true`  
- `face-engine` container **healthy**

## 2. Scope check

- [ ] Changes are limited to the requested feature  
- [ ] No GPU/CUDA dependencies introduced  
- [ ] `FaceEngine` remains free of FastAPI/HTTP imports  
- [ ] Enrollment updates embedding cache appropriately  

## 3. API smoke (if backend touched)

```bash
# Health
curl -s http://localhost:8000/health | head -c 200

# List employees (empty OK)
curl -s http://localhost:8000/api/employees
```

If you have a test face image:

```bash
curl -X POST "http://localhost:8000/api/employees" \
  -F "employee_code=TEST001" -F "name=Test User" -F "image=@face.jpg"

curl -X POST "http://localhost:8000/api/attendance/verify" \
  -F "image=@face.jpg" -F "location=Test"
```

Check response includes `processing_time_ms` and sensible `confidence_score`.

## 4. Python syntax (if face-engine touched)

```bash
docker compose exec face-engine python -c "from app.main import app; print('import ok')"
```

## 5. Frontend (if frontend touched)

```bash
docker compose build frontend
docker compose up -d frontend
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/
```

Expect `200`. Manual: webcam capture still compresses JPEG before upload.

## 6. Docs (if behavior changed)

- [ ] Update `face-engine/README.md` if API or enrollment flow changed  
- [ ] Update `memory.md` if large session work completed  
- [ ] Update `agent.md` only if architecture assumptions changed  

## 7. Skills verify

```bash
./skills.sh project
```

## Done criteria

All applicable checks pass. If a check cannot run (no test image, no Docker), state what was verified and what was not.
