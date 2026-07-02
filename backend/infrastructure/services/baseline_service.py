from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime
import os


@dataclass
class PricePoint:
    price: float
    timestamp: datetime
    region: str | None = None
    device_type: str | None = None


class BaselineService(ABC):
    @abstractmethod
    async def get_current_price(self, url: str) -> float | None: ...

    @abstractmethod
    async def get_price_history(self, url: str) -> list[PricePoint]: ...


def get_baseline_service() -> "BaselineService":
    """Factory controlled by USE_MOCK_DATA env var (defaults true for dev)."""
    if os.environ.get("USE_MOCK_DATA", "true").lower() == "true":
        from infrastructure.services.mock_baseline_service import MockBaselineService
        return MockBaselineService()
    raise NotImplementedError(
        "Real baseline service not configured. "
        "Set USE_MOCK_DATA=true or implement a licensed provider (Keepa, PA-API)."
    )
