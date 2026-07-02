<p align="center">
  <img src="docs/brand/priceprism-logo.png" alt="Priceprism" width="200" />
</p>

# Priceprism

**See the price behind your price.**

Priceprism is a crowd-powered price-transparency tool. Consumers voluntarily
report the price they see; the system compares reports across the crowd to
surface likely **personalized / surveillance pricing**. The product is published
as **aggregate findings** (B2B, advocacy, research, media) — never as user-level
data.

This is the single, merged production app synthesized from two prototype tracks:
**Track B is the base** (compliant verifier + data-source architecture), with a
specific set of components **harvested from Track A**. See
[`docs/openprice-merge-blueprint.md`](docs/openprice-merge-blueprint.md) for the
file-level merge recipe and [`docs/NAMING.md`](docs/NAMING.md) for the naming
decision.

> **Compliance is binding.** Read [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md) and
> [`docs/openprice-compliance-guardrails.md`](docs/openprice-compliance-guardrails.md)
> before changing any data-flow code. No HTML price scraping; no silent submit;
> `credentials: 'omit'`; user-reported context only; crowd-only is the production
> data model.

---

## Layout

```
priceprism/
  backend/         # FastAPI + async SQLAlchemy — domain / infrastructure / presentation
    domain/          # stdlib-only: sanitizer (canonical), noise_floor (temporal signal)
    infrastructure/  # async DB, repository, rate limiter, BaselineService, verifier worker
    presentation/    # Pydantic schemas (Literal enums) + routes
    main.py          # app factory + B2B data-API docs
    tests/           # ASGITransport / DI-override suite (no live network)
  extension/       # Manifest V3 browser extension (detect → pre-fill → user-confirm)
  visualization/   # B2B price-transparency dashboard
  data/curated-skus/  # hand-picked SKU seed protocol (Baby Index pilot)
  docs/            # compliance, guardrails, merge blueprint, LAUNCH, pilot, brand
```

## Run it

Backend (defaults to `USE_MOCK_DATA=true`; the extension expects port **8080**):

```bash
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cd backend && uvicorn main:app --reload --port 8080
```

- API docs: <http://localhost:8080/docs>
- Health: <http://localhost:8080/health>

Extension (unpacked): open `chrome://extensions`, enable Developer mode, **Load
unpacked** → select `extension/`. Detection pre-fills a pending report; you click
**Report Current Page** in the popup to submit (`credentials: 'omit'`).

Dashboard: open `visualization/index.html` (reads `GET /api/v1/prices`). For local
file access, either open it directly or serve it: `python -m http.server` from
`visualization/`.

## Test

```bash
pip install -e ".[dev]"
pytest        # config in pyproject.toml: pythonpath=backend, testpaths=backend/tests
```

The suite uses `httpx.ASGITransport` + FastAPI dependency overrides against an
in-memory SQLite DB. The background verifier is stubbed in tests — **no test
hits a live network.**

## End-to-end flow

`content_script.js` detects a price (CSS selectors + `MutationObserver`, then
JSON-LD / meta-tag fallbacks) → `background.js` stores it **pending** → user
confirms in the popup → `POST /api/v1/report-price` with `credentials: 'omit'` →
URL canonicalized + scrubbed, row persisted → surfaces in `GET /api/v1/prices`
and the dashboard.

---

## Post-merge hardening backlog (tracked; not launch blockers)

1. **Per-product noise floor** — replace `noise_floor.py`'s flat 10% within-window
   threshold with a per-URL repricing-volatility band. *(Main analytic gap.)*
2. **Confound regression** — region × device × login controls on the crowd delta
   so aggregate premium claims survive a skeptic.
3. **Dashboard auth** for B2B exports.
4. **Extension options page** for the production API URL (spec in
   [`docs/LAUNCH.md`](docs/LAUNCH.md)); today the API URL is hardcoded to
   `localhost:8080`.
5. **Real baseline source** behind `BaselineService` — only after resale rights
   are confirmed (guardrails §4); keep `USE_MOCK_DATA=true` until then.
