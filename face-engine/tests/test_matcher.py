import numpy as np
import pytest

from app.services.embedding_cache import normalize_embedding
from app.services.matcher import FaceMatcher, cosine_similarity


def test_cosine_similarity_identical_vectors() -> None:
    vector = np.array([1.0, 0.0, 0.0], dtype=np.float32)
    gallery = vector.reshape(1, -1)
    scores = cosine_similarity(vector, gallery)
    assert scores.shape == (1,)
    assert scores[0] == pytest.approx(1.0, abs=1e-5)


def test_cosine_similarity_orthogonal_vectors() -> None:
    query = np.array([1.0, 0.0], dtype=np.float32)
    gallery = np.array([[0.0, 1.0]], dtype=np.float32)
    scores = cosine_similarity(query, gallery)
    assert scores[0] == pytest.approx(0.0, abs=1e-5)


def test_matcher_empty_gallery() -> None:
    matcher = FaceMatcher(threshold=0.5)
    result = matcher.match(
        query_embedding=np.ones(512, dtype=np.float32),
        gallery_embeddings=np.empty((0, 512), dtype=np.float32),
        employee_ids=np.empty((0,), dtype=np.int64),
        employee_names=[],
        employee_codes=[],
    )
    assert result.matched is False
    assert result.confidence_score == 0.0
    assert result.best_index is None


def test_matcher_matches_above_threshold() -> None:
    matcher = FaceMatcher(threshold=0.5)
    query = normalize_embedding(np.arange(512, dtype=np.float32))
    gallery = np.vstack([query, normalize_embedding(np.arange(512, 0, -1, dtype=np.float32))])

    result = matcher.match(
        query_embedding=query,
        gallery_embeddings=gallery,
        employee_ids=np.array([1, 2], dtype=np.int64),
        employee_names=["Alice", "Bob"],
        employee_codes=["EMP001", "EMP002"],
    )

    assert result.matched is True
    assert result.employee_id == 1
    assert result.employee_name == "Alice"
    assert result.confidence_score >= 0.99


def test_matcher_rejects_below_threshold() -> None:
    matcher = FaceMatcher(threshold=0.5)
    query = normalize_embedding(np.array([1.0, 0.0, 0.0], dtype=np.float32))
    orthogonal = normalize_embedding(np.array([0.0, 1.0, 0.0], dtype=np.float32))

    result = matcher.match(
        query_embedding=query,
        gallery_embeddings=orthogonal.reshape(1, -1),
        employee_ids=np.array([9], dtype=np.int64),
        employee_names=["Other"],
        employee_codes=["EMP009"],
    )

    assert result.matched is False
    assert result.employee_id is None
    assert result.confidence_score == pytest.approx(0.0, abs=1e-5)


def test_matcher_threshold_boundary() -> None:
    query = normalize_embedding(np.array([1.0, 0.0], dtype=np.float32))
    gallery = normalize_embedding(
        np.array([0.42, np.sqrt(1 - 0.42**2)], dtype=np.float32),
    ).reshape(1, -1)
    kwargs = {
        "query_embedding": query,
        "gallery_embeddings": gallery,
        "employee_ids": np.array([3], dtype=np.int64),
        "employee_names": ["Boundary"],
        "employee_codes": ["EMP003"],
    }

    low_result = FaceMatcher(threshold=0.41).match(**kwargs)
    high_result = FaceMatcher(threshold=0.43).match(**kwargs)

    assert low_result.confidence_score == pytest.approx(0.42, abs=1e-3)
    assert low_result.matched is True
    assert high_result.matched is False
