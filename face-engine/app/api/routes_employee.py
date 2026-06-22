from __future__ import annotations

import asyncio
import logging
from typing import Annotated, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_embedding_cache, get_face_engine
from app.db.models import Employee, FaceEmbedding
from app.db.session import get_db
from app.services.embedding_cache import EmbeddingCache, embedding_to_bytes
from app.services.face_engine import FaceEngine

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/employees", tags=["employees"])


class EmployeeResponse(BaseModel):
    id: int
    employee_code: str
    name: str
    department: Optional[str] = None
    is_active: bool
    has_face_embedding: bool = False


class EmployeeCreateResponse(BaseModel):
    employee: EmployeeResponse
    enrolled: bool
    message: str


class CacheRefreshResponse(BaseModel):
    count: int
    message: str


class EmployeeDeleteResponse(BaseModel):
    id: int
    message: str


def _employee_response(employee: Employee) -> EmployeeResponse:
    return EmployeeResponse(
        id=employee.id,
        employee_code=employee.employee_code,
        name=employee.name,
        department=employee.department,
        is_active=employee.is_active,
        has_face_embedding=bool(employee.face_embeddings),
    )


def _get_active_employee_or_404(db: Session, employee_id: int) -> Employee:
    employee = db.get(Employee, employee_id)
    if employee is None or not employee.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")
    return employee


@router.get("", response_model=list[EmployeeResponse])
def list_employees(db: Session = Depends(get_db)) -> list[EmployeeResponse]:
    employees = (
        db.query(Employee)
        .filter(Employee.is_active.is_(True))
        .order_by(Employee.id.asc())
        .all()
    )
    return [_employee_response(employee) for employee in employees]


@router.post("/cache/refresh", response_model=CacheRefreshResponse)
def refresh_embedding_cache(
    cache: EmbeddingCache = Depends(get_embedding_cache),
    db: Session = Depends(get_db),
) -> CacheRefreshResponse:
    count = cache.refresh(db)
    return CacheRefreshResponse(
        count=count,
        message=f"Embedding cache refreshed with {count} embeddings",
    )


@router.get("/{employee_id}", response_model=EmployeeResponse)
def get_employee(employee_id: int, db: Session = Depends(get_db)) -> EmployeeResponse:
    employee = _get_active_employee_or_404(db, employee_id)
    return _employee_response(employee)


@router.delete("/{employee_id}", response_model=EmployeeDeleteResponse)
def deactivate_employee(
    employee_id: int,
    cache: EmbeddingCache = Depends(get_embedding_cache),
    db: Session = Depends(get_db),
) -> EmployeeDeleteResponse:
    employee = db.get(Employee, employee_id)
    if employee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")

    if not employee.is_active:
        return EmployeeDeleteResponse(
            id=employee.id,
            message="Employee already inactive",
        )

    employee.is_active = False
    db.commit()
    cache.refresh(db)

    return EmployeeDeleteResponse(
        id=employee.id,
        message="Employee deactivated",
    )


@router.post("", response_model=EmployeeCreateResponse, status_code=status.HTTP_201_CREATED)
async def create_employee(
    employee_code: Annotated[str, Form()],
    name: Annotated[str, Form()],
    department: Annotated[Optional[str], Form()] = None,
    image: Annotated[Optional[UploadFile], File()] = None,
    face_engine: FaceEngine = Depends(get_face_engine),
    cache: EmbeddingCache = Depends(get_embedding_cache),
    db: Session = Depends(get_db),
) -> EmployeeCreateResponse:
    existing = (
        db.query(Employee)
        .filter(Employee.employee_code == employee_code)
        .one_or_none()
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Employee code '{employee_code}' already exists",
        )

    employee = Employee(
        employee_code=employee_code,
        name=name,
        department=department,
        is_active=True,
    )
    db.add(employee)
    db.flush()

    enrolled = False
    message = "Employee created without face enrollment"

    if image is not None:
        image_bytes = await image.read()
        loop = asyncio.get_running_loop()
        enrollment = await loop.run_in_executor(
            face_engine.executor,
            face_engine.enroll_from_image,
            image_bytes,
        )

        if not enrollment.success or enrollment.embedding is None:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=enrollment.error or "Face enrollment failed",
            )

        embedding_bytes, embedding_dim = embedding_to_bytes(enrollment.embedding)
        db.add(
            FaceEmbedding(
                employee_id=employee.id,
                embedding_bytes=embedding_bytes,
                embedding_dim=embedding_dim,
            )
        )
        db.flush()
        cache.add_embedding(
            employee_id=employee.id,
            employee_name=employee.name,
            employee_code=employee.employee_code,
            embedding=enrollment.embedding,
        )
        enrolled = True
        message = "Employee created and face enrolled"

    db.commit()
    db.refresh(employee)

    return EmployeeCreateResponse(
        employee=_employee_response(employee),
        enrolled=enrolled,
        message=message,
    )


@router.post("/{employee_id}/enroll", response_model=EmployeeCreateResponse)
async def enroll_employee_face(
    employee_id: int,
    image: Annotated[UploadFile, File(..., description="Enrollment face image")],
    face_engine: FaceEngine = Depends(get_face_engine),
    cache: EmbeddingCache = Depends(get_embedding_cache),
    db: Session = Depends(get_db),
) -> EmployeeCreateResponse:
    employee = _get_active_employee_or_404(db, employee_id)

    image_bytes = await image.read()
    loop = asyncio.get_running_loop()
    enrollment = await loop.run_in_executor(
        face_engine.executor,
        face_engine.enroll_from_image,
        image_bytes,
    )

    if not enrollment.success or enrollment.embedding is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=enrollment.error or "Face enrollment failed",
        )

    for existing in list(employee.face_embeddings):
        db.delete(existing)

    embedding_bytes, embedding_dim = embedding_to_bytes(enrollment.embedding)
    db.add(
        FaceEmbedding(
            employee_id=employee.id,
            embedding_bytes=embedding_bytes,
            embedding_dim=embedding_dim,
        )
    )
    db.commit()

    cache.refresh(db)

    return EmployeeCreateResponse(
        employee=_employee_response(employee),
        enrolled=True,
        message="Face enrollment updated",
    )
