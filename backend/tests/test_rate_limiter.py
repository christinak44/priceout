"""
Tests for TokenBucket rate limiter (infrastructure.rate_limiter).
Synchronous — no async needed.
"""

import time

import pytest

from infrastructure.rate_limiter import TokenBucket


class TestTokenBucket:
    def test_allows_first_request(self) -> None:
        bucket = TokenBucket(capacity=10, refill_rate=1.0)
        assert bucket.allow("client_a") is True

    def test_exhausts_capacity(self) -> None:
        capacity = 5
        bucket = TokenBucket(capacity=capacity, refill_rate=0.0)
        results = [bucket.allow("client_x") for _ in range(capacity + 3)]
        # First `capacity` calls succeed, subsequent ones fail
        assert all(results[:capacity]) is True
        assert any(r is False for r in results[capacity:]) is True

    def test_refills_over_time(self, monkeypatch: pytest.MonkeyPatch) -> None:
        fake_time = 1000.0

        def mock_monotonic() -> float:
            return fake_time

        monkeypatch.setattr(time, "monotonic", mock_monotonic)

        bucket = TokenBucket(capacity=2, refill_rate=1.0)

        # Exhaust the bucket
        assert bucket.allow("client_r") is True
        assert bucket.allow("client_r") is True
        assert bucket.allow("client_r") is False  # exhausted

        # Advance time by 2 seconds — should refill 2 tokens
        fake_time += 2.0
        assert bucket.allow("client_r") is True
        assert bucket.allow("client_r") is True
        assert bucket.allow("client_r") is False  # exhausted again

    def test_different_clients_independent(self) -> None:
        bucket = TokenBucket(capacity=3, refill_rate=0.0)

        # Exhaust client_a
        for _ in range(3):
            bucket.allow("client_a")
        assert bucket.allow("client_a") is False

        # client_b is unaffected
        assert bucket.allow("client_b") is True

    def test_capacity_not_exceeded_on_refill(self, monkeypatch: pytest.MonkeyPatch) -> None:
        fake_time = 500.0

        def mock_monotonic() -> float:
            return fake_time

        monkeypatch.setattr(time, "monotonic", mock_monotonic)

        capacity = 5
        bucket = TokenBucket(capacity=capacity, refill_rate=1.0)

        # Use one token to establish a bucket entry
        bucket.allow("client_c")

        # Advance by a very long time — tokens must not exceed capacity
        fake_time += 10000.0

        # Drain exactly capacity tokens — all should succeed
        results = [bucket.allow("client_c") for _ in range(capacity)]
        assert all(results) is True

        # The next call should fail — no surplus beyond capacity was accumulated
        assert bucket.allow("client_c") is False
