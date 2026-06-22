from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.api.routes_attendance import router as attendance_router
from app.api.routes_employee import router as employee_router
from app.core.config import get_settings
from app.db.session import SessionLocal, init_db
from app.services.embedding_cache import EmbeddingCache
from app.services.face_detector import FaceDetector
from app.services.face_encoder import FaceEncoder
from app.services.face_engine import FaceEngine
from app.services.matcher import FaceMatcher

logger = logging.getLogger(__name__)


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model_name: str
    embedding_cache_count: int
    max_workers: int
    match_threshold: float


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    logging.basicConfig(level=settings.log_level)

    logger.info("Initializing database")
    init_db()

    detector = FaceDetector()
    encoder = FaceEncoder(model_name=settings.model_name)
    encoder.load()

    matcher = FaceMatcher(threshold=settings.match_threshold)
    cache = EmbeddingCache()

    with SessionLocal() as db:
        cache.load_from_db(db)

    face_engine = FaceEngine(
        settings=settings,
        detector=detector,
        encoder=encoder,
        matcher=matcher,
        cache=cache,
    )

    app.state.face_engine = face_engine
    app.state.embedding_cache = cache
    app.state.settings = settings

    logger.info("Face engine startup complete")
    yield

    logger.info("Shutting down face engine")
    face_engine.shutdown()


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="Face Attendance Engine",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(attendance_router)
    app.include_router(employee_router)

    @app.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        face_engine: FaceEngine = app.state.face_engine
        cache: EmbeddingCache = app.state.embedding_cache

        return HealthResponse(
            status="ok" if face_engine.encoder.is_loaded else "degraded",
            model_loaded=face_engine.encoder.is_loaded,
            model_name=face_engine.encoder.model_name,
            embedding_cache_count=cache.count,
            max_workers=settings.max_workers,
            match_threshold=settings.match_threshold,
        )

    return app


app = create_app()
