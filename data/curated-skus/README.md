# Curated SKU seed protocol

Priceprism grows category wedges through a small, hand-picked SKU set rather than broad catalog scraping. Each wedge file lists starter products used to validate price-report ingestion and crowd aggregation before expanding coverage.

## Data model: crowd-sourced reference

All retailers use **voluntary crowd reports** as the only price signal. There is no server-side baseline lookup (no Keepa, no retailer API, no scraping). The peer median from multiple reporters is the reference.

**Budget note:** $0 out-of-pocket for paid feeds during build. B2B monetization is planned separately — see [`../../docs/CODE_COMPLETE.md`](../../docs/CODE_COMPLETE.md).

See [`../../docs/COMPLIANCE.md`](../../docs/COMPLIANCE.md) and [`../../docs/openprice-compliance-guardrails.md`](../../docs/openprice-compliance-guardrails.md).

## Target scale

- **30–50 SKUs per wedge** at steady state (starter files begin smaller and grow through observation).
- **Observation cadence:** Re-check listed SKUs every **2 weeks**.

## File layout

| File | Category | Status |
|------|----------|--------|
| `baby.json` | Baby | Active starter set (15–20 SKUs) — **Baby Index pilot** |
| `appliances.json` | Appliances | Placeholder structure for future wedge |
| `electronics.json` | Electronics | Placeholder structure for future wedge |

## Entry schema

Each SKU is a JSON object:

```json
{
  "id": "baby-diapers-size-1",
  "category": "baby",
  "retailer": "target",
  "label": "Pampers Swaddlers Size 1",
  "example_url_pattern": "https://www.target.com/p/...",
  "notes": "Crowd-only — report via extension"
}
```

- **`id`** — Stable slug; do not rename once observations exist.
- **`example_url_pattern`** — Illustrative URL shape only; live product URLs may change.
- **`notes`** — Pilot context, segment, or reporting tips.

## Adding SKUs

1. Pick products that represent real shopping behavior in the wedge.
2. Use live product URLs when starting manual observations (patterns in JSON are illustrative).
3. Append to the category JSON array; keep IDs unique across all files.
4. Log the first observation date in [`../../docs/BABY_INDEX_PILOT.md`](../../docs/BABY_INDEX_PILOT.md) when manual checks begin.
