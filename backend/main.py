import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from infrastructure.database import create_tables
from presentation.routes.report_price import router as price_router

# Repo root (main.py lives in backend/); resolve brand assets regardless of CWD.
# The user-facing site (landing/dashboard/privacy) is the Next.js app on
# priceout.app; this backend only serves the API, /docs, and brand assets.
_ROOT = Path(__file__).resolve().parent.parent
_BRAND = _ROOT / "docs" / "brand"

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    await create_tables()
    yield


_DESCRIPTION = """
## PriceOut Data API

Crowdsourced price transparency data for researchers, regulators, and journalists.

### What this data is
Price observations submitted voluntarily by real users via the PriceOut browser extension.
Each report captures the price a specific user saw for a specific product URL at a specific moment in time.
No inferred data. No scraped data. No affiliate relationships.

### Key signals

**`spread_pct`** — Price spread across all reporters for a URL:
```
spread_pct = (max_reported - min_reported) / min_reported × 100
```
A spread of 0% means every reporter saw the same price.
A spread above 15–20% is a candidate surveillance pricing signal — different users are seeing materially different prices for the same product.

**`is_temporal_anomaly`** — `true` when two or more reporters saw prices that differ by more than 10%
within the same 30-minute window. Temporal clustering controls for legitimate algorithmic repricing:
a retailer changing prices over hours is normal; showing different prices to different users simultaneously is not.

**`delta_from_crowd_pct`** — How far an individual report deviates from the crowd average at time of submission.
A report at +20% means that user paid 20% more than the average of all prior reporters.

### Privacy
- No user identity or session data is stored. Your IP is read only transiently to rate-limit abuse — never stored, logged by the app, or linked to a report.
- URLs are sanitized on ingestion — all tracking parameters (`utm_*`, `fbclid`, `session_id`, etc.) are stripped before storage.
- Context fields (`region`, `is_logged_in`, `is_prime_member`) are optional and user-reported — never inferred from DOM or request metadata.

### Interpreting the data
Reports are most meaningful when `report_count` is ≥ 5 for a given URL.
Below that threshold, spread figures should be treated as indicative, not conclusive.
"""

app = FastAPI(
    title="PriceOut API",
    description=_DESCRIPTION,
    version="0.1.0",
    contact={"name": "PriceOut", "email": "hello@priceout.app"},
    license_info={"name": "Data use subject to PriceOut Terms of Service"},
    lifespan=lifespan,
    docs_url=None,  # replaced by a brand-themed Swagger page below
)

_SWAGGER_HTML = """<!DOCTYPE html>
<html><head>
  <meta charset="utf-8"/>
  <title>PriceOut API — Docs</title>
  <link rel="icon" href="/assets/priceout-logo.png"/>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css"/>
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .pp-nav { display: flex; align-items: center; gap: 22px; padding: 14px 24px; background: #3435b8; }
    .pp-nav a { color: #dfe0ff; text-decoration: none; font-size: 14px; }
    .pp-nav a.brand { color: #fff; font-weight: 700; display: flex; align-items: center; gap: 9px; font-size: 16px; }
    .pp-nav a:hover { color: #fff; }
    .swagger-ui .topbar { display: none; }
    .swagger-ui .info .title { color: #1a1a2e; }
    .swagger-ui .btn.execute { background: #3435b8; border-color: #3435b8; }
    .swagger-ui .opblock.opblock-post .opblock-summary-method { background: #3435b8; }
  </style>
</head><body>
  <nav class="pp-nav">
    <a class="brand" href="https://priceout.app"><img src="/assets/priceout-logo.png" width="24" height="24"/> PriceOut</a>
    <a href="https://priceout.app">Home</a>
    <a href="https://priceout.app/dashboard">Dashboard</a>
    <a href="https://priceout.app/privacy">Privacy</a>
  </nav>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>window.ui = SwaggerUIBundle({ url: "/openapi.json", dom_id: "#swagger-ui" });</script>
</body></html>"""

# Writes come only from the PriceOut extension (chrome-extension://) and the
# site; localhost is for dev. Arbitrary websites are blocked so a page a visitor
# opens can't drive the write API from their browser. CORS is browser-enforced
# only — server-side abuse (curl) is handled by the host allowlist + per-IP rate
# limiting in the route.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=(
        r"^(chrome-extension://[a-p]{32}"
        r"|https://(www\.)?priceout\.app"
        r"|http://localhost(:\d+)?)$"
    ),
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type"],
)

app.include_router(price_router)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/", include_in_schema=False)
async def root() -> RedirectResponse:
    """The site lives on the Next.js app; send browsers there."""
    return RedirectResponse("https://priceout.app")


@app.get("/docs", include_in_schema=False)
async def custom_docs() -> HTMLResponse:
    """Brand-themed Swagger UI (indigo topbar + PriceOut favicon)."""
    return HTMLResponse(_SWAGGER_HTML)


# Brand assets (used by the /docs Swagger page's favicon + logo).
app.mount("/assets", StaticFiles(directory=_BRAND), name="assets")
