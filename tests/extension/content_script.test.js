/**
 * @jest-environment jsdom
 *
 * Unit tests for the extension's price-extraction logic. These cover the parts
 * most likely to silently rot: number parsing, the non-product-page bail, and
 * the JSON-LD fallback (including malformed input, which must not throw).
 */
const {
  parsePriceText,
  extractPrice,
  isNonProductPage,
  extractFromJsonLd,
  parseUnitPrice,
  detectUnitPrice,
  isUnavailable,
  detectPrice,
} = require("../../extension/content_script");

describe("detectPrice selector robustness", () => {
  it("detects price from the newer Amazon .apexPriceToPay layout", () => {
    document.body.innerHTML =
      `<div id="centerCol"><span class="apexPriceToPay"><span class="a-offscreen">$41.95</span></span></div>`;
    expect(detectPrice()).toBe(41.95);
  });

  it("falls back to a price in the main product column when specific selectors miss", () => {
    document.body.innerHTML =
      `<div id="centerCol"><div class="a-price"><span class="a-offscreen">$27.97</span></div></div>`;
    expect(detectPrice()).toBe(27.97);
  });
});

describe("isUnavailable (out-of-stock guard)", () => {
  const withBuyBox = (inner) => {
    document.body.innerHTML = `<div id="bb"><span class="price">$5</span>${inner}</div>`;
    return document.querySelector(".price");
  };

  it("suppresses a dead listing ('Currently unavailable', no shipping)", () => {
    expect(isUnavailable(withBuyBox("<div>Currently unavailable.</div>"))).toBe(true);
  });

  it("suppresses out-of-stock with no active shipping path", () => {
    expect(isUnavailable(withBuyBox("<div>Out of stock</div><div>Shipping Out of stock</div>"))).toBe(true);
  });

  it("does NOT block locally-OOS-but-shippable ('out of stock at store' + 'Arrives')", () => {
    expect(isUnavailable(withBuyBox("<div>Out of stock at Northlake</div><div>Arrives by Fri, Dec 4</div>"))).toBe(false);
  });

  it("does NOT block a normal in-stock page", () => {
    expect(isUnavailable(withBuyBox("<div>In stock.</div>"))).toBe(false);
  });

  it("suppresses when Add to cart is present but disabled (primary signal)", () => {
    document.body.innerHTML =
      `<div><span class="price">$12.99</span><div>Refill - Out of Stock</div><button disabled>Add to cart</button></div>`;
    expect(isUnavailable(document.querySelector(".price"))).toBe(true);
  });

  it("reports when Add to cart is enabled, even with an OOS variant label present", () => {
    document.body.innerHTML =
      `<div><span class="price">$12.99</span><div>Refill - Out of Stock</div><button>Add to cart</button></div>`;
    expect(isUnavailable(document.querySelector(".price"))).toBe(false);
  });

  it("detects a class-styled disabled button (no attr, 'disabled' in class)", () => {
    document.body.innerHTML =
      `<div><span class="price">$12.99</span>` +
      `<button class="styles_ndsButtonFullWidth__ztP_d Disabled" role="button">` +
      `<span class="styles_label__Z2F_F">Add to cart</span></button></div>`;
    expect(isUnavailable(document.querySelector(".price"))).toBe(true);
  });

  it("reads the buy-box button near the price, not far-off alternative buttons", () => {
    // Regression: Target OOS pages carry 20+ enabled 'Add to cart' alternatives;
    // the disabled buy-box button must win because it's nearest the price.
    document.body.innerHTML =
      `<div id="col"><div class="buybox"><span class="price">$12.99</span>` +
      `<button disabled>Add to cart</button></div></div>` +
      `<div id="alts"><button>Add to cart</button><button>Add to cart</button></div>`;
    expect(isUnavailable(document.querySelector(".price"))).toBe(true);
  });
});

describe("parseUnitPrice", () => {
  it("parses Amazon '$6.65 /100 count'", () => {
    expect(parseUnitPrice("($6.65 /100 count)")).toEqual({ unitPrice: 6.65, unit: "100 count" });
  });

  it("parses Walmart '$71.99/count'", () => {
    expect(parseUnitPrice("$71.99/count")).toEqual({ unitPrice: 71.99, unit: "count" });
  });

  it("parses Target '($0.05/fl oz)' with a multi-word unit", () => {
    expect(parseUnitPrice("($0.05/fl oz)")).toEqual({ unitPrice: 0.05, unit: "fl oz" });
  });

  it("returns null when no unit price is present", () => {
    expect(parseUnitPrice("$15.97")).toBeNull();
    expect(parseUnitPrice("")).toBeNull();
  });
});

describe("detectUnitPrice", () => {
  it("reads the unit price from the price element's container, not the whole page", () => {
    document.body.innerHTML = `
      <div id="wrap">
        <span class="priceToPay">$15.97</span>
        <span class="unit">($6.65 /100 count)</span>
      </div>`;
    const priceEl = document.querySelector(".priceToPay");
    expect(detectUnitPrice(priceEl)).toEqual({ unitPrice: 6.65, unit: "100 count" });
  });

  it("matches a dedicated unit element even when siblings glue in the DOM text", () => {
    // Regression: concatenated ancestor text was "...countYou save" → the word
    // boundary failed. Per-element scanning fixes it.
    document.body.innerHTML = `
      <div><span class="priceToPay">$71.99</span><div>$71.99/count</div><div>You save $18</div></div>`;
    const priceEl = document.querySelector(".priceToPay");
    expect(detectUnitPrice(priceEl)).toEqual({ unitPrice: 71.99, unit: "count" });
  });
});

describe("parsePriceText", () => {
  it("strips currency symbols and thousands separators", () => {
    expect(parsePriceText("$1,299.99")).toBe(1299.99);
  });

  it("takes the first number out of messy label text", () => {
    expect(parsePriceText("Price: $29.99 today only")).toBe(29.99);
  });

  it("rejects zero as not a real price", () => {
    expect(parsePriceText("0")).toBeNull();
  });

  it("returns null for non-numeric text", () => {
    expect(parsePriceText("Sold out")).toBeNull();
    expect(parsePriceText("FREE")).toBeNull();
  });

  it("returns null for empty / nullish input instead of throwing", () => {
    expect(parsePriceText("")).toBeNull();
    expect(parsePriceText(null)).toBeNull();
    expect(parsePriceText(undefined)).toBeNull();
  });
});

describe("extractPrice", () => {
  function el(html) {
    const d = document.createElement("div");
    d.innerHTML = html;
    return d.firstElementChild;
  }

  it("reads a price from element text", () => {
    expect(extractPrice(el("<span>$29.99</span>"))).toBe(29.99);
  });

  it("prefers the content attribute over text (meta-tag case)", () => {
    const meta = el('<meta content="19.95">');
    meta.textContent = "$5.00";
    expect(extractPrice(meta)).toBe(19.95);
  });

  it("falls back to the data-price attribute", () => {
    expect(extractPrice(el('<span data-price="42.00"></span>'))).toBe(42);
  });

  it("returns null when there is no positive number", () => {
    expect(extractPrice(el("<span>Sold out</span>"))).toBeNull();
  });
});

describe("isNonProductPage", () => {
  it.each([
    "https://www.target.com/s?searchTerm=diapers",
    "https://www.target.com/c/baby-bottles/-/N-5xu1h",
    "https://www.target.com/b/graco/-/N-abc",
    "https://www.amazon.com/s?k=diapers",
    "https://www.walmart.com/browse/baby/3920",
  ])("bails on listing/search page: %s", (url) => {
    expect(isNonProductPage(url)).toBe(true);
  });

  it.each([
    "https://www.amazon.com/dp/B08VLCSTPC",
    "https://www.target.com/p/pampers/-/A-86036991",
    "https://www.walmart.com/ip/Huggies/38236207",
  ])("treats a real product page as reportable: %s", (url) => {
    expect(isNonProductPage(url)).toBe(false);
  });
});

describe("extractFromJsonLd", () => {
  afterEach(() => {
    document.head.innerHTML = "";
  });

  function injectLd(json) {
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = typeof json === "string" ? json : JSON.stringify(json);
    document.head.appendChild(s);
  }

  it("reads offers.price from a Product node", () => {
    injectLd({ "@type": "Product", offers: { price: "24.99" } });
    expect(extractFromJsonLd()).toBe(24.99);
  });

  it("finds the Product nested inside an @graph", () => {
    injectLd({
      "@graph": [
        { "@type": "BreadcrumbList" },
        { "@type": "Product", offers: { price: "13.49" } },
      ],
    });
    expect(extractFromJsonLd()).toBe(13.49);
  });

  it("returns null on malformed JSON instead of throwing", () => {
    injectLd("{ this is not: valid json ");
    expect(extractFromJsonLd()).toBeNull();
  });

  it("returns null when no Product node is present", () => {
    injectLd({ "@type": "Organization", name: "Acme" });
    expect(extractFromJsonLd()).toBeNull();
  });
});
