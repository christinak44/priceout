from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from infrastructure.database import PriceReport


@dataclass
class RecentReport:
    reported_price: float
    created_at: datetime


@dataclass
class CrowdSummary:
    clean_url: str
    product_name: str
    report_count: int
    avg_price: float
    min_price: float
    max_price: float
    currency: str
    last_reported_at: datetime

    @property
    def spread_pct(self) -> float:
        """Price spread across all crowd reports — key surveillance pricing signal."""
        if self.min_price == 0:
            return 0.0
        return round((self.max_price - self.min_price) / self.min_price * 100, 2)


class PriceReportRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def insert(
        self,
        clean_url: str,
        product_name: str,
        reported_price: float,
        currency: str,
        original_price: float | None = None,
        region: str | None = None,
        is_prime_member: bool | None = None,
        is_logged_in: bool | None = None,
        device_type: str | None = None,
    ) -> PriceReport:
        report = PriceReport(
            clean_url=clean_url,
            product_name=product_name,
            reported_price=reported_price,
            original_price=original_price,
            currency=currency,
            region=region,
            is_prime_member=is_prime_member,
            is_logged_in=is_logged_in,
            device_type=device_type,
        )
        self._session.add(report)
        await self._session.commit()
        await self._session.refresh(report)
        return report

    async def update_verified_price(self, report_id: int, verified_price: float) -> None:
        """Write back the baseline-delegated price and timestamp to the originating report.

        The value comes from BaselineService (licensed/mock feed), NOT from HTML
        scraping — the verifier only does a reachability check on the live URL.
        """
        result = await self._session.execute(
            select(PriceReport).where(PriceReport.id == report_id)
        )
        report = result.scalar_one_or_none()
        if report is None:
            return
        report.verified_price = verified_price
        report.verified_at = datetime.now(UTC)
        await self._session.commit()

    async def get_recent_for_url(self, clean_url: str, since: datetime) -> list[RecentReport]:
        """Returns price + timestamp for all reports on a URL after `since`."""
        result = await self._session.execute(
            select(PriceReport.reported_price, PriceReport.created_at)
            .where(PriceReport.clean_url == clean_url)
            .where(PriceReport.created_at >= since)
            .order_by(PriceReport.created_at)
        )
        return [RecentReport(reported_price=row.reported_price, created_at=row.created_at) for row in result.all()]

    async def get_avg_for_url(self, clean_url: str, since: datetime | None = None) -> float | None:
        """Returns crowd average reported price for a URL within the lookback window, or None if no prior reports."""
        query = select(func.avg(PriceReport.reported_price)).where(
            PriceReport.clean_url == clean_url
        )
        if since is not None:
            query = query.where(PriceReport.created_at >= since)
        result = await self._session.execute(query)
        return result.scalar()

    async def get_crowd_summary(self) -> list[CrowdSummary]:
        """Aggregate crowd data grouped by URL — foundation of the B2B data API."""
        # product_name/currency are aggregated (not just selected) so this is
        # valid under Postgres' strict GROUP BY — SQLite is lenient, Postgres is
        # not. func.max picks one deterministic value per URL group.
        result = await self._session.execute(
            select(
                PriceReport.clean_url,
                func.max(PriceReport.product_name).label("product_name"),
                func.count(PriceReport.id).label("report_count"),
                func.avg(PriceReport.reported_price).label("avg_price"),
                func.min(PriceReport.reported_price).label("min_price"),
                func.max(PriceReport.reported_price).label("max_price"),
                func.max(PriceReport.currency).label("currency"),
                func.max(PriceReport.created_at).label("last_reported_at"),
            ).group_by(PriceReport.clean_url)
            .order_by(func.count(PriceReport.id).desc())
        )
        return [
            CrowdSummary(
                clean_url=row.clean_url,
                product_name=row.product_name,
                report_count=row.report_count,
                avg_price=round(row.avg_price, 2),
                min_price=round(row.min_price, 2),
                max_price=round(row.max_price, 2),
                currency=row.currency,
                last_reported_at=row.last_reported_at,
            )
            for row in result.all()
        ]
