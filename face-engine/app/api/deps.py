from __future__ import annotations

from typing import Annotated, Optional

from fastapi import Depends, Header, HTTPException, Request, status

# Placeholder for future API-key middleware. Inject via Depends(get_api_client)
# on protected routes once external publishing is enabled.


async def get_api_client(
    x_api_key: Annotated[Optional[str], Header(alias="X-API-Key")] = None,
) -> Optional[str]:
    return x_api_key


async def require_api_client(
    api_key: Annotated[Optional[str], Depends(get_api_client)],
) -> str:
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="API key required",
        )
    return api_key


def get_face_engine(request: Request):
    engine = getattr(request.app.state, "face_engine", None)
    if engine is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face engine is not initialized",
        )
    return engine


def get_embedding_cache(request: Request):
    cache = getattr(request.app.state, "embedding_cache", None)
    if cache is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Embedding cache is not initialized",
        )
    return cache
