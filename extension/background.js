/**
 * background.js — PriceOut service worker
 *
 * Detection (PRICE_DETECTED) pre-fills the pending report in storage.
 * The user explicitly confirms by clicking the button in the popup,
 * which sends USER_SUBMITTED. Only then does the report POST to the API.
 *
 * Operates with credentials: 'omit' — no cookies or auth headers are ever
 * attached to outbound requests.
 *
 * The API base URL is configurable via the options page (chrome.storage.sync,
 * key `apiBaseUrl`) so testers can point at the hosted backend without a
 * rebuild. Falls back to localhost for local dev.
 */

// Production API (custom domain). Local devs can override via the Options page.
const DEFAULT_API_BASE = "https://api.priceout.app";

function getApiBase() {
  return new Promise((resolve) => {
    chrome.storage.sync.get("apiBaseUrl", ({ apiBaseUrl }) => {
      const value = (apiBaseUrl || "").trim().replace(/\/+$/, "");
      resolve(value || DEFAULT_API_BASE);
    });
  });
}

const MAX_ATTEMPTS = 4;
const BACKOFF_MS = [1000, 3000, 6000]; // between attempts
const MAX_QUEUE = 20;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postReportOnce(base, body) {
  const res = await fetch(`${base}/api/v1/report-price`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    body: JSON.stringify(body),
  });
  if (res.ok) return res.json();
  // 4xx (except 429 Too Many Requests) is a permanent rejection — don't retry it.
  const retriable = res.status === 429 || res.status >= 500;
  throw Object.assign(new Error(`HTTP ${res.status}`), { retriable });
}

// Retry transient failures — network blips, 429, and 5xx (e.g. a backend redeploy
// restart) — with backoff, so a report isn't silently lost. A report has no other
// safety net, so this is the line between a dropped report and a kept one.
async function postReportWithRetry(base, body) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      return await postReportOnce(base, body);
    } catch (err) {
      const retriable = err.retriable !== false; // network errors carry no flag → retry
      if (!retriable || attempt === MAX_ATTEMPTS - 1) throw err;
      await delay(BACKOFF_MS[attempt] ?? 6000);
    }
  }
}

function storageGet(key) {
  return new Promise((resolve) => chrome.storage.local.get(key, resolve));
}

// Durable fallback: if retries are exhausted, stash the report and resend it on the
// next submit — so an outage longer than the backoff window doesn't drop it either.
async function enqueueFailed(body) {
  const { failedReports = [] } = await storageGet("failedReports");
  failedReports.push(body);
  await chrome.storage.local.set({ failedReports: failedReports.slice(-MAX_QUEUE) });
}

async function flushFailed(base) {
  const { failedReports = [] } = await storageGet("failedReports");
  if (!failedReports.length) return;
  const remaining = [];
  for (const body of failedReports) {
    try {
      await postReportOnce(base, body);
    } catch {
      remaining.push(body); // still failing — keep it for next time
    }
  }
  await chrome.storage.local.set({ failedReports: remaining });
}

function handleMessage(message, _sender, _sendResponse) {
  if (message.type === "PRICE_NOT_FOUND") {
    chrome.action.setBadgeText({ text: "" });
    chrome.storage.local.set({
      reportStatus: { state: "not_found", ts: Date.now() },
    });
    return;
  }

  if (message.type === "PRICE_UNAVAILABLE") {
    chrome.action.setBadgeText({ text: "" });
    chrome.storage.local.set({
      reportStatus: { state: "unavailable", ts: Date.now() },
    });
    return;
  }

  if (message.type === "PRICE_DETECTED") {
    const { url, price, originalPrice, unitPrice, unit, productName, deviceType } = message.payload;
    // Store as pending — do NOT post to API. User must confirm in popup.
    chrome.storage.local.set({
      pendingReport: { url, price, originalPrice, unitPrice, unit, productName, deviceType, ts: Date.now() },
    });
    // Badge indicates a price is ready to report.
    chrome.action.setBadgeText({ text: "$" });
    chrome.action.setBadgeBackgroundColor({ color: "#9a97b0" });
    return;
  }

  if (message.type === "USER_SUBMITTED") {
    const { isLoggedIn, isPrimeMember, region } = message.payload;

    chrome.storage.local.get("pendingReport", async ({ pendingReport }) => {
      if (!pendingReport) return;

      chrome.storage.local.set({ reportStatus: { state: "pending", ts: Date.now() } });

      const base = await getApiBase();
      await flushFailed(base); // opportunistically resend anything stuck from before

      const body = {
        url: pendingReport.url,
        reported_price: pendingReport.price,
        original_price: pendingReport.originalPrice || null,
        currency: "USD",
        product_name: pendingReport.productName,
        device_type: pendingReport.deviceType || null,
        is_logged_in: isLoggedIn,
        is_prime_member: isPrimeMember,
        region: region || null,
        unit_price: pendingReport.unitPrice || null,
        unit: pendingReport.unit || null,
      };

      try {
        const data = await postReportWithRetry(base, body);
        if (data.accepted) {
          const delta = data.delta_from_crowd_pct;
          const anomalous = delta != null && Math.abs(delta) > 15;

          // Badge: red "!" only when user is paying MORE than crowd avg.
          // Paying less is good for the consumer — no alarm needed.
          if (delta != null && delta > 15) {
            chrome.action.setBadgeText({ text: "!" });
            chrome.action.setBadgeBackgroundColor({ color: "#dc2626" });
          } else {
            chrome.action.setBadgeText({ text: "✓" });
            chrome.action.setBadgeBackgroundColor({ color: "#10b981" });
            setTimeout(() => chrome.action.setBadgeText({ text: "" }), 4000);
          }

          chrome.storage.local.set({
            lastReport: {
              rawUrl: pendingReport.url,
              cleanUrl: data.clean_url,
              price: pendingReport.price,
              originalPrice: pendingReport.originalPrice || null,
              productName: pendingReport.productName,
              crowdAvg: data.crowd_avg,
              deltaFromCrowdPct: delta,
              anomalous,
              timestamp: Date.now(),
            },
            reportStatus: { state: "success", ts: Date.now() },
          });
        }
      } catch (err) {
        await enqueueFailed(body); // retries exhausted — keep it, resend on next submit
        chrome.storage.local.set({ reportStatus: { state: "error", ts: Date.now() } });
        console.warn("[PriceOut] Report failed after retries; queued:", err.message);
      }
    });
  }
}

// Register in the service-worker runtime only. `chrome` is undefined under Jest,
// so the guard skips registration and the test imports handleMessage directly.
if (typeof chrome !== "undefined" && chrome.runtime) {
  chrome.runtime.onMessage.addListener(handleMessage);
}

// Test-only export — inert in the service worker (`module` is undefined there).
if (typeof module !== "undefined" && module.exports) {
  module.exports = { handleMessage, getApiBase };
}
