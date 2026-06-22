from __future__ import annotations

import asyncio
from typing import Annotated, Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_face_engine
from app.db.models import AttendanceLog
from app.db.session import get_db
from app.services.face_engine import FaceEngine, VerificationResult

router = APIRouter(prefix="/api/attendance", tags=["attendance"])


class AttendanceVerifyResponse(BaseModel):
    matched: bool
    employee_id: Optional[int] = None
    employee_name: Optional[str] = None
    employee_code: Optional[str] = None
    confidence_score: float = 0.0
    processing_time_ms: float = 0.0
    face_detected: bool = False
    error: Optional[str] = None


def _to_response(result: VerificationResult) -> AttendanceVerifyResponse:
    return AttendanceVerifyResponse(
        matched=result.matched,
        employee_id=result.employee_id,
        employee_name=result.employee_name,
        employee_code=result.employee_code,
        confidence_score=result.confidence_score,
        processing_time_ms=round(result.processing_time_ms, 2),
        face_detected=result.face_detected,
        error=result.error,
    )


@router.post("/verify", response_model=AttendanceVerifyResponse)
async def verify_attendance(
    image: Annotated[UploadFile, File(..., description="JPEG face capture")],
    location: Annotated[Optional[str], Form()] = None,
    face_engine: FaceEngine = Depends(get_face_engine),
    db: Session = Depends(get_db),
) -> AttendanceVerifyResponse:
    image_bytes = await image.read()
    loop = asyncio.get_running_loop()
    result: VerificationResult = await loop.run_in_executor(
        face_engine.executor,
        face_engine.verify_from_image,
        image_bytes,
    )

    log = AttendanceLog(
        employee_id=result.employee_id if result.matched else None,
        location=location,
        matched=result.matched,
        confidence_score=result.confidence_score,
        processing_time_ms=result.processing_time_ms,
        notes=result.error,
    )
    db.add(log)
    db.commit()

    return _to_response(result)
