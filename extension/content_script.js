/**
 * content_script.js — PriceOut Reporter
 *
 * Handles both hard page loads and SPA client-side navigations (Target,
 * Walmart, etc. use React Router — no real page reload on product nav).
 *
 * Strategy: track the last reported URL instead of a boolean flag.
 * When the URL changes, re-run detection for the new product.
 *
 * Extraction layering (base = B's engine, hardened with A's structured data):
 *   1. Retailer-tuned + generic CSS selectors (with carousel exclusion)
 *   2. MutationObserver — waits for React/SPA to render the price (8s cap)
 *   3. JSON-LD structured data (schema.org Product/offers)   ← harvested from A
 *   4. og/product meta tags                                  ← harvested from A
 *
 * Layers 3–4 make extraction survive CSS selector rot: retailers change class
 * names often, but JSON-LD and og:price meta tags are far more stable.
 */

const PRICE_SELECTORS = [
  // Amazon — APEX offer display (current, 2024+)
  ".priceToPay .a-offscreen",
  "#apex_offerDisplay_desktop .a-offscreen",
  "#corePrice_feature_div .a-offscreen",

  // Amazon — legacy buy box selectors (still live on some product types)
  ".a-price[data-a-size='xl'] .a-offscreen",
  ".a-price[data-a-size='l'] .a-offscreen",
  "#corePriceDisplay_desktop_feature_div .a-offscreen",
  "#priceblock_ourprice",
  "#priceblock_dealprice",

  // Amazon — additional layout variants (a page that matched none of the above is
  // what left a real participant stuck on "no price"). Added for robustness.
  ".apexPriceToPay .a-offscreen",
  "#corePriceDisplay_desktop_feature_div .a-price .a-offscreen",
  "#tp_price_block_total_price_ww .a-offscreen",
  "#sns-base-price",
  // Broad last-resort inside the main product column (carousels excluded at match
  // time), for buy-box layouts the specific selectors miss.
  "#centerCol .a-price .a-offscreen",
  // NOTE: .a-price-whole intentionally omitted — captures dollars only, not cents

  // Target
  "[data-test='product-price']",

  // Walmart
  "[data-testid='price-value']",
  "[itemprop='price']",

  // Generic SPA / React
  "[data-testid*='price']",
  "[data-test*='price']",
  "[data-price]",

  // Shopify / WooCommerce
  ".price_color",
  ".price",
];

const ORIGINAL_PRICE_SELECTORS = [
  // Target — outer wrapper and the inner strikethrough span
  "[data-test='product-regular-price'] .h-text-line-through",
  "[data-test='product-regular-price']",
  "[data-test='product-was-price']",
  "[data-test='regular-price']",

  // Walmart
  "[data-testid='was-price']",
  "[data-testid='list-price']",

  // Amazon — list/basis/was price
  ".basisPrice .a-offscreen",
  "#listPrice",
  ".a-price[data-a-color='secondary'] .a-offscreen",
  ".a-price.a-text-strike .a-offscreen",
  ".a-text-strike",

  // Generic semantic HTML
  "s",
  "del",
  ".h-text-line-through",
  "s[class*='price' i]",
  "del[class*='price' i]",
  ".strike-through",
  ".original-price",
  ".was-price",
];

// og/product meta tags — page-level fallbacks (harvested from A).
const META_PRICE_PROPERTIES = ["product:price:amount", "og:price:amount"];
const META_REFERENCE_PROPERTIES = [
  "product:price:standard_amount",
  "product:original_price:amount",
];

// URL patterns that identify non-product pages (brand, category, search, promo lists).
// Matching any of these causes detection to bail early — no price to report on these pages.
const NON_PRODUCT_PATTERNS = [
  /target\.com\/b\//,          // Target brand pages  e.g. /b/graco/
  /target\.com\/c\//,          // Target category     e.g. /c/baby-bottles/
  /target\.com\/pl\//,         // Target promo lists  e.g. /pl/8675.../
  /target\.com\/s(\?|\/|$)/,   // Target search
  /amazon\.com\/s(\?|\/|$)/,   // Amazon search
  /amazon\.com\/b(\?|\/|$)/,   // Amazon category
  /walmart\.com\/browse\//,    // Walmart browse
  /walmart\.com\/search(\?|\/|$)/, // Walmart search
];

function isNonProductPage(url = window.location.href) {
  return NON_PRODUCT_PATTERNS.some((pattern) => pattern.test(url));
}

const CAROUSEL_ANCESTORS = [
  '[aria-roledescription="carousel"]',
  '[data-test*="carousel"]',
  '[data-test*="Carousel"]',
  '[data-testid*="carousel"]',
  '[class*="Carousel"]',
  '[class*="carousel"]',
  '[class*="Recommendation"]',
  '[class*="recommendation"]',
  '[class*="related"]',
  '[class*="Similar"]',
];

function isInCarousel(el) {
  return CAROUSEL_ANCESTORS.some((sel) => el.closest(sel) !== null);
}

function extractPrice(el) {
  const raw =
    el.getAttribute("content") ||
    el.getAttribute("data-price") ||
    el.textContent ||
    "";
  const numeric = parseFloat(raw.replace(/[^0-9.]/g, ""));
  return !isNaN(numeric) && numeric > 0 ? numeric : null;
}

// ---------------------------------------------------------------------------
// Structured-data fallbacks (harvested from Track A) — used only when the CSS
// selector + MutationObserver layers find nothing. Read-only, public DOM only.
// ---------------------------------------------------------------------------

function parsePriceText(text) {
  if (text == null) return null;
  const normalized = String(text).replace(/,/g, "").trim();
  const match = normalized.match(/(\d+\.?\d*)/);
  if (!match) return null;
  const value = parseFloat(match[1]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function collectSchemaNodes(node, results = []) {
  if (!node) return results;
  if (Array.isArray(node)) {
    for (const item of node) collectSchemaNodes(item, results);
    return results;
  }
  if (typeof node !== "object") return results;
  if (node["@graph"]) collectSchemaNodes(node["@graph"], results);
  results.push(node);
  for (const value of Object.values(node)) {
    if (value && typeof value === "object") collectSchemaNodes(value, results);
  }
  return results;
}

function isProductType(typeValue) {
  if (!typeValue) return false;
  const types = Array.isArray(typeValue) ? typeValue : [typeValue];
  return types.some((type) => String(type).includes("Product"));
}

function readOfferPrice(offers) {
  if (!offers) return null;
  const offerList = Array.isArray(offers) ? offers : [offers];
  for (const offer of offerList) {
    if (!offer || typeof offer !== "object") continue;
    for (const key of ["price", "lowPrice", "highPrice"]) {
      const value = parsePriceText(offer[key]);
      if (value != null) return value;
    }
  }
  return null;
}

function extractFromJsonLd() {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    let parsed;
    try {
      parsed = JSON.parse(script.textContent);
    } catch {
      continue;
    }
    for (const node of collectSchemaNodes(parsed)) {
      if (!isProductType(node["@type"])) continue;
      const price = readOfferPrice(node.offers);
      if (price != null) return price;
    }
  }
  return null;
}

function extractReferenceFromJsonLd() {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    let parsed;
    try {
      parsed = JSON.parse(script.textContent);
    } catch {
      continue;
    }
    for (const node of collectSchemaNodes(parsed)) {
      if (!isProductType(node["@type"])) continue;
      const offers = node.offers;
      const offerList = Array.isArray(offers) ? offers : offers ? [offers] : [];
      for (const offer of offerList) {
        if (!offer || typeof offer !== "object") continue;
        const listPrice = parsePriceText(offer.highPrice ?? offer.priceSpecification);
        if (listPrice != null) return listPrice;
      }
    }
  }
  return null;
}

function readMetaPrice(properties) {
  for (const property of properties) {
    const element =
      document.querySelector(`meta[property="${property}"]`) ??
      document.querySelector(`meta[name="${property}"]`);
    if (!element) continue;
    const value = parsePriceText(element.getAttribute("content"));
    if (value != null) return value;
  }
  const itempropMeta = document.querySelector('meta[itemprop="price"]');
  if (itempropMeta) {
    const value = parsePriceText(itempropMeta.getAttribute("content"));
    if (value != null) return value;
  }
  return null;
}

// ---------------------------------------------------------------------------

// Returns the chosen price element + its value, so the unit price can be scanned
// from the same spot we're reporting (not a sibling offer or a carousel).
function findPriceElement() {
  for (const selector of PRICE_SELECTORS) {
    for (const el of document.querySelectorAll(selector)) {
      if (isInCarousel(el)) continue;
      const price = extractPrice(el);
      if (price !== null) return { el, price };
    }
  }
  return null;
}

function detectPrice() {
  const found = findPriceElement();
  if (found) return found.price;
  // Fallbacks when no DOM price element matched: structured data, then meta tags.
  return extractFromJsonLd() ?? readMetaPrice(META_PRICE_PROPERTIES);
}

// Unit price — Amazon/Walmart/Target all print it next to the price
// ("$6.65 /100 count", "$71.99/count", "($0.05/fl oz)"). Captured so pack-size
// variants normalize to a common unit instead of reading as a false spread.
// Matching a known unit vocabulary (not "any word") stops the capture cleanly —
// otherwise trailing page text ("...count You save $18") bleeds into the unit.
const UNIT_PRICE_RE =
  /\$\s?(\d+(?:\.\d+)?)\s*\/\s*(\d+\s*)?(fl\s?oz|fluid\soz|fluid\sounce|ounce|grams|gram|pound|liter|litre|quart|sheet|count|each|oz|ct|lb|ea|ml|qt|g|l)\b/i;

function parseUnitPrice(text) {
  const match = (text || "").match(UNIT_PRICE_RE);
  if (!match) return null;
  const amount = parseFloat(match[1]);
  if (!(amount > 0)) return null;
  const qty = match[2] ? match[2].trim() + " " : "";
  const unit = (qty + match[3]).replace(/\s+/g, " ").trim().toLowerCase();
  return unit ? { unitPrice: amount, unit } : null;
}

// Scan the price element's local neighborhood (bounded climb), testing each small
// element on its own. Per-element (not concatenated ancestor text) so glued
// sibling text ("...count" + "You save" → "countYou") can't break the match, and
// a carousel/other-seller unit price can't leak in.
function detectUnitPrice(priceEl) {
  let container = priceEl;
  for (let depth = 0; depth < 4 && container; depth++) {
    for (const el of [container, ...container.querySelectorAll("*")]) {
      const text = el.textContent || "";
      if (text.length <= 60) {
        const hit = parseUnitPrice(text);
        if (hit) return hit;
      }
    }
    container = container.parentElement;
  }
  return null;
}

function detectUnitInfo() {
  const found = findPriceElement();
  return found ? detectUnitPrice(found.el) : null;
}

// Out-of-stock guard. A price PERSISTS on dead listings (a "currently
// unavailable" item still shows a number, and the extension can even scrape a
// phantom from a sponsored tile), so price-presence can't tell buyable from dead.
// Instead: an OOS phrase with NO positive shipping signal = suppress the report.
// Fail-open — any ambiguity reports, so a brittle phrase list never drops a good
// report, only (sometimes) lets a phantom through. Phrases need live-page tuning.
const OOS_PHRASES = [
  "currently unavailable",
  "temporarily out of stock",
  "out of stock",
  "sold out",
  "no longer available",
];
const SHIPPING_OK_PHRASES = [
  "arrives",
  "get it by",
  "available near you",
  "delivery by",
  "ships by",
  "ships within",
];

// Primary OOS signal: an "Add to cart" control that's present but disabled. Far
// more reliable than text — sidesteps DOM scoping and the "Out of Stock" variant
// LABEL that appears on in-stock pages (so it won't false-block a buyable item).
// The buy-box Add to cart sits near the price; a product page can carry many more
// (20+ "alternative" cards each with their own enabled button). Search UPWARD from
// the price and return the closest one, so we read the real buy box's state — not
// an alternative's — regardless of DOM order or how many buttons exist.
function findAddToCart(priceEl) {
  let node = priceEl;
  for (let depth = 0; depth < 6 && node; depth++) {
    for (const el of node.querySelectorAll('button, [role="button"], input[type="submit"]')) {
      const label = (el.textContent || el.value || "").trim().toLowerCase();
      if (label.includes("add to cart")) return el;
    }
    node = node.parentElement;
  }
  return null;
}

function isDisabledControl(el) {
  return (
    el.disabled === true ||
    el.getAttribute("disabled") !== null ||
    el.getAttribute("aria-disabled") === "true" ||
    // Target (and other CSS-module sites) style the disabled state with a class
    // (e.g. "...Cart Disabled" or "styles_disabled__x") rather than an attribute.
    /disabled/i.test(el.className || "")
  );
}

// Text of the buy-box neighborhood — fallback only, for pages with no add-to-cart
// button at all (e.g. "see buying options" / "notify me"). Largest ancestor under
// a cap, not the whole page, so reviews don't false-trigger.
function buyBoxText(priceEl) {
  let node = priceEl;
  let best = "";
  for (let depth = 0; depth < 6 && node; depth++) {
    const text = node.textContent || "";
    if (text.length <= 3000 && text.length > best.length) best = text;
    node = node.parentElement;
  }
  return best.toLowerCase();
}

function isUnavailable(priceEl) {
  // Primary: a present-but-disabled Add to cart means out of stock; enabled means
  // buyable (regardless of any "out of stock" variant label text on the page).
  const atc = findAddToCart(priceEl);
  if (atc) return isDisabledControl(atc);

  // Fallback: no add-to-cart found → lean on text near the price. OOS phrase with
  // no active shipping path (protects "out of stock at store, ships Dec 4").
  if (!priceEl) return false;
  const text = buyBoxText(priceEl);
  if (!OOS_PHRASES.some((p) => text.includes(p))) return false;
  return !SHIPPING_OK_PHRASES.some((p) => text.includes(p));
}

function detectOriginalPrice() {
  for (const selector of ORIGINAL_PRICE_SELECTORS) {
    const elements = document.querySelectorAll(selector);
    for (const el of elements) {
      if (isInCarousel(el)) continue;
      const price = extractPrice(el);
      if (price !== null) return price;
    }
  }
  return extractReferenceFromJsonLd() ?? readMetaPrice(META_REFERENCE_PROPERTIES);
}

function safeSend(msg) {
  if (chrome?.runtime?.id) chrome.runtime.sendMessage(msg);
}

function getDeviceType() {
  const ua = navigator.userAgent;
  if (/Mobi|Android/i.test(ua)) return "mobile";
  if (/Tablet|iPad/i.test(ua)) return "tablet";
  return "desktop";
}

function reportPrice(price, originalPrice) {
  const found = findPriceElement();
  // Don't report a phantom/stale price on an out-of-stock page. Distinct signal
  // from PRICE_NOT_FOUND so the popup can say "out of stock" vs "no price / reload".
  if (found && isUnavailable(found.el)) {
    safeSend({ type: "PRICE_UNAVAILABLE" });
    return;
  }
  const unitInfo = found ? detectUnitPrice(found.el) : null;
  safeSend({
    type: "PRICE_DETECTED",
    payload: {
      url: window.location.href,
      price,
      originalPrice: originalPrice || null,
      unitPrice: unitInfo ? unitInfo.unitPrice : null,
      unit: unitInfo ? unitInfo.unit : null,
      productName: document.title,
      deviceType: getDeviceType(),
    },
  });
}

// Track by URL so SPA navigations re-trigger detection.
if (!window.__priceoutReportedUrls) {
  window.__priceoutReportedUrls = new Set();
}

let activeObserver = null;
let activeTimer = null;
let activePoll = null;

function cleanupWatchers() {
  if (activeObserver) { activeObserver.disconnect(); activeObserver = null; }
  if (activeTimer) { clearTimeout(activeTimer); activeTimer = null; }
  if (activePoll) { clearInterval(activePoll); activePoll = null; }
}

function runDetection() {
  const url = window.location.href;

  if (isNonProductPage()) {
    safeSend({ type: "PRICE_NOT_FOUND" });
    return;
  }

  if (window.__priceoutReportedUrls.has(url)) return;
  window.__priceoutReportedUrls.add(url);

  cleanupWatchers(); // cancel watchers still waiting on the previous page

  const immediatePrice = detectPrice();
  if (immediatePrice !== null) {
    reportPrice(immediatePrice, detectOriginalPrice());
    return;
  }

  // Resolve exactly once — report the price or give up — so the observer and the
  // poll backstop can't double-fire.
  let settled = false;
  const finish = (price) => {
    if (settled) return;
    settled = true;
    cleanupWatchers();
    if (price !== null) reportPrice(price, detectOriginalPrice());
    else safeSend({ type: "PRICE_NOT_FOUND" });
  };

  // Give up after 15s (was 8s — too short for slow loads / layout variants that
  // left a real participant stuck with no price).
  activeTimer = setTimeout(() => finish(null), 15000);

  // Re-check when React/SPA mutates the DOM (price usually renders after load).
  activeObserver = new MutationObserver(() => {
    const price = detectPrice();
    // Wait one tick — the comparison/was price often renders just after the price.
    if (price !== null) setTimeout(() => finish(price), 300);
  });
  activeObserver.observe(document.body, { childList: true, subtree: true });

  // Backstop poll in case a price render doesn't trip the observer.
  activePoll = setInterval(() => {
    const price = detectPrice();
    if (price !== null) finish(price);
  }, 1500);
}

// Bootstrap only runs in the extension runtime (content script), where `module`
// is undefined. Under Jest (CommonJS) it's skipped, so requiring this file for
// unit tests doesn't kick off real timers or touch the live page.
if (typeof module === "undefined") {
  // Initial run on page load.
  runDetection();

  // SPA navigation detection — poll the URL every 800ms.
  // Title/popstate observers are unreliable across React, Next.js, and other
  // SPA frameworks. URL polling is simple, lightweight, and catches everything.
  let lastHref = location.href;
  setInterval(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      setTimeout(runDetection, 600); // brief delay for new page DOM to settle
    }
  }, 800);

  // Also catch browser back/forward immediately.
  window.addEventListener("popstate", () => {
    lastHref = location.href;
    setTimeout(runDetection, 600);
  });

  // The popup asks for a fresh read when it opens. Bypass the per-URL dedup so a
  // variant switch (new price, sometimes same path) re-detects the CURRENT page
  // instead of leaving a stale price from the previous variant.
  if (chrome?.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg?.type === "REQUEST_DETECT") {
        window.__priceoutReportedUrls.delete(location.href);
        runDetection();
      }
    });
  }
}

// Test-only export — inert in the browser (`module` is undefined there, so the
// `typeof` guard short-circuits and this block never runs in the extension).
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    parsePriceText,
    extractPrice,
    isNonProductPage,
    detectPrice,
    detectOriginalPrice,
    extractFromJsonLd,
    extractReferenceFromJsonLd,
    readMetaPrice,
    parseUnitPrice,
    detectUnitPrice,
    detectUnitInfo,
    findPriceElement,
    isUnavailable,
  };
}
