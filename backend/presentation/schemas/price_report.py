from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

# Canonical, constrained context vocabularies (harvested from Track A's Literal
# enums, harmonized to one kebab-lowercase set shared by the schema AND the
# extension popup's region <select>). Constrained values are guaranteed
# non-identifying (§3 guardrails) — no free-form region strings.
DeviceType = Literal["desktop", "mobile", "tablet", "unknown"]
Region = Literal[
    "us-northeast",
    "us-midwest",
    "us-south",
    "us-west",
    "us-other",
    "non-us",
]


class PriceReportRequest(BaseModel):
    url: str = Field(..., max_length=2048, description="Raw product URL — will be sanitized in route")
    reported_price: float = Field(..., gt=0, le=100_000, description="Current/sale price seen by the user")
    original_price: float | None = Field(None, gt=0, le=100_000, description="Pre-sale/was price if visible — key for fake discount detection")
    currency: str = Field(..., min_length=3, max_length=3, description="ISO 4217 currency code")
    product_name: str = Field(..., min_length=1, max_length=300)
    # Optional coarse context — user-reported in the popup, never inferred from
    # DOM/session/account (§3 guardrails). device_type may be a coarse UA bucket.
    region: Region | None = Field(None, description="Broad US Census region or non-us, user-reported")
    is_prime_member: bool | None = Field(None, description="User-reported Prime/loyalty membership status")
    is_logged_in: bool | None = Field(None, description="User-reported: were they logged in to the retailer")
    device_type: DeviceType | None = Field(None, description="Coarse device bucket auto-collected from User-Agent")
    # Per-unit price + its unit (e.g. 6.65, "100 count"), captured from the page.
    # Lets pack-size variants be normalized to a common unit so they stop reading
    # as a false price spread. Non-identifying (product attribute, not user data).
    unit_price: float | None = Field(None, gt=0, le=100_000, description="Normalized per-unit price shown on the page, e.g. $/100 count")
    unit: str | None = Field(None, max_length=32, description="Unit the unit_price is measured in, e.g. '100 count', 'fl oz'")

    @field_validator("unit")
    @classmethod
    def _normalize_unit(cls, value: str | None) -> str | None:
        """Lowercase + collapse whitespace so '100 Count' and '100 count' group
        as the same unit downstream. Empty-after-strip becomes None."""
        if value is None:
            return None
        normalized = " ".join(value.split()).lower()
        return normalized or None


class PriceReportResponse(BaseModel):
    clean_url: str
    accepted: bool
    message: str
    crowd_avg: float | None = Field(None, description="Crowd average before this report was added")
    delta_from_crowd_pct: float | None = Field(None, description="How far this report is from the crowd avg (%)")
    within_window_spread_pct: float | None = Field(None, description="Max price spread across reporters within a 30-min window — temporal anomaly signal")
    is_temporal_anomaly: bool = Field(False, description="True when within-window spread exceeds 10% — suggests personalized pricing rather than legitimate repricing")


class PriceDistributionRow(BaseModel):
    """One distinct (price, unit) seen for a URL + how many reporters saw it —
    the RAW, untrimmed distribution. Surfaces single-reporter differences that the
    outlier-trimmed summary hides. No PII (no user/region/timestamp)."""

    reported_price: float
    unit_price: float | None = None
    unit: str | None = None
    count: int


class PriceSummaryResponse(BaseModel):
    clean_url: str
    product_name: str
    report_count: int
    avg_price: float
    min_price: float
    max_price: float
    spread_pct: float = Field(description="Outlier-TRIMMED price spread — the poisoning-resistant public signal")
    currency: str
    last_reported_at: datetime
    # Raw/untrimmed view so a single divergent reporter (possible personalization)
    # isn't silently dropped by the trim. raw_spread_pct > spread_pct ⇒ someone saw
    # a different price; has_price_outlier flags it for investigation.
    raw_spread_pct: float = Field(0.0, description="Spread across ALL reports before trimming")
    has_price_outlier: bool = Field(False, description="A reporter saw a price outside the trimmed range — investigate (personalization or noise)")
