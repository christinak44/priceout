"""
Integration tests for the FastAPI routes.

Uses the shared `client` (ASGITransport) and `session_factory` fixtures from
conftest.py. asyncio_mode = "auto" — no @pytest.mark.asyncio needed.

The optional-context and observation tests assert PERSISTENCE (they read the
row back from the DB), not merely the HTTP status — closing the weak-coverage
gap flagged in the merge blueprint for A's original 202-only assertion.
"""

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker

from infrastructure.database import PriceReport

_VALID_PAYLOAD: dict[str, object] = {
    "url": "https://www.amazon.com/item/42",
    "reported_price": 49.99,
    "currency": "USD",
    "product_name": "Test Widget",
}


# ---------------------------------------------------------------------------
# POST /api/v1/report-price
# ---------------------------------------------------------------------------


async def test_report_price_returns_200(client: httpx.AsyncClient) -> None:
    response = await client.post("/api/v1/report-price", json=_VALID_PAYLOAD)
    assert response.status_code == 200
    data = response.json()
    assert data["accepted"] is True
    assert "utm_" not in data["clean_url"]


async def test_report_price_strips_utm(client: httpx.AsyncClient) -> None:
    payload = {**_VALID_PAYLOAD, "url": "https://www.amazon.com/item/42?utm_source=google&sku=ABC"}
    response = await client.post("/api/v1/report-price", json=payload)
    assert response.status_code == 200
    clean_url = response.json()["clean_url"]
    assert "utm_source" not in clean_url
    assert "sku=ABC" in clean_url


async def test_report_price_canonicalizes_host(client: httpx.AsyncClient) -> None:
    # End-to-end proof the harvested canonicalizer runs in the route: host lowercased.
    payload = {**_VALID_PAYLOAD, "url": "https://Www.Amazon.COM/item/42#frag"}
    response = await client.post("/api/v1/report-price", json=payload)
    assert response.status_code == 200
    assert response.json()["clean_url"] == "https://www.amazon.com/item/42"


async def test_report_price_invalid_price(client: httpx.AsyncClient) -> None:
    payload = {**_VALID_PAYLOAD, "reported_price": -5}
    response = await client.post("/api/v1/report-price", json=payload)
    assert response.status_code == 422


async def test_report_price_no_scheme_url(client: httpx.AsyncClient) -> None:
    payload = {**_VALID_PAYLOAD, "url": "www.amazon.com/item/42"}
    response = await client.post("/api/v1/report-price", json=payload)
    assert response.status_code == 422


async def test_report_price_rejects_non_retailer_host(client: httpx.AsyncClient) -> None:
    # Backend scope check (anti-abuse): only the extension's supported retailers
    # are accepted, so arbitrary URLs can't be injected via curl.
    payload = {**_VALID_PAYLOAD, "url": "https://evil.example.com/item/42"}
    response = await client.post("/api/v1/report-price", json=payload)
    assert response.status_code == 422


async def test_report_price_rejects_absurd_price(client: httpx.AsyncClient) -> None:
    # Price ceiling blocks garbage values that could poison the signal at low N.
    payload = {**_VALID_PAYLOAD, "reported_price": 200_000}
    response = await client.post("/api/v1/report-price", json=payload)
    assert response.status_code == 422


async def test_report_price_rejects_oversized_name(client: httpx.AsyncClient) -> None:
    payload = {**_VALID_PAYLOAD, "product_name": "x" * 400}
    response = await client.post("/api/v1/report-price", json=payload)
    assert response.status_code == 422


async def test_report_price_rejects_out_of_enum_region(client: httpx.AsyncClient) -> None:
    # Constrained Literal enum guarantees non-identifying values — free-form rejected.
    payload = {**_VALID_PAYLOAD, "region": "90210"}
    response = await client.post("/api/v1/report-price", json=payload)
    assert response.status_code == 422


async def test_report_price_crowd_avg_on_second_report(client: httpx.AsyncClient) -> None:
    first = await client.post("/api/v1/report-price", json=_VALID_PAYLOAD)
    assert first.status_code == 200
    assert first.json()["crowd_avg"] is None

    second = await client.post("/api/v1/report-price", json=_VALID_PAYLOAD)
    assert second.status_code == 200
    assert second.json()["crowd_avg"] is not None


async def test_report_price_rate_limit(client: httpx.AsyncClient) -> None:
    import presentation.routes.report_price as rp

    original_refill = rp._rate_limiter._refill_rate
    rp._rate_limiter._refill_rate = 0.0  # freeze refill so the bucket exhausts
    try:
        statuses = [
            (await client.post("/api/v1/report-price", json=_VALID_PAYLOAD)).status_code
            for _ in range(101)
        ]
    finally:
        rp._rate_limiter._refill_rate = original_refill

    assert 429 in statuses


# ---------------------------------------------------------------------------
# Persistence (assert DB state, not just HTTP) — blueprint step 5
# ---------------------------------------------------------------------------


async def test_report_price_persists_observation(
    client: httpx.AsyncClient,
    session_factory: async_sessionmaker,
) -> None:
    response = await client.post("/api/v1/report-price", json=_VALID_PAYLOAD)
    assert response.status_code == 200

    async with session_factory() as session:
        rows = (await session.execute(select(PriceReport))).scalars().all()
    assert len(rows) == 1
    assert rows[0].clean_url == "https://www.amazon.com/item/42"
    assert rows[0].reported_price == pytest.approx(49.99)


async def test_report_price_persists_optional_context(
    client: httpx.AsyncClient,
    session_factory: async_sessionmaker,
) -> None:
    payload = {
        **_VALID_PAYLOAD,
        "original_price": 79.99,
        "region": "us-west",
        "is_logged_in": True,
        "is_prime_member": False,
        "device_type": "desktop",
    }
    response = await client.post("/api/v1/report-price", json=payload)
    assert response.status_code == 200

    async with session_factory() as session:
        row = (await session.execute(select(PriceReport))).scalars().one()

    # The coarse context actually landed in the row — not just a 200.
    assert row.region == "us-west"
    assert row.is_logged_in is True
    assert row.is_prime_member is False
    assert row.device_type == "desktop"
    assert row.original_price == pytest.approx(79.99)


async def test_report_price_persists_unit_price(
    client: httpx.AsyncClient,
    session_factory: async_sessionmaker,
) -> None:
    # Unit price + unit land in the row; `unit` is normalized (lowercased +
    # whitespace-collapsed) so variant packs group on a common unit downstream.
    payload = {**_VALID_PAYLOAD, "unit_price": 6.65, "unit": "100  Count"}
    response = await client.post("/api/v1/report-price", json=payload)
    assert response.status_code == 200

    async with session_factory() as session:
        row = (await session.execute(select(PriceReport))).scalars().one()
    assert row.unit_price == pytest.approx(6.65)
    assert row.unit == "100 count"


async def test_report_price_unit_fields_optional(
    client: httpx.AsyncClient,
    session_factory: async_sessionmaker,
) -> None:
    # Backward-compat: an extension that doesn't send unit fields still succeeds;
    # the columns default to null (old build keeps working against new backend).
    response = await client.post("/api/v1/report-price", json=_VALID_PAYLOAD)
    assert response.status_code == 200

    async with session_factory() as session:
        row = (await session.execute(select(PriceReport))).scalars().one()
    assert row.unit_price is None
    assert row.unit is None


async def test_report_price_rejects_negative_unit_price(client: httpx.AsyncClient) -> None:
    payload = {**_VALID_PAYLOAD, "unit_price": -1}
    response = await client.post("/api/v1/report-price", json=payload)
    assert response.status_code == 422


# ---------------------------------------------------------------------------
# GET /api/v1/prices
# ---------------------------------------------------------------------------


async def test_get_prices_empty(client: httpx.AsyncClient) -> None:
    response = await client.get("/api/v1/prices")
    assert response.status_code == 200
    assert response.json() == []


async def test_get_prices_returns_summary(client: httpx.AsyncClient) -> None:
    post_r = await client.post("/api/v1/report-price", json=_VALID_PAYLOAD)
    assert post_r.status_code == 200

    response = await client.get("/api/v1/prices")
    assert response.status_code == 200
    summaries = response.json()
    assert len(summaries) == 1
    summary = summaries[0]
    assert summary["clean_url"] == "https://www.amazon.com/item/42"
    assert summary["avg_price"] == pytest.approx(49.99)
    assert summary["report_count"] == 1


async def test_get_prices_spread_increases_with_variance(client: httpx.AsyncClient) -> None:
    await client.post("/api/v1/report-price", json={**_VALID_PAYLOAD, "reported_price": 100.0})
    await client.post("/api/v1/report-price", json={**_VALID_PAYLOAD, "reported_price": 200.0})
    response = await client.get("/api/v1/prices")
    assert response.status_code == 200
    assert response.json()[0]["spread_pct"] == pytest.approx(100.0)


async def test_prices_flags_single_reporter_outlier(client: httpx.AsyncClient) -> None:
    # 6 at one price + 1 higher: the trim hides the lone value from spread_pct, but
    # has_price_outlier + raw_spread_pct surface it (the personalization signal).
    for _ in range(6):
        await client.post("/api/v1/report-price", json={**_VALID_PAYLOAD, "reported_price": 27.97})
    await client.post("/api/v1/report-price", json={**_VALID_PAYLOAD, "reported_price": 29.97})

    s = (await client.get("/api/v1/prices")).json()[0]
    assert s["spread_pct"] == pytest.approx(0.0)        # public: trimmed clean
    assert s["has_price_outlier"] is True               # but flagged for investigation
    assert s["raw_spread_pct"] > 0                       # raw shows the divergence


async def test_prices_no_outlier_flag_when_uniform(client: httpx.AsyncClient) -> None:
    for _ in range(6):
        await client.post("/api/v1/report-price", json={**_VALID_PAYLOAD, "reported_price": 27.97})
    s = (await client.get("/api/v1/prices")).json()[0]
    assert s["has_price_outlier"] is False
    assert s["raw_spread_pct"] == pytest.approx(0.0)


async def test_prices_raw_shows_untrimmed_distribution(client: httpx.AsyncClient) -> None:
    # The raw endpoint exposes a lone different price that the trimmed summary hides.
    await client.post("/api/v1/report-price", json={**_VALID_PAYLOAD, "reported_price": 27.97})
    await client.post(
        "/api/v1/report-price",
        json={**_VALID_PAYLOAD, "reported_price": 27.97, "unit_price": 6.65, "unit": "100 count"},
    )
    await client.post("/api/v1/report-price", json={**_VALID_PAYLOAD, "reported_price": 29.97})

    r = await client.get("/api/v1/prices/raw", params={"url": _VALID_PAYLOAD["url"]})
    assert r.status_code == 200
    rows = r.json()
    assert {row["reported_price"] for row in rows} == {27.97, 29.97}
    assert sum(row["count"] for row in rows) == 3
    # unit_price round-trips on the row that carried it
    assert any(row["unit_price"] == pytest.approx(6.65) and row["unit"] == "100 count" for row in rows)


async def test_crowd_summary_trims_outliers(client: httpx.AsyncClient) -> None:
    # Four honest reports + one forged extreme. With >= 5 reports the outlier is
    # trimmed, so a single poison report can't fabricate a spread signal.
    for price in (100.0, 100.0, 100.0, 100.0, 100_000.0):
        r = await client.post("/api/v1/report-price", json={**_VALID_PAYLOAD, "reported_price": price})
        assert r.status_code == 200
    summary = (await client.get("/api/v1/prices")).json()[0]
    assert summary["report_count"] == 5  # raw total preserved
    assert summary["max_price"] == pytest.approx(100.0)  # outlier trimmed
    assert summary["spread_pct"] == pytest.approx(0.0)


async def test_prices_lookup_roundtrip(client: httpx.AsyncClient) -> None:
    await client.post("/api/v1/report-price", json=_VALID_PAYLOAD)
    response = await client.get(
        "/api/v1/prices/lookup", params={"url": "https://www.amazon.com/item/42"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body is not None
    assert body["clean_url"] == "https://www.amazon.com/item/42"
