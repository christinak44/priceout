"use client";

import { useEffect, useRef, useState } from "react";
import Chart from "chart.js/auto";
import { fetchPrices, type PriceSummary } from "@/lib/api";
import styles from "./dashboard.module.css";

function fmt(price: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(price);
}

function truncate(str: string, max: number): string {
  return str.length > max ? str.slice(0, max) + "…" : str;
}

function spreadClass(pct: number): string {
  if (pct > 20) return styles.spreadHigh;
  if (pct > 10) return styles.spreadMid;
  return styles.spreadOk;
}

function spreadColor(pct: number): string {
  if (pct > 20) return "#e0556b";
  if (pct > 10) return "#e0a33a";
  return "#2ecc71";
}

function statusBadge(pct: number, count: number): { cls: string; label: string } {
  if (count < 5) return { cls: styles.badgeWarn, label: "Early data" };
  if (pct > 20) return { cls: styles.badgeAlert, label: "Highly variable" };
  if (pct > 10) return { cls: styles.badgeWarn, label: "Variable" };
  return { cls: styles.badgeOk, label: "Consistent" };
}

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(ms / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (days > 0) return `${days}d ago`;
  if (hrs > 0) return `${hrs}h ago`;
  if (mins > 0) return `${mins}m ago`;
  return "just now";
}

type Status = "loading" | "ready" | "empty" | "error";

export function DashboardView() {
  const [data, setData] = useState<PriceSummary[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string>("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPrices()
      .then((rows) => {
        if (cancelled) return;
        setData(rows);
        setStatus(rows.length === 0 ? "empty" : "ready");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "unknown error";
        setError(`Could not load data — is the API reachable? (${msg})`);
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (status !== "ready" || !canvasRef.current) return;
    const filtered = data.filter((d) => d.report_count >= 2);
    chartRef.current?.destroy();
    chartRef.current = new Chart(canvasRef.current, {
      type: "bar",
      data: {
        labels: filtered.map((d) => truncate(d.product_name, 24)),
        datasets: [
          {
            label: "Price Spread %",
            data: filtered.map((d) => d.spread_pct),
            backgroundColor: filtered.map((d) => spreadColor(d.spread_pct)),
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const row = filtered[ctx.dataIndex];
                const n = row.report_count;
                return ` ${(ctx.parsed.y as number).toFixed(1)}% spread across ${n} report${n !== 1 ? "s" : ""}`;
              },
            },
          },
        },
        scales: {
          x: { ticks: { color: "#9a97b0" }, grid: { color: "#2a2740" } },
          y: {
            ticks: { color: "#9a97b0", callback: (v) => `${v}%` },
            grid: { color: "#2a2740" },
            title: { display: true, text: "Price Spread (%)", color: "#9a97b0" },
          },
        },
      },
    });
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [status, data]);

  const totalReports = data.reduce((s, d) => s + d.report_count, 0);
  const flagged = data.filter((d) => d.spread_pct > 15 && d.report_count >= 5).length;
  const latest = data.reduce<string>(
    (max, d) => (new Date(d.last_reported_at) > new Date(max || 0) ? d.last_reported_at : max),
    "",
  );
  const loading = status === "loading";

  return (
    <>
      <header className={styles.header}>
        <h1 className={styles.title}>
          <span className={styles.titlePrice}>Price</span>
          <span className={styles.titlePrism}>prism</span>
        </h1>
        <p className={styles.tagline}>
          Real prices, reported by real people. No affiliate links. No sponsored results.
        </p>
        <p className={styles.sub}>
          An independent price transparency project. Data is crowdsourced from volunteer
          users via the Priceprism browser extension. No data is inferred, scraped, or
          purchased from third parties.
        </p>
      </header>

      <div className={styles.statsRow}>
        <div className={styles.statChip}>
          <div className={styles.statValue}>{loading ? "—" : data.length}</div>
          <div className={styles.statLabel}>Products tracked</div>
        </div>
        <div className={styles.statChip}>
          <div className={styles.statValue}>{loading ? "—" : totalReports.toLocaleString()}</div>
          <div className={styles.statLabel}>Price reports collected</div>
        </div>
        <div className={styles.statChip}>
          <div className={`${styles.statValue} ${flagged > 0 ? styles.flagged : ""}`}>
            {loading ? "—" : flagged}
          </div>
          <div className={styles.statLabel}>Flagged for unusual spread</div>
        </div>
        <div className={styles.statChip}>
          <div className={styles.statValue}>{loading ? "—" : latest ? timeAgo(latest) : "—"}</div>
          <div className={styles.statLabel}>Last report received</div>
        </div>
      </div>

      <section className={styles.section}>
        <h2 className={styles.h2}>Price Observations by Product</h2>
        <p className={styles.sectionDesc}>
          Each row shows the range of prices real users reported for the same product. A high
          spread means different users saw meaningfully different prices — a potential sign of
          personalized pricing. Rows with fewer than 5 reports are shown at reduced opacity and
          should be treated as early signals, not conclusions.
        </p>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
            <tr>
              <th className={styles.th}>Product</th>
              <th className={styles.th}>Lowest Seen</th>
              <th className={styles.th}>Average Seen</th>
              <th className={styles.th}>Highest Seen</th>
              <th className={styles.th}>Price Spread</th>
              <th className={styles.th}>Reports</th>
              <th className={styles.th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {status === "loading" && (
              <tr>
                <td className={styles.loadingCell} colSpan={7}>
                  Loading crowd data…
                </td>
              </tr>
            )}
            {status === "empty" && (
              <tr>
                <td className={styles.msgCell} colSpan={7}>
                  No reports yet — install the extension and report a price to get started.
                </td>
              </tr>
            )}
            {status === "error" && (
              <tr>
                <td className={`${styles.msgCell} ${styles.errCell}`} colSpan={7}>
                  {error}
                </td>
              </tr>
            )}
            {status === "ready" &&
              data.map((row) => {
                const lowConf = row.report_count < 5;
                const badge = statusBadge(row.spread_pct, row.report_count);
                const trClass = [
                  row.spread_pct > 15 && !lowConf ? styles.anomaly : "",
                  lowConf ? styles.lowConfidence : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <tr key={row.clean_url} className={trClass}>
                    <td className={styles.td}>
                      <div className={styles.productName}>{truncate(row.product_name, 55)}</div>
                      <div className={styles.productUrl}>{truncate(row.clean_url, 70)}</div>
                    </td>
                    <td className={styles.td}>{fmt(row.min_price, row.currency)}</td>
                    <td className={styles.td}>{fmt(row.avg_price, row.currency)}</td>
                    <td className={styles.td}>{fmt(row.max_price, row.currency)}</td>
                    <td className={styles.td}>
                      <span className={`${styles.spreadValue} ${spreadClass(row.spread_pct)}`}>
                        {row.spread_pct.toFixed(1)}%
                      </span>
                    </td>
                    <td className={`${styles.td} ${styles.reportCount}`}>{row.report_count}</td>
                    <td className={styles.td}>
                      <span className={`${styles.badge} ${badge.cls}`}>{badge.label}</span>
                    </td>
                  </tr>
                );
              })}
          </tbody>
          </table>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>Price Spread by Product</h2>
        <p className={styles.sectionDesc}>
          Price spread measures how much prices vary across reporters for the same product. Zero
          means everyone saw the same price. Higher values warrant closer investigation.
        </p>
        <div className={styles.chartContainer}>
          <canvas ref={canvasRef} />
        </div>
        <div className={styles.methodology}>
          <strong>How we measure price spread:</strong> spread = (highest reported − lowest
          reported) ÷ lowest reported × 100. A spread above 15–20% is a candidate surveillance
          pricing signal. We also detect <strong>temporal anomalies</strong> — cases where two or
          more users saw prices differing by more than 10% within the same 30-minute window, which
          controls for legitimate algorithmic repricing over time.
          <br />
          <br />
          <strong>Privacy:</strong> No user identity, IP address, or session data is stored. All
          submitted URLs are sanitized before storage — tracking parameters are stripped. Context
          fields (region, login status) are optional and user-reported only.
        </div>
      </section>

      <footer className={styles.footer}>
        Priceprism is an independent project. We earn no affiliate commissions. Data is provided
        for transparency and research purposes.
      </footer>
    </>
  );
}
