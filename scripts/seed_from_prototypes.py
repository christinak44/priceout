"""
Seed the Priceprism DB with real crowd reports from the two prototype repos.

These are genuine (dev/demo) observations from the prototype phase — Track B's
schema matches 1:1; Track A's is column-mapped (A has no product_name, so we
synthesize a readable one). Not fabricated data.

Targets whatever ``PRICEPRISM_DATABASE_URL`` points at (SQLite by default, or
Postgres when the repo-root ``.env`` is present) — so the same command seeds
local SQLite or your Supabase Postgres.

Usage:
    python scripts/seed_from_prototypes.py [--force]

Refuses to run if the target already has reports, unless --force (which wipes
and reseeds).
"""

from __future__ import annotations

import asyncio
import os
import sqlite3
import sys
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import delete, func, select

ROOT = Path(__file__).resolve().parent.parent
# Load .env BEFORE importing the app DB module (it reads the URL at import time).
# override=False → an explicit PRICEPRISM_DATABASE_URL in the shell still wins.
load_dotenv(ROOT / ".env", override=False)
sys.path.insert(0, str(ROOT / "backend"))

from infrastructure.database import (  # noqa: E402
    DATABASE_URL,
    PriceReport,
    SessionFactory,
    create_tables,
    engine,
)

B_DB = Path(os.environ.get(
    "PROTO_B_DB",
    "/Users/me/Desktop/learning-architecture/experiments/open-price-b/openprice.db",
))
A_DB = Path(os.environ.get(
    "PROTO_A_DB",
    "/Users/me/Desktop/learning-architecture/experiments/open-price-a/data/openprice.db",
))


def _parse_dt(value: object) -> datetime | None:
    if not value:
        return None
    s = str(value).strip().replace("Z", "+00:00")
    try:
        return datetime.fromisoformat(s)
    except ValueError:
        pass
    for fmt in ("%Y-%m-%d %H:%M:%S.%f", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None


def _to_bool(value: object) -> bool | None:
    return None if value is None else bool(value)


def _name_from(url: str, category: str | None) -> str:
    if category:
        return f"{category.strip().title()} product"
    host = url.split("//")[-1].split("/")[0] if "//" in url else url
    return f"Reported product ({host})"


def _rows_from_b() -> list[dict]:
    if not B_DB.exists():
        return []
    con = sqlite3.connect(B_DB)
    rows = con.execute(
        "SELECT clean_url, product_name, reported_price, original_price, currency, "
        "created_at, verified_price, verified_at, region, is_prime_member, "
        "is_logged_in, device_type FROM price_reports"
    ).fetchall()
    con.close()
    return [
        dict(
            clean_url=r[0], product_name=r[1], reported_price=r[2], original_price=r[3],
            currency=r[4] or "USD", created_at=_parse_dt(r[5]), verified_price=r[6],
            verified_at=_parse_dt(r[7]), region=r[8], is_prime_member=_to_bool(r[9]),
            is_logged_in=_to_bool(r[10]), device_type=r[11],
        )
        for r in rows
    ]


def _rows_from_a() -> list[dict]:
    if not A_DB.exists():
        return []
    con = sqlite3.connect(A_DB)
    rows = con.execute(
        "SELECT sanitized_url, observed_price, list_price, category, observed_at, "
        "region, is_logged_in, is_prime_member, device_type FROM price_reports"
    ).fetchall()
    con.close()
    return [
        dict(
            clean_url=r[0], product_name=_name_from(r[0], r[3]), reported_price=r[1],
            original_price=r[2], currency="USD", created_at=_parse_dt(r[4]),
            verified_price=None, verified_at=None, region=r[5],
            is_logged_in=_to_bool(r[6]), is_prime_member=_to_bool(r[7]), device_type=r[8],
        )
        for r in rows
    ]


async def main() -> None:
    force = "--force" in sys.argv
    await create_tables()

    async with SessionFactory() as session:
        existing = (await session.execute(select(func.count(PriceReport.id)))).scalar()
        if existing and not force:
            print(f"Target already has {existing} rows — pass --force to wipe & reseed.")
            await engine.dispose()
            return
        if force and existing:
            await session.execute(delete(PriceReport))
            await session.commit()

        rows = _rows_from_b() + _rows_from_a()
        for r in rows:
            # Drop created_at when unparseable so the server default applies.
            kwargs = {k: v for k, v in r.items() if not (k == "created_at" and v is None)}
            session.add(PriceReport(**kwargs))
        await session.commit()

        total = (await session.execute(select(func.count(PriceReport.id)))).scalar()

    target = DATABASE_URL.split("@")[-1] if "@" in DATABASE_URL else DATABASE_URL
    print(f"Inserted {len(rows)} rows. Target now has {total} reports. DB: {target}")
    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
