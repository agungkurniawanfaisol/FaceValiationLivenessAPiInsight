import numpy as np
import pytest

from app.services.embedding_cache import normalize_embedding


def test_normalize_embedding_unit_length() -> None:
    vector = np.array([3.0, 4.0], dtype=np.float32)
    normalized = normalize_embedding(vector)
    assert np.linalg.norm(normalized) == pytest.approx(1.0, abs=1e-5)


def test_normalize_embedding_zero_vector() -> None:
    vector = np.zeros(8, dtype=np.float32)
    normalized = normalize_embedding(vector)
    assert np.allclose(normalized, 0.0)
