"""
Back up / restore the price_reports table.

Backup (default):
    python scripts/backup_db.py
    -> writes backups/price_reports-<UTC>.json and backups/latest.json

Restore:
    python scripts/backup_db.py --restore backups/<file>.json [--force]
    (without --force it refuses if the table already has rows)

Targets whatever PRICEPRISM_DATABASE_URL points at (Postgres via repo-root .env,
or a GitHub Action secret). The data is aggregate/no-PII, so snapshots are safe
to keep in the (private) repo.
"""

from __future__ import annotations

import asyncio
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import delete, func, select

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env", override=False)
sys.path.insert(0, str(ROOT / "backend"))

from infrastructure.database import (  # noqa: E402
    PriceReport,
    SessionFactory,
    create_tables,
    engine,
)

BACKUP_DIR = ROOT / "backups"
COLUMNS = (
    "id", "clean_url", "product_name", "reported_price", "original_price",
    "currency", "created_at", "verified_price", "verified_at", "region",
    "is_prime_member", "is_logged_in", "device_type",
)


def _serialize(row: PriceReport) -> dict:
    out: dict = {}
    for col in COLUMNS:
        val = getattr(row, col)
        out[col] = val.isoformat() if isinstance(val, datetime) else val
    return out


def _parse_dt(value: object) -> datetime | None:
    return datetime.fromisoformat(str(value)) if value else None


async def backup() -> None:
    BACKUP_DIR.mkdir(exist_ok=True)
    async with SessionFactory() as session:
        rows = (await session.execute(select(PriceReport))).scalars().all()
        data = [_serialize(r) for r in rows]

    ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    payload = json.dumps({"exported_at": ts, "count": len(data), "rows": data}, indent=2)
    out = BACKUP_DIR / f"price_reports-{ts}.json"
    out.write_text(payload)
    (BACKUP_DIR / "latest.json").write_text(payload)
    print(f"Backed up {len(data)} rows -> {out.relative_to(ROOT)}")
    await engine.dispose()


async def restore(path: str, force: bool) -> None:
    payload = json.loads(Path(path).read_text())
    rows = payload["rows"]
    await create_tables()
    async with SessionFactory() as session:
        existing = (await session.execute(select(func.count(PriceReport.id)))).scalar()
        if existing and not force:
            print(f"Target has {existing} rows — pass --force to wipe & restore.")
            await engine.dispose()
            return
        if force and existing:
            await session.execute(delete(PriceReport))
            await session.commit()
        for r in rows:
            kwargs = {k: r.get(k) for k in COLUMNS if k != "id"}
            kwargs["created_at"] = _parse_dt(kwargs.get("created_at"))
            kwargs["verified_at"] = _parse_dt(kwargs.get("verified_at"))
            if kwargs["created_at"] is None:
                kwargs.pop("created_at")  # let the server default apply
            session.add(PriceReport(**kwargs))
        await session.commit()
        total = (await session.execute(select(func.count(PriceReport.id)))).scalar()
    print(f"Restored {len(rows)} rows; target now has {total}.")
    await engine.dispose()


async def main() -> None:
    args = sys.argv[1:]
    if "--restore" in args:
        path = args[args.index("--restore") + 1]
        await restore(path, "--force" in args)
    else:
        await backup()


if __name__ == "__main__":
    asyncio.run(main())
