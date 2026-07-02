import time


class TokenBucket:
    """Token bucket rate limiter — in-memory, keyed by client_id.

    Not thread-safe by design (single-process async use only).
    Swap for Redis-backed impl in production.
    """

    def __init__(self, capacity: int, refill_rate: float) -> None:
        self._capacity = capacity
        self._refill_rate = refill_rate  # tokens per second
        self._buckets: dict[str, tuple[float, float]] = {}  # client_id → (tokens, last_refill_ts)

    def allow(self, client_id: str) -> bool:
        now = time.monotonic()
        tokens, last_refill = self._buckets.get(client_id, (float(self._capacity), now))

        elapsed = now - last_refill
        tokens = min(self._capacity, tokens + elapsed * self._refill_rate)

        if tokens < 1:
            self._buckets[client_id] = (tokens, now)
            return False

        self._buckets[client_id] = (tokens - 1, now)
        return True
