"""
Sanitizer tests — merged from Track A (canonicalization) and Track B (strip
keys). The merged sanitizer CANONICALIZES: lowercases scheme+host, normalizes
the path, and DROPS the fragment, while stripping the union of both repos'
tracking/auth params.
"""

import pytest

from domain.services.sanitizer import sanitize_url


class TestSanitizeUrl:
    # --- Tracking / auth param stripping (from both repos) ---------------

    def test_strips_utm_params(self):
        raw = "https://shop.example.com/products/headphones?utm_source=google&utm_medium=cpc&utm_campaign=summer"
        assert sanitize_url(raw) == "https://shop.example.com/products/headphones"

    def test_strips_tracking_preserves_product_id(self):
        raw = "https://shop.example.com/item?product_id=abc123&utm_source=email&utm_medium=newsletter"
        result = sanitize_url(raw)
        assert "product_id=abc123" in result
        assert "utm_source" not in result
        assert "utm_medium" not in result

    def test_strips_session_and_auth(self):
        raw = "https://store.example.com/product/42?session_id=xyz789&auth_token=secret&sku=HDPH-2024"
        result = sanitize_url(raw)
        assert "session_id" not in result
        assert "auth_token" not in result
        assert "sku=HDPH-2024" in result

    def test_strips_session_token_auth_sid_aliases(self):
        raw = (
            "https://shop.example.com/route/nyc-bos"
            "?session_id=abc123&token=secret&auth=Bearer%20xyz&sid=sess-9"
        )
        assert sanitize_url(raw) == "https://shop.example.com/route/nyc-bos"

    def test_strips_click_identifiers(self):
        raw = "https://example.com/p/123?fbclid=IwAR123&gclid=abc456&asin=B0ABC"
        result = sanitize_url(raw)
        assert "fbclid" not in result
        assert "gclid" not in result
        assert "asin=B0ABC" in result

    def test_strips_common_tracking_aliases(self):
        raw = "https://shop.example.com/item/7?fbclid=abc&gclid=def&mc_eid=ghi&_ga=tracker"
        assert sanitize_url(raw) == "https://shop.example.com/item/7"

    def test_strips_ga_and_gid_analytics(self):
        # _gid is contributed by B's key set into A's canonicalizer (union).
        raw = "https://shop.example.com/item/7?_ga=2.123.456&_gid=GA1.2.789&q=keyboard"
        result = sanitize_url(raw)
        assert "_ga" not in result
        assert "_gid" not in result
        assert "q=keyboard" in result

    def test_strips_target_lnk_param(self):
        # lnk (Target nav hint) is B's key merged into A's list; preselect kept.
        raw = "https://www.target.com/p/product/-/A-12345?preselect=99&lnk=sametab"
        result = sanitize_url(raw)
        assert "lnk" not in result
        assert "preselect=99" in result

    def test_strips_generic_tokens(self):
        raw = "https://example.com/checkout?token=abc&access_token=xyz&sid=s123&item=42"
        result = sanitize_url(raw)
        assert "token=abc" not in result
        assert "access_token" not in result
        assert "sid=s123" not in result
        assert "item=42" in result

    def test_strips_extended_ad_and_email_trackers(self):
        raw = (
            "https://www.amazon.com/dp/B0ABC"
            "?msclkid=a&mkt_tok=b&igshid=c&_hsenc=d&pd_rd_w=e&pf_rd_p=f&asin=B0ABC"
        )
        result = sanitize_url(raw)
        for junk in ("msclkid", "mkt_tok", "igshid", "_hsenc", "pd_rd_w", "pf_rd_p"):
            assert junk not in result
        assert "asin=B0ABC" in result

    def test_strips_amazon_path_ref_segment(self):
        # Amazon embeds a tracking segment in the path; dropping it collapses the
        # same product to one crowd key.
        raw = "https://www.amazon.com/dp/B08VLCSTPC/ref=sr_1_1"
        assert sanitize_url(raw) == "https://www.amazon.com/dp/B08VLCSTPC"

    def test_canonicalizes_amazon_slug_path_to_dp_asin(self):
        # Title-slug prefix + nav params collapse to the bare /dp/<ASIN> key, so
        # everyone reporting the same product lands in one crowd row regardless
        # of how they navigated there.
        raw = (
            "https://www.amazon.com/Pampers-Baby-Diapers-Swaddlers-Disposable/dp/B08VLCSTPC"
            "?lv=shuf&channelId=500&plpRedirect=mhFallback&th=1"
        )
        assert sanitize_url(raw) == "https://www.amazon.com/dp/B08VLCSTPC"

    def test_canonicalizes_amazon_gp_product_form(self):
        raw = "https://www.amazon.com/gp/product/B007NG5UF4?psc=1"
        assert sanitize_url(raw) == "https://www.amazon.com/dp/B007NG5UF4"

    def test_canonicalizes_amazon_clp_landing_path(self):
        # /clp/ (sponsored "customer landing page") still carries the ASIN —
        # collapse it to the same /dp/<ASIN> key so an ad-arrival shopper lands
        # in the same crowd row (the exact fragmentation a pilot reporter caused).
        raw = "https://www.amazon.com/clp/B08VLCSTPC?lv=shuf&channelId=500"
        assert sanitize_url(raw) == "https://www.amazon.com/dp/B08VLCSTPC"

    def test_amazon_clp_non_asin_untouched(self):
        # /clp/<non-ASIN> (brand/category landing) isn't a product — the 10-char
        # guard means it's left as-is, only tracking params stripped.
        raw = "https://www.amazon.com/clp/12345/some-brand?utm_source=x"
        result = sanitize_url(raw)
        assert "/clp/12345/some-brand" in result
        assert "utm_source" not in result

    def test_bare_amazon_dp_unchanged(self):
        assert sanitize_url("https://www.amazon.com/dp/B089HG2QTT") == (
            "https://www.amazon.com/dp/B089HG2QTT"
        )

    def test_strips_walmart_nav_and_athena_params(self):
        # Arriving via search/variant tacks on from=/search, classType, and the
        # ath* Athena tracker family; all must drop so the product collapses to
        # one crowd key regardless of how the shopper reached the page.
        raw = (
            "https://www.walmart.com/ip/HUGGIES-Natural-Care/38236207"
            "?classType=VARIANT&athbdg=L1103&athcpid=abc123&from=/search"
        )
        assert sanitize_url(raw) == (
            "https://www.walmart.com/ip/HUGGIES-Natural-Care/38236207"
        )

    # --- Preservation of legitimate params ------------------------------

    def test_preserves_legitimate_query_params(self):
        url = "https://shop.example.com/products/widget?color=red&size=large"
        assert sanitize_url(url) == "https://shop.example.com/products/widget?color=red&size=large"

    def test_strips_mixed_tracking_and_preserves_legitimate(self):
        raw = "https://shop.example.com/products/widget?color=blue&utm_source=google&variant=xl&ref=partner"
        assert sanitize_url(raw) == "https://shop.example.com/products/widget?color=blue&variant=xl"

    # --- Canonicalization (harvested from A) ----------------------------

    def test_drops_fragment(self):
        # Canonicalization drops the fragment (was PRESERVED in B — intentionally changed).
        raw = "https://example.com/product/99?utm_source=fb#reviews"
        result = sanitize_url(raw)
        assert "#reviews" not in result
        assert result == "https://example.com/product/99"

    def test_normalizes_scheme_and_host_to_lowercase(self):
        raw = "HTTPS://Shop.Example.COM/Products/Widget"
        # Host lowercased; path case preserved.
        assert sanitize_url(raw) == "https://shop.example.com/Products/Widget"

    def test_removes_trailing_slash_except_root(self):
        assert sanitize_url("https://shop.example.com/?utm_source=x") == "https://shop.example.com/"

    def test_trailing_slash_stripped_on_non_root_path(self):
        assert sanitize_url("https://shop.example.com/products/widget/") == (
            "https://shop.example.com/products/widget"
        )

    def test_empty_path_with_tracking_returns_root(self):
        assert sanitize_url("https://shop.example.com?utm_campaign=test") == (
            "https://shop.example.com/"
        )

    # --- Error handling -------------------------------------------------

    def test_empty_string_raises(self):
        with pytest.raises(ValueError, match="empty"):
            sanitize_url("")

    def test_malformed_url_raises(self):
        with pytest.raises(ValueError, match="scheme"):
            sanitize_url("example.com/product/1?utm_source=x")
