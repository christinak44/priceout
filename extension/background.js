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

function handleMessage(message, _sender, _sendResponse) {
  if (message.type === "PRICE_NOT_FOUND") {
    chrome.action.setBadgeText({ text: "" });
    chrome.storage.local.set({
      reportStatus: { state: "not_found", ts: Date.now() },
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

    chrome.storage.local.get("pendingReport", ({ pendingReport }) => {
      if (!pendingReport) return;

      chrome.storage.local.set({ reportStatus: { state: "pending", ts: Date.now() } });

      getApiBase().then((base) => {
        fetch(`${base}/api/v1/report-price`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "omit",
          body: JSON.stringify({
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
          }),
        })
          .then((res) => res.json())
          .then((data) => {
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
          })
          .catch((err) => {
            chrome.storage.local.set({ reportStatus: { state: "error", ts: Date.now() } });
            console.warn("[PriceOut] Report failed:", err.message);
          });
      });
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
