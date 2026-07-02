import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles

from infrastructure.database import create_tables
from presentation.routes.report_price import router as price_router

# Repo root (main.py lives in backend/); resolve web assets regardless of CWD.
_ROOT = Path(__file__).resolve().parent.parent
_VISUALIZATION = _ROOT / "visualization"
_BRAND = _ROOT / "docs" / "brand"

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    await create_tables()
    yield


_DESCRIPTION = """
## Priceprism Data API

Crowdsourced price transparency data for researchers, regulators, and journalists.

### What this data is
Price observations submitted voluntarily by real users via the Priceprism browser extension.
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
- No user identity, IP address, or session data is collected or stored at any layer.
- URLs are sanitized on ingestion — all tracking parameters (`utm_*`, `fbclid`, `session_id`, etc.) are stripped before storage.
- Context fields (`region`, `is_logged_in`, `is_prime_member`) are optional and user-reported — never inferred from DOM or request metadata.

### Interpreting the data
Reports are most meaningful when `report_count` is ≥ 5 for a given URL.
Below that threshold, spread figures should be treated as indicative, not conclusive.
"""

app = FastAPI(
    title="Priceprism API",
    description=_DESCRIPTION,
    version="0.1.0",
    contact={"name": "Priceprism", "email": "hello@priceprism.io"},
    license_info={"name": "Data use subject to Priceprism Terms of Service"},
    lifespan=lifespan,
    docs_url=None,  # replaced by a brand-themed Swagger page below
)

_SWAGGER_HTML = """<!DOCTYPE html>
<html><head>
  <meta charset="utf-8"/>
  <title>Priceprism API — Docs</title>
  <link rel="icon" href="/assets/priceprism-logo.png"/>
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
    <a class="brand" href="/"><img src="/assets/priceprism-logo.png" width="24" height="24"/> Priceprism</a>
    <a href="/">Home</a>
    <a href="/dashboard/">Dashboard</a>
    <a href="/privacy">Privacy</a>
  </nav>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>window.ui = SwaggerUIBundle({ url: "/openapi.json", dom_id: "#swagger-ui" });</script>
</body></html>"""

# Allow requests from browser extensions (chrome-extension://*) and localhost
# dev tooling. Lock this down to specific origins in production.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type"],
)

app.include_router(price_router)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/", include_in_schema=False)
async def landing() -> FileResponse:
    """Marketing landing — links to the dashboard and the API docs."""
    return FileResponse(_VISUALIZATION / "landing.html")


@app.get("/privacy", include_in_schema=False)
async def privacy() -> FileResponse:
    """Privacy policy — required for the Chrome Web Store listing."""
    return FileResponse(_VISUALIZATION / "privacy.html")


@app.get("/docs", include_in_schema=False)
async def custom_docs() -> HTMLResponse:
    """Brand-themed Swagger UI (indigo topbar + Priceprism favicon)."""
    return HTMLResponse(_SWAGGER_HTML)


# Serve the B2B dashboard and brand assets from the same origin as the API.
app.mount("/assets", StaticFiles(directory=_BRAND), name="assets")
app.mount("/dashboard", StaticFiles(directory=_VISUALIZATION, html=True), name="dashboard")
