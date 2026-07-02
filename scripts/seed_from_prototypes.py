"""
Seed the Priceprism DB with real crowd reports from the two prototype repos.

These are genuine (dev/demo) observations collected during the prototype phase —
Track B's schema matches 1:1; Track A's is column-mapped (and A has no
product_name, so we synthesize a readable one). Not fabricated data.

Usage:
    python scripts/seed_from_prototypes.py [--force]

By default it refuses to run if the target already has reports (so it won't
clobber real extension submissions). --force wipes and reseeds.
"""

from __future__ import annotations

import os
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGET = ROOT / "backend" / "priceprism.db"

# Prototype source DBs (override via env if they live elsewhere).
B_DB = Path(os.environ.get(
    "PROTO_B_DB",
    "/Users/me/Desktop/learning-architecture/experiments/open-price-b/openprice.db",
))
A_DB = Path(os.environ.get(
    "PROTO_A_DB",
    "/Users/me/Desktop/learning-architecture/experiments/open-price-a/data/openprice.db",
))

DDL = """
CREATE TABLE IF NOT EXISTS price_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  clean_url VARCHAR NOT NULL,
  product_name VARCHAR NOT NULL,
  reported_price FLOAT NOT NULL,
  original_price REAL,
  currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
  verified_price REAL,
  verified_at DATETIME,
  region VARCHAR(32),
  is_prime_member BOOLEAN,
  is_logged_in BOOLEAN,
  device_type VARCHAR(16)
);
CREATE INDEX IF NOT EXISTS ix_price_reports_clean_url ON price_reports (clean_url);
"""

COLS = (
    "clean_url, product_name, reported_price, original_price, currency, "
    "created_at, verified_price, verified_at, region, is_prime_member, "
    "is_logged_in, device_type"
)


def _name_from(url: str, category: str | None) -> str:
    if category:
        return f"{category.strip().title()} product"
    host = url.split("//")[-1].split("/")[0] if "//" in url else url
    return f"Reported product ({host})"


def main() -> None:
    force = "--force" in sys.argv
    con = sqlite3.connect(TARGET)
    con.executescript(DDL)

    existing = con.execute("SELECT count(*) FROM price_reports").fetchone()[0]
    if existing and not force:
        print(f"Target already has {existing} rows — pass --force to wipe & reseed.")
        return
    if force:
        con.execute("DELETE FROM price_reports")

    total = 0

    # Track B — identical schema, straight copy.
    if B_DB.exists():
        b = sqlite3.connect(B_DB)
        rows = b.execute(f"SELECT {COLS} FROM price_reports").fetchall()
        con.executemany(
            f"INSERT INTO price_reports ({COLS}) VALUES ({','.join(['?'] * 12)})", rows
        )
        b.close()
        print(f"Track B: migrated {len(rows)} rows")
        total += len(rows)

    # Track A — column-mapped; synthesize product_name.
    if A_DB.exists():
        a = sqlite3.connect(A_DB)
        src = a.execute(
            "SELECT sanitized_url, observed_price, list_price, category, "
            "observed_at, region, is_logged_in, is_prime_member, device_type "
            "FROM price_reports"
        ).fetchall()
        mapped = [
            (
                url, _name_from(url, cat), obs, lst, "USD", at,
                None, None, region, prime, logged, device,
            )
            for (url, obs, lst, cat, at, region, logged, prime, device) in src
        ]
        con.executemany(
            f"INSERT INTO price_reports ({COLS}) VALUES ({','.join(['?'] * 12)})", mapped
        )
        a.close()
        print(f"Track A: migrated {len(mapped)} rows")
        total += len(mapped)

    con.commit()
    grand = con.execute("SELECT count(*) FROM price_reports").fetchone()[0]
    con.close()
    print(f"Done. Inserted {total}; target now has {grand} reports at {TARGET}")


if __name__ == "__main__":
    main()
