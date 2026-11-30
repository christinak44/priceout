"""
Pure domain logic — stdlib only. No external library imports permitted.

Canonicalizing URL sanitizer (harvested from Track A). Produces a strong,
stable crowd-matching key so peer reports on the same product collapse to one
row regardless of host casing, trailing slashes, fragments, or tracking noise:

  - lowercases scheme + host
  - normalizes the path (root stays "/", trailing slash otherwise dropped)
  - drops the fragment
  - strips tracking/auth query params (union of both source repos' key sets)
  - preserves business params (asin, sku, product_id, variant, color, ...)

Runs at the ingestion boundary before any data enters core domain logic.
"""

from __future__ import annotations

from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

# utm_* plus Amazon's pd_rd_*/pf_rd_* recommendation/placement trackers, plus
# Walmart's ath* "Athena" analytics/badge params (athbdg, athcpid, athpgid, ...).
_STRIP_PARAM_PREFIXES = ("utm_", "pd_rd_", "pf_rd_", "ath")

# Tracking/auth key sets (Track A + B, plus common ad-click and email trackers).
_STRIP_PARAM_EXACT = frozenset(
    {
        # auth / session
        "session_id",
        "session",
        "sid",
        "token",
        "auth_token",
        "auth",
        "access_token",
        "api_key",
        # referrer / navigation
        "ref",
        "referrer",
        "lnk",  # Target navigation hint (e.g. lnk=sametab)
        "from",  # Walmart nav source (e.g. from=/search)
        "classtype",  # Walmart variant-arrival flag (classType=VARIANT)
        # ad-click IDs
        "fbclid",
        "gclid",
        "gclsrc",
        "dclid",
        "gbraid",
        "wbraid",
        "msclkid",
        "yclid",
        "twclid",
        "ttclid",
        "igshid",
        # email / analytics
        "mc_cid",
        "mc_eid",
        "mkt_tok",
        "_hsenc",
        "_hsmi",
        "_ga",
        "_gid",  # Google Analytics cookie leaked into URLs
    }
)


def _should_strip_param(name: str) -> bool:
    lowered = name.lower()
    if lowered in _STRIP_PARAM_EXACT:
        return True
    return any(lowered.startswith(prefix) for prefix in _STRIP_PARAM_PREFIXES)


def sanitize_url(raw_url: str) -> str:
    """Return a canonical product/route URL with tracking and auth params removed.

    Raises ValueError for empty input or URLs missing a scheme.
    """
    if not raw_url or not raw_url.strip():
        raise ValueError("URL must not be empty")

    parsed = urlsplit(raw_url.strip())
    if not parsed.scheme:
        raise ValueError("URL must include a scheme (e.g. https://)")

    scheme = parsed.scheme.lower()
    netloc = parsed.netloc.lower()
    path = parsed.path or "/"
    if path != "/" and path.endswith("/"):
        path = path.rstrip("/")
    # Drop retailer tracking segments embedded in the path (e.g. Amazon's
    # /dp/<ASIN>/ref=sr_1_1) so the same product collapses to one crowd key.
    if "/ref=" in path:
        path = "/".join(seg for seg in path.split("/") if not seg.startswith("ref=")) or "/"

    # Canonicalize Amazon product URLs to /dp/<ASIN>. The 10-char ASIN is the
    # stable product identity; the title-slug prefix (/Pampers-.../dp/<ASIN>),
    # the /gp/product/<ASIN> and /clp/<ASIN> (ad landing) forms, and Amazon's
    # navigation params (lv, channelId, plpRedirect, th, ...) all vary by how the
    # shopper arrived and would otherwise fragment one product across crowd rows.
    amazon_asin = None
    if "amazon." in netloc:
        segments = [seg for seg in path.split("/") if seg]
        for i, seg in enumerate(segments):
            candidate = None
            if seg in ("dp", "clp") and i + 1 < len(segments):
                candidate = segments[i + 1]
            elif seg == "gp" and i + 2 < len(segments) and segments[i + 1] == "product":
                candidate = segments[i + 2]
            if candidate is None:
                continue
            if len(candidate) == 10 and candidate.isalnum():
                amazon_asin = candidate
                path = f"/dp/{amazon_asin}"
            break

    if amazon_asin:
        # The ASIN alone identifies the product — drop all query noise.
        query = ""
    else:
        kept_params = [
            (key, value)
            for key, value in parse_qsl(parsed.query, keep_blank_values=True)
            if not _should_strip_param(key)
        ]
        query = urlencode(kept_params, doseq=True)

    # Fragment intentionally dropped ("") — canonicalization.
    return urlunsplit((scheme, netloc, path, query, ""))
