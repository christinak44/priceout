"""
Remove obvious test / non-product rows from the Priceprism DB.

Targets the configured DB via PRICEPRISM_DATABASE_URL (Postgres when the repo-root
.env is loaded). DRY-RUN by default — pass --apply to actually delete.

Deletes rows whose clean_url matches a test/non-product pattern:
  - books.toscrape.com, example.com, localhost         (test fixtures/URLs)
  - /dp/test...                                         (fake ASIN test widgets)
  - amazon.com/s?  (search pages)
  - target.com/b/ , target.com/c/ , target.com/pl/     (brand / category / promo lists)

Keeps every real product page (target.com/p/..., amazon.com/<product>/dp/...).
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import func, or_, select

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env", override=False)
sys.path.insert(0, str(ROOT / "backend"))

from infrastructure.database import DATABASE_URL, PriceReport, SessionFactory, engine  # noqa: E402

TEST_PATTERNS = (
    "%books.toscrape.com%",
    "%example.com%",
    "%localhost%",
    "%/dp/test%",
    "%amazon.com/s?%",
    "%target.com/b/%",
    "%target.com/c/%",
    "%target.com/pl/%",
)


def _match():
    lowered = func.lower(PriceReport.clean_url)
    return or_(*(lowered.like(p) for p in TEST_PATTERNS))


async def main() -> None:
    apply = "--apply" in sys.argv
    async with SessionFactory() as session:
        rows = (
            await session.execute(
                select(PriceReport.product_name, PriceReport.clean_url).where(_match())
            )
        ).all()

        print(f"{'ACTION':7} matched {len(rows)} row(s) for deletion:")
        for name, url in rows:
            print(f"  - {name[:38]:38}  {url[:60]}")

        if not apply:
            print("\nDRY-RUN — nothing deleted. Re-run with --apply to delete.")
        else:
            result = await session.execute(PriceReport.__table__.delete().where(_match()))
            await session.commit()
            print(f"\nDELETED {result.rowcount} row(s).")

        remaining = (
            await session.execute(select(func.count(PriceReport.id)))
        ).scalar()
        print(f"Remaining reports: {remaining}")

    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
