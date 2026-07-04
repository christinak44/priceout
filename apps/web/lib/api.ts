// Base URL of the FastAPI backend. In production set NEXT_PUBLIC_API_BASE_URL to
// the deployed API origin (e.g. https://priceprism.onrender.com).
export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

export interface PriceSummary {
  clean_url: string;
  product_name: string;
  report_count: number;
  avg_price: number;
  min_price: number;
  max_price: number;
  spread_pct: number;
  currency: string;
  last_reported_at: string;
}

export async function fetchPrices(): Promise<PriceSummary[]> {
  const res = await fetch(`${API_BASE}/api/v1/prices`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Server returned ${res.status}`);
  return res.json() as Promise<PriceSummary[]>;
}
