const API_URL = "http://localhost:8080/api/v1/prices";

function fmt(price, currency) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(price);
}

function truncate(str, max) {
  return str.length > max ? str.slice(0, max) + "…" : str;
}

function spreadClass(pct) {
  if (pct > 20) return "spread-high";
  if (pct > 10) return "spread-mid";
  return "spread-ok";
}

function spreadColor(pct) {
  if (pct > 20) return "#e0556b";
  if (pct > 10) return "#e0a33a";
  return "#2ecc71";
}

function statusBadge(pct, reportCount) {
  if (reportCount < 5) return `<span class="badge badge-warn">Early data</span>`;
  if (pct > 20) return `<span class="badge badge-alert">Highly variable</span>`;
  if (pct > 10) return `<span class="badge badge-warn">Variable</span>`;
  return `<span class="badge badge-ok">Consistent</span>`;
}

function timeAgo(isoStr) {
  const ms = Date.now() - new Date(isoStr + "Z").getTime();
  const mins = Math.floor(ms / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (days > 0) return `${days}d ago`;
  if (hrs > 0) return `${hrs}h ago`;
  if (mins > 0) return `${mins}m ago`;
  return "just now";
}

function buildStats(data) {
  const totalReports = data.reduce((s, d) => s + d.report_count, 0);
  const flagged = data.filter((d) => d.spread_pct > 15 && d.report_count >= 5).length;
  const latest = data.reduce((max, d) =>
    new Date(d.last_reported_at) > new Date(max) ? d.last_reported_at : max,
    data[0]?.last_reported_at ?? ""
  );

  document.getElementById("stat-products").textContent = data.length;
  document.getElementById("stat-reports").textContent = totalReports.toLocaleString();
  const flaggedEl = document.getElementById("stat-flagged");
  flaggedEl.textContent = flagged;
  flaggedEl.classList.toggle("flagged", flagged > 0);  // red only when > 0
  document.getElementById("stat-updated").textContent = latest ? timeAgo(latest) : "—";
}

function buildTable(data) {
  const tbody = document.getElementById("price-tbody");
  tbody.innerHTML = "";

  data.forEach((row) => {
    const lowConf = row.report_count < 5;
    const tr = document.createElement("tr");
    if (row.spread_pct > 15 && !lowConf) tr.classList.add("anomaly");
    if (lowConf) tr.classList.add("low-confidence");

    tr.innerHTML = `
      <td>
        <div class="product-name">${truncate(row.product_name, 55)}</div>
        <div class="product-url">${truncate(row.clean_url, 70)}</div>
      </td>
      <td>${fmt(row.min_price, row.currency)}</td>
      <td>${fmt(row.avg_price, row.currency)}</td>
      <td>${fmt(row.max_price, row.currency)}</td>
      <td><span class="spread-value ${spreadClass(row.spread_pct)}">${row.spread_pct.toFixed(1)}%</span></td>
      <td class="report-count">${row.report_count}</td>
      <td>${statusBadge(row.spread_pct, row.report_count)}</td>
    `;
    tbody.appendChild(tr);
  });
}

function buildChart(data) {
  const filtered = data.filter((d) => d.report_count >= 2);
  const labels = filtered.map((d) => truncate(d.product_name, 24));
  const spreads = filtered.map((d) => d.spread_pct);
  const colors = spreads.map(spreadColor);

  const existing = Chart.getChart("delta-chart");
  if (existing) existing.destroy();

  const ctx = document.getElementById("delta-chart").getContext("2d");
  new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label: "Price Spread %",
        data: spreads,
        backgroundColor: colors,
        borderRadius: 4,
      }],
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
              return ` ${ctx.parsed.y.toFixed(1)}% spread across ${row.report_count} report${row.report_count !== 1 ? "s" : ""}`;
            },
          },
        },
      },
      scales: {
        x: { ticks: { color: "#9a97b0" }, grid: { color: "#2a2740" } },
        y: {
          ticks: { color: "#9a97b0", callback: (v) => v + "%" },
          grid: { color: "#2a2740" },
          title: { display: true, text: "Price Spread (%)", color: "#9a97b0" },
        },
      },
    },
  });
}

function showEmpty() {
  document.getElementById("price-tbody").innerHTML = `
    <tr><td colspan="7" style="text-align:center; color:var(--muted); padding:32px;">
      No reports yet — install the extension and report a price to get started.
    </td></tr>
  `;
  ["stat-products", "stat-reports", "stat-flagged", "stat-updated"].forEach(
    (id) => (document.getElementById(id).textContent = "0")
  );
}

function showError(msg) {
  document.getElementById("price-tbody").innerHTML = `
    <tr><td colspan="7" style="text-align:center; color:var(--red); padding:32px;">
      ${msg}
    </td></tr>
  `;
}

async function load() {
  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const data = await res.json();

    if (data.length === 0) { showEmpty(); return; }

    buildStats(data);
    buildTable(data);
    buildChart(data);
  } catch (err) {
    showError(`Could not load data — is the server running on port 8080? (${err.message})`);
  }
}

load();
