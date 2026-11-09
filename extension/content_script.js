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

function detectPrice() {
  // Layer 1: retailer + generic CSS selectors (carousel-excluded).
  for (const selector of PRICE_SELECTORS) {
    const elements = document.querySelectorAll(selector);
    for (const el of elements) {
      if (isInCarousel(el)) continue;
      const price = extractPrice(el);
      if (price !== null) return price;
    }
  }
  // Layers 3–4: structured data, then meta tags (harvested from A).
  return extractFromJsonLd() ?? readMetaPrice(META_PRICE_PROPERTIES);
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
  safeSend({
    type: "PRICE_DETECTED",
    payload: {
      url: window.location.href,
      price,
      originalPrice: originalPrice || null,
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

function runDetection() {
  const url = window.location.href;

  if (isNonProductPage()) {
    safeSend({ type: "PRICE_NOT_FOUND" });
    return;
  }

  if (window.__priceoutReportedUrls.has(url)) return;
  window.__priceoutReportedUrls.add(url);

  // Cancel any previous observer still waiting on the old page.
  if (activeObserver) { activeObserver.disconnect(); activeObserver = null; }
  if (activeTimer) { clearTimeout(activeTimer); activeTimer = null; }

  const immediatePrice = detectPrice();
  if (immediatePrice !== null) {
    reportPrice(immediatePrice, detectOriginalPrice());
    return;
  }

  // Price not in DOM yet — wait for React to render it.
  activeTimer = setTimeout(() => {
    if (activeObserver) {
      activeObserver.disconnect();
      activeObserver = null;
    }
    safeSend({ type: "PRICE_NOT_FOUND" });
  }, 8000);

  activeObserver = new MutationObserver(() => {
    const price = detectPrice();
    if (price !== null) {
      // Wait one more tick — comparison price often renders slightly after sale price.
      setTimeout(() => {
        clearTimeout(activeTimer);
        if (activeObserver) { activeObserver.disconnect(); activeObserver = null; }
        reportPrice(price, detectOriginalPrice());
      }, 300);
    }
  });

  activeObserver.observe(document.body, { childList: true, subtree: true });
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
  };
}
