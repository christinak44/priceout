from datetime import datetime, timezone

from infrastructure.services.baseline_service import BaselineService, PricePoint


class MockBaselineService(BaselineService):
    FIXTURES: dict[str, list[PricePoint]] = {
        "http://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html": [
            PricePoint(
                price=51.77,
                timestamp=datetime(2024, 1, 1, tzinfo=timezone.utc),
                region="GB",
                device_type=None,
            )
        ],
    }

    def __init__(self, fixtures: dict[str, list[PricePoint]] | None = None) -> None:
        self._fixtures = fixtures if fixtures is not None else dict(self.FIXTURES)

    @classmethod
    def with_fixtures(cls, fixtures: dict[str, list[PricePoint]]) -> "MockBaselineService":
        return cls(fixtures=fixtures)

    async def get_current_price(self, url: str) -> float | None:
        points = self._fixtures.get(url)
        if not points:
            return None
        return points[-1].price

    async def get_price_history(self, url: str) -> list[PricePoint]:
        return list(self._fixtures.get(url, []))
