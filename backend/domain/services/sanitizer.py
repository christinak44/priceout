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

_STRIP_PARAM_PREFIXES = ("utm_",)

# Union of Track A's and Track B's tracking/auth key sets.
# B contributed `_gid` (GA cookie leak) and `lnk` (Target nav hint).
_STRIP_PARAM_EXACT = frozenset(
    {
        "session_id",
        "session",
        "sid",
        "token",
        "auth_token",
        "auth",
        "access_token",
        "api_key",
        "ref",
        "referrer",
        "fbclid",
        "gclid",
        "mc_eid",
        "_ga",
        "_gid",  # from B — Google Analytics cookie leaked into URLs
        "lnk",   # from B — Target navigation hint (e.g. lnk=sametab)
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

    kept_params = [
        (key, value)
        for key, value in parse_qsl(parsed.query, keep_blank_values=True)
        if not _should_strip_param(key)
    ]
    query = urlencode(kept_params, doseq=True)

    # Fragment intentionally dropped ("") — canonicalization.
    return urlunsplit((scheme, netloc, path, query, ""))
