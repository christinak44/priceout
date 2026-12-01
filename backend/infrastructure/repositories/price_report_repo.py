from collections import defaultdict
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
class PriceDistribution:
    reported_price: float
    unit_price: float | None
    unit: str | None
    count: int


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
    raw_min_price: float = 0.0
    raw_max_price: float = 0.0
    has_outlier: bool = False

    @property
    def spread_pct(self) -> float:
        """Outlier-trimmed spread — the poisoning-resistant public signal."""
        if self.min_price == 0:
            return 0.0
        return round((self.max_price - self.min_price) / self.min_price * 100, 2)

    @property
    def raw_spread_pct(self) -> float:
        """Spread across ALL reports before trimming — exceeds spread_pct when a
        single reporter diverged (the personalization signal the trim would hide)."""
        if self.raw_min_price == 0:
            return 0.0
        return round((self.raw_max_price - self.raw_min_price) / self.raw_min_price * 100, 2)


_MIN_REPORTS_FOR_TRIM = 5


def _trim_outliers(prices: list[float]) -> list[float]:
    """Drop the lowest/highest ~10% (at least one each) once there are enough
    reports, so a single forged extreme can't dominate the dispersion signal.
    Returns the input unchanged below the threshold (low-count rows are flagged
    indicative in the dashboard)."""
    n = len(prices)
    if n < _MIN_REPORTS_FOR_TRIM:
        return prices
    k = max(1, n // 10)
    return prices[k : n - k]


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
        unit_price: float | None = None,
        unit: str | None = None,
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
            unit_price=unit_price,
            unit=unit,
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

    async def get_price_distribution(self, clean_url: str) -> list[PriceDistribution]:
        """RAW, untrimmed distribution for a URL: each distinct (price, unit_price,
        unit) with its reporter count. Exposes single-reporter differences the
        outlier-trimmed summary suppresses."""
        result = await self._session.execute(
            select(
                PriceReport.reported_price,
                PriceReport.unit_price,
                PriceReport.unit,
                func.count().label("count"),
            )
            .where(PriceReport.clean_url == clean_url)
            .group_by(PriceReport.reported_price, PriceReport.unit_price, PriceReport.unit)
            .order_by(func.count().desc())
        )
        return [
            PriceDistribution(
                reported_price=row.reported_price,
                unit_price=row.unit_price,
                unit=row.unit,
                count=row.count,
            )
            for row in result.all()
        ]

    async def get_crowd_summary(self) -> list[CrowdSummary]:
        """Aggregate crowd data per URL — the foundation of the B2B data API.

        min/avg/max/spread are computed on an OUTLIER-TRIMMED set once a URL has
        >= 5 reports (the lowest/highest ~10% are dropped), so a single forged
        extreme report cannot fabricate or mask a spread signal. report_count is
        the raw total; below the threshold raw values are used (and flagged
        indicative in the dashboard).
        """
        result = await self._session.execute(
            select(
                PriceReport.clean_url,
                PriceReport.product_name,
                PriceReport.reported_price,
                PriceReport.currency,
                PriceReport.created_at,
            ).order_by(PriceReport.clean_url, PriceReport.created_at)
        )
        groups: dict[str, list] = defaultdict(list)
        for row in result.all():
            groups[row.clean_url].append(row)

        summaries: list[CrowdSummary] = []
        for clean_url, rows in groups.items():
            all_prices = sorted(r.reported_price for r in rows)
            retained = _trim_outliers(all_prices)
            t_min, t_max = min(retained), max(retained)
            raw_min, raw_max = all_prices[0], all_prices[-1]
            summaries.append(
                CrowdSummary(
                    clean_url=clean_url,
                    product_name=rows[-1].product_name,  # most recently reported
                    report_count=len(rows),
                    avg_price=round(sum(retained) / len(retained), 2),
                    min_price=round(t_min, 2),
                    max_price=round(t_max, 2),
                    currency=rows[-1].currency,
                    last_reported_at=max(r.created_at for r in rows),
                    raw_min_price=round(raw_min, 2),
                    raw_max_price=round(raw_max, 2),
                    # A trimmed-off value strictly outside the trimmed range is a real
                    # divergent reporter (not just an identical value the trim dropped).
                    has_outlier=(raw_min < t_min or raw_max > t_max),
                )
            )
        summaries.sort(key=lambda s: s.report_count, reverse=True)
        return summaries
