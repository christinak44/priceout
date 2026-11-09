"""
Stateless, unauthenticated reachability-check worker.

Operates in a clean-room posture:
  - No cookies, no session state, no auth headers
  - No user data passed or stored
  - Confirms URL is reachable, then delegates price lookup to BaselineService,
    and writes the result back to the DB record that triggered verification.
"""

import logging

import httpx

from infrastructure.database import SessionFactory
from infrastructure.repositories.price_report_repo import PriceReportRepository
from infrastructure.services.baseline_service import get_baseline_service

logger = logging.getLogger(__name__)

_TIMEOUT_SECONDS = 10.0


async def verify_price(report_id: int, clean_url: str, reported_price: float) -> None:
    """Confirm clean_url is reachable, fetch baseline price, write it back to the DB.

    Creates its own DB session — background tasks do not receive an injected one.
    """
    if "target.com" in clean_url:
        logger.info(
            "Verifier: skipping target.com (no baseline path in v1) | report_id=%d url=%s",
            report_id,
            clean_url,
        )
        return

    headers = {
        "User-Agent": "PriceOut-Verifier/1.0 (price-transparency-bot)",
    }

    status_code: int | None = None
    reachable = False

    async with httpx.AsyncClient(
        follow_redirects=True,
        timeout=_TIMEOUT_SECONDS,
        cookies=None,
    ) as client:
        try:
            # Stream the request so we read only the response status/headers and
            # never download the page body — a reachability check, not scraping.
            async with client.stream("GET", clean_url, headers=headers) as response:
                status_code = response.status_code
                reachable = response.status_code < 400
        except httpx.RequestError as exc:
            logger.warning(
                "Verifier fetch failed | report_id=%d url=%s error=%s",
                report_id,
                clean_url,
                exc,
            )
            return

    if not reachable:
        logger.info(
            "Verifier: unreachable | report_id=%d url=%s status=%s",
            report_id,
            clean_url,
            status_code,
        )
        return

    baseline_price = await get_baseline_service().get_current_price(clean_url)

    if baseline_price is None:
        logger.info(
            "Verifier: no baseline price available | report_id=%d url=%s reported=%.2f",
            report_id,
            clean_url,
            reported_price,
        )
        return

    async with SessionFactory() as session:
        repo = PriceReportRepository(session)
        await repo.update_verified_price(report_id, baseline_price)

    logger.info(
        "Verifier: wrote verified_price=%.2f | report_id=%d url=%s reported=%.2f",
        baseline_price,
        report_id,
        clean_url,
        reported_price,
    )
