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
} = require("../../extension/content_script");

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
