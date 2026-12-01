import logging
from datetime import UTC, datetime, timedelta
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import APIRouter, BackgroundTasks, Body, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from domain.services.noise_floor import NoiseFloorService, PriceObservation
from domain.services.sanitizer import sanitize_url
from infrastructure.database import get_session
from infrastructure.rate_limiter import TokenBucket
from infrastructure.repositories.price_report_repo import PriceReportRepository
from infrastructure.workers.verifier import verify_price
from presentation.schemas.price_report import (
    PriceDistributionRow,
    PriceReportRequest,
    PriceReportResponse,
    PriceSummaryResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1", tags=["price-reports"])

_rate_limiter = TokenBucket(capacity=100, refill_rate=10.0)
_noise_floor = NoiseFloorService(window_minutes=30, signal_threshold_pct=10.0)
_PRICE_DELTA_THRESHOLD = 0.15
_NOISE_FLOOR_LOOKBACK_HOURS = 2
_CROWD_AVG_LOOKBACK_DAYS = 30

# Writes are accepted only for the retailers the extension supports — a
# backend-side scope check so arbitrary URLs can't be injected via curl.
_ALLOWED_HOSTS = frozenset({"www.amazon.com", "www.target.com", "www.walmart.com"})


def _client_ip(request: Request) -> str:
    """Best-effort client IP for per-caller rate limiting.

    Render terminates TLS at a proxy that sets X-Forwarded-For
    ("client, proxy1, ..."); the left-most entry is the originating client.
    Used only transiently for rate limiting — never stored or logged.
    """
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"

_EXAMPLES = {
    "normal": {
        "summary": "Normal price — no verifier triggered",
        "description": "Price close to crowd avg. Sanitizer strips utm_* params.",
        "value": {
            "url": "https://www.amazon.com/dp/B08VLCSTPC?utm_source=google&utm_medium=cpc",
            "reported_price": 24.99,
            "currency": "USD",
            "product_name": "Pampers Swaddlers Diapers, Size 1",
        },
    },
    "anomalous": {
        "summary": "Anomalous price — verifier fires in background",
        "description": "Large delta from crowd avg triggers background verification.",
        "value": {
            "url": "https://www.amazon.com/dp/B08VLCSTPC?utm_source=email&session_id=abc123",
            "reported_price": 999.00,
            "currency": "USD",
            "product_name": "Pampers Swaddlers Diapers, Size 1",
        },
    },
    "tracking_heavy": {
        "summary": "Tracking-heavy URL — inspect clean_url in response",
        "description": "All tracking params stripped. Only business params survive.",
        "value": {
            "url": "https://www.walmart.com/ip/HUGGIES-Natural-Care/38236207?utm_source=email&gclid=abc&session_id=s999&auth_token=tok123&fbclid=xyz",
            "reported_price": 45.00,
            "currency": "USD",
            "product_name": "Huggies Natural Care Wipes",
        },
    },
    "bad_url": {
        "summary": "Bad URL — triggers 422 validation error",
        "description": "No scheme (https://) — sanitizer rejects it with a clear error.",
        "value": {
            "url": "example.com/no-scheme",
            "reported_price": 49.99,
            "currency": "USD",
            "product_name": "Something",
        },
    },
}


@router.post(
    "/report-price",
    response_model=PriceReportResponse,
    summary="Submit a price observation",
    description=(
        "Accepts a user-reported price for a product URL. "
        "The URL is sanitized (tracking params stripped) before storage. "
        "Returns the crowd average at time of submission, how far this report deviates from it, "
        "and whether a temporal anomaly was detected within the last 30 minutes."
    ),
)
async def report_price(
    payload: Annotated[PriceReportRequest, Body(openapi_examples=_EXAMPLES)],
    background_tasks: BackgroundTasks,
    request: Request,
    session: AsyncSession = Depends(get_session),
) -> PriceReportResponse:
    # Per-caller rate limiting keyed on client IP (transient — not stored).
    if not _rate_limiter.allow(_client_ip(request)):
        raise HTTPException(status_code=429, detail="Rate limit exceeded")

    try:
        clean_url = sanitize_url(payload.url)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    if urlsplit(clean_url).netloc not in _ALLOWED_HOSTS:
        raise HTTPException(
            status_code=422,
            detail="Reports are only accepted for supported retailers "
            "(amazon.com, target.com, walmart.com).",
        )

    repo = PriceReportRepository(session)

    # Fetch crowd avg BEFORE inserting so this report doesn't skew its own delta.
    # 30-day window prevents stale sale prices from polluting the avg.
    crowd_since = datetime.now(UTC) - timedelta(days=_CROWD_AVG_LOOKBACK_DAYS)
    crowd_avg = await repo.get_avg_for_url(clean_url, since=crowd_since)

    report = await repo.insert(
        clean_url=clean_url,
        product_name=payload.product_name,
        reported_price=payload.reported_price,
        original_price=payload.original_price,
        currency=payload.currency,
        region=payload.region,
        is_prime_member=payload.is_prime_member,
        is_logged_in=payload.is_logged_in,
        device_type=payload.device_type,
        unit_price=payload.unit_price,
        unit=payload.unit,
    )

    orig = f"${payload.original_price:.2f}" if payload.original_price else "not detected"
    logger.info(
        "Report received | price=$%.2f | original=%s | url=%s",
        payload.reported_price,
        orig,
        clean_url,
    )

    delta_from_crowd: float | None = None
    if crowd_avg is not None:
        delta_from_crowd = round(
            (payload.reported_price - crowd_avg) / crowd_avg * 100, 2
        )
        delta_magnitude = abs(delta_from_crowd) / 100
        if delta_magnitude > _PRICE_DELTA_THRESHOLD:
            background_tasks.add_task(verify_price, report.id, clean_url, payload.reported_price)
            logger.info(
                "Anomalous delta %.1f%% from crowd avg $%.2f — verification queued for %s",
                delta_from_crowd,
                crowd_avg,
                clean_url,
            )
    else:
        logger.info("First report for %s — establishing baseline at $%.2f", clean_url, payload.reported_price)

    since = datetime.now(UTC) - timedelta(hours=_NOISE_FLOOR_LOOKBACK_HOURS)
    recent = await repo.get_recent_for_url(clean_url, since)
    observations = [PriceObservation(price=r.reported_price, reported_at=r.created_at) for r in recent]
    noise = _noise_floor.analyze(observations)

    if noise.is_signal:
        logger.info(
            "Temporal anomaly — %.1f%% spread within %d-min window for %s",
            noise.max_within_window_spread_pct,
            noise.window_minutes,
            clean_url,
        )

    return PriceReportResponse(
        clean_url=clean_url,
        accepted=True,
        message="Price report accepted",
        crowd_avg=round(crowd_avg, 2) if crowd_avg is not None else None,
        delta_from_crowd_pct=delta_from_crowd,
        within_window_spread_pct=noise.max_within_window_spread_pct,
        is_temporal_anomaly=noise.is_signal,
    )


@router.get(
    "/prices",
    response_model=list[PriceSummaryResponse],
    summary="All crowd-aggregated price summaries",
    description=(
        "Returns aggregated price data for every URL that has at least one report, "
        "sorted by report count descending. "
        "Each entry includes min/avg/max reported price and `spread_pct` — "
        "the primary surveillance pricing signal. "
        "Treat entries with `report_count` < 5 as indicative only."
    ),
)
async def get_prices(
    session: AsyncSession = Depends(get_session),
) -> list[PriceSummaryResponse]:
    repo = PriceReportRepository(session)
    summaries = await repo.get_crowd_summary()
    return [
        PriceSummaryResponse(
            clean_url=s.clean_url,
            product_name=s.product_name,
            report_count=s.report_count,
            avg_price=s.avg_price,
            min_price=s.min_price,
            max_price=s.max_price,
            spread_pct=s.spread_pct,
            currency=s.currency,
            last_reported_at=s.last_reported_at,
            raw_spread_pct=s.raw_spread_pct,
            has_price_outlier=s.has_outlier,
        )
        for s in summaries
    ]


@router.get(
    "/prices/raw",
    response_model=list[PriceDistributionRow],
    summary="Raw (untrimmed) price distribution for a URL",
    description=(
        "Returns each distinct reported price + unit price for a product URL, with "
        "how many reporters saw it — the RAW distribution before outlier trimming. "
        "Surfaces single-reporter differences the aggregated summary hides. No PII."
    ),
)
async def get_price_distribution(
    url: str,
    session: AsyncSession = Depends(get_session),
) -> list[PriceDistributionRow]:
    try:
        clean_url = sanitize_url(url)
    except ValueError:
        return []
    repo = PriceReportRepository(session)
    rows = await repo.get_price_distribution(clean_url)
    return [
        PriceDistributionRow(
            reported_price=r.reported_price,
            unit_price=r.unit_price,
            unit=r.unit,
            count=r.count,
        )
        for r in rows
    ]


@router.get(
    "/prices/lookup",
    response_model=PriceSummaryResponse | None,
    summary="Price summary for a specific URL",
    description=(
        "Returns the crowd-aggregated price summary for a single product URL. "
        "Pass the clean product URL (no tracking params) as the `url` query parameter. "
        "Returns `null` if no reports exist for that URL yet."
    ),
)
async def get_price_for_url(
    url: str,
    session: AsyncSession = Depends(get_session),
) -> PriceSummaryResponse | None:
    try:
        clean_url = sanitize_url(url)
    except ValueError:
        return None

    repo = PriceReportRepository(session)
    summaries = await repo.get_crowd_summary()
    match = next((s for s in summaries if s.clean_url == clean_url), None)
    if match is None:
        return None
    return PriceSummaryResponse(
        clean_url=match.clean_url,
        product_name=match.product_name,
        report_count=match.report_count,
        avg_price=match.avg_price,
        min_price=match.min_price,
        max_price=match.max_price,
        spread_pct=match.spread_pct,
        currency=match.currency,
        last_reported_at=match.last_reported_at,
        raw_spread_pct=match.raw_spread_pct,
        has_price_outlier=match.has_outlier,
    )
