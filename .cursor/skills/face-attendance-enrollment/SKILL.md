---
name: face-attendance-enrollment
description: >-
  Employee registration and face enrollment for Face Attendance. Use when adding
  employees, uploading enrollment images, managing embeddings, or refreshing the
  in-memory cache.
disable-model-invocation: true
---

# Face Attendance — Enrollment

## Endpoints

| Method | Path | Body |
|--------|------|------|
| `POST` | `/api/employees` | `employee_code`, `name`, `department?`, `image?` (multipart) |
| `POST` | `/api/employees/{id}/enroll` | `image` (multipart, required) |
| `POST` | `/api/employees/cache/refresh` | (none) |
| `GET` | `/api/employees` | list all |

## Enrollment flow

1. Image uploaded as multipart JPEG.  
2. `FaceEngine.enroll_from_image` — same detect + encode as verify.  
3. On success: `embedding_bytes` stored in `face_embeddings` table (`float32` raw bytes, dim 512).  
4. Cache updated:
   - **Create with image** → `cache.add_embedding(...)`  
   - **Re-enroll** → `cache.refresh(db)` (replaces all embeddings for employee)

## curl examples

```bash
# Create + enroll in one step
curl -X POST "http://localhost:8000/api/employees" \
  -F "employee_code=EMP001" \
  -F "name=Jane Doe" \
  -F "department=Radiology" \
  -F "image=@face.jpg"

# Re-enroll existing employee
curl -X POST "http://localhost:8000/api/employees/1/enroll" \
  -F "image=@face.jpg"

# Full cache reload (after bulk DB import)
curl -X POST "http://localhost:8000/api/employees/cache/refresh"
```

## Photo guidelines

- Single frontal face, well-lit, neutral expression.  
- Same camera distance/angle as kiosk when possible.  
- Frontend compresses to JPEG ~75% before upload.

## DB schema notes

`FaceEmbedding.embedding_bytes` is `bytea` today. Column comment in `models.py` notes future pgvector `vector(512)` migration path.

## Frontend

- Enrollment form in `frontend/src/App.jsx` (internal admin section).  
- `createEmployee()` in `frontend/src/services/api.js`.

## Errors

- No face detected → 400 with message from enrollment result.  
- Duplicate `employee_code` → 409.

## After schema or bulk data changes

Always call `/api/employees/cache/refresh` or restart face-engine if embeddings were inserted outside the API.
