import type { MetadataRoute } from "next";

const BASE = "https://priceout.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  // Dashboard is intentionally omitted — it's a dynamic app view, not an SEO page.
  return [
    { url: BASE, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/help`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    {
      url: `${BASE}/blog/baby-aisle-price-check`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    { url: `${BASE}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];
}
