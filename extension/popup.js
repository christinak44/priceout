const truncate = (str, max) =>
  str.length > max ? str.slice(0, max) + "…" : str;

const btn = document.getElementById("report-btn");

function renderPending(report) {
  document.getElementById("product-name").textContent =
    truncate(report.productName || "Unknown product", 50);
  document.getElementById("clean-url").textContent =
    truncate(report.url || "—", 60);

  const priceEl = document.getElementById("price");
  if (report.originalPrice && report.originalPrice > report.price) {
    priceEl.innerHTML =
      `$${report.price.toFixed(2)} <span style="text-decoration:line-through; color:var(--muted); font-size:13px; font-weight:400">$${report.originalPrice.toFixed(2)}</span>`;
  } else {
    priceEl.textContent = report.price != null ? `$${report.price.toFixed(2)}` : "—";
  }

  // No crowd data yet — not submitted
  document.getElementById("crowd-delta").style.display = "none";
}

function renderAlertCard(report) {
  const card = document.getElementById("alert-card");
  const headline = document.getElementById("alert-headline");
  const body = document.getElementById("alert-body");
  const delta = report.deltaFromCrowdPct;

  if (delta == null || Math.abs(delta) <= 15) {
    card.style.display = "none";
    return;
  }

  card.style.display = "block";
  const sign = delta > 0 ? "+" : "";
  const hasSaleTag = report.originalPrice != null && report.originalPrice > report.price;

  if (delta > 15) {
    card.className = "above";
    if (hasSaleTag) {
      headline.textContent = `⚠ "Sale" price still ${sign}${delta.toFixed(1)}% above crowd avg`;
      body.textContent = `Even with the listed discount, this price is higher than what others have reported. The original price of $${report.originalPrice.toFixed(2)} may be artificially inflated. Crowd avg: $${report.crowdAvg.toFixed(2)}.`;
    } else {
      headline.textContent = `⚠ ${sign}${delta.toFixed(1)}% above crowd avg — no sale showing`;
      body.textContent = `This price is higher than what others have reported and no discount is visible. This may indicate personalized pricing. Crowd avg: $${report.crowdAvg.toFixed(2)}.`;
    }
  } else {
    card.className = "below";
    if (hasSaleTag) {
      headline.textContent = `↓ Sale price ${Math.abs(delta).toFixed(1)}% below crowd avg`;
      body.textContent = `This sale price is genuinely below what others have reported — looks like a real deal. Crowd avg: $${report.crowdAvg.toFixed(2)}.`;
    } else {
      headline.textContent = `↓ ${Math.abs(delta).toFixed(1)}% below crowd avg — no sale showing`;
      body.textContent = `You're paying less than others have reported with no visible discount. You may be receiving a personalized lower price. Crowd avg: $${report.crowdAvg.toFixed(2)}.`;
    }
  }
}

function renderLastReport(report) {
  if (!report) return;

  document.getElementById("product-name").textContent =
    truncate(report.productName || "Unknown product", 50);
  document.getElementById("clean-url").textContent =
    truncate(report.cleanUrl || "—", 60);

  const priceEl = document.getElementById("price");
  if (report.originalPrice && report.originalPrice > report.price) {
    priceEl.innerHTML =
      `$${report.price.toFixed(2)} <span style="text-decoration:line-through; color:var(--muted); font-size:13px; font-weight:400">$${report.originalPrice.toFixed(2)}</span>`;
  } else {
    priceEl.textContent = report.price != null ? `$${report.price.toFixed(2)}` : "—";
  }

  const deltaEl = document.getElementById("crowd-delta");
  if (report.crowdAvg != null && report.deltaFromCrowdPct != null) {
    const sign = report.deltaFromCrowdPct > 0 ? "+" : "";
    const color = Math.abs(report.deltaFromCrowdPct) > 15 ? "#dc2626" : "#059669";
    deltaEl.innerHTML = `Crowd avg: <strong>$${report.crowdAvg.toFixed(2)}</strong>
      &nbsp;<span style="color:${color}">${sign}${report.deltaFromCrowdPct.toFixed(1)}% vs crowd</span>`;
    deltaEl.style.display = "block";
  } else {
    deltaEl.style.display = "none";
  }

  renderAlertCard(report);
}

function applyStatus(state) {
  btn.disabled = false;
  btn.style.opacity = "1";
  btn.style.background = "";

  switch (state) {
    case "pending":
      btn.textContent = "Reporting…";
      btn.disabled = true;
      btn.style.opacity = "0.6";
      break;
    case "success":
      btn.textContent = "Reported ✓";
      btn.style.background = "#059669";
      setTimeout(resetBtn, 2500);
      break;
    case "error":
      btn.textContent = "Failed — server down?";
      btn.style.background = "#dc2626";
      setTimeout(resetBtn, 3000);
      break;
    case "not_found":
      // Replace the stuck "Detecting price…" header with a clear next step.
      document.getElementById("product-name").textContent =
        "No price detected. Try reloading — the page may still be loading.";
      document.getElementById("price").textContent = "—";
      btn.textContent = "No price found on page";
      btn.style.background = "#9a97b0";
      setTimeout(resetBtn, 2500);
      break;
    case "unavailable":
      document.getElementById("product-name").textContent =
        "This item is out of stock, so there's no price to report.";
      document.getElementById("price").textContent = "—";
      btn.textContent = "Out of stock";
      btn.style.background = "#9a97b0";
      setTimeout(resetBtn, 2500);
      break;
  }
}

function resetBtn() {
  btn.textContent = "Report Current Page";
  btn.style.background = "";
  btn.disabled = false;
  btn.style.opacity = "1";
}

// On open: ask the content script to re-read THIS page (catches variant switches
// where the price changed), and only render a stored report if it's for the EXACT
// current URL. An exact-URL match avoids showing the previous variant's price when
// only a query param changed. Otherwise we stay on "Detecting price…" until the
// fresh read lands via onChanged.
chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  if (tab?.id) {
    chrome.tabs.sendMessage(tab.id, { type: "REQUEST_DETECT" }, () => void chrome.runtime.lastError);
  }
  chrome.storage.local.get("pendingReport", ({ pendingReport }) => {
    if (pendingReport && tab?.url && pendingReport.url === tab.url) {
      renderPending(pendingReport);
    }
  });
});

// React to background updates in real time while popup is open.
chrome.storage.onChanged.addListener((changes) => {
  if (changes.pendingReport?.newValue) {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      const report = changes.pendingReport.newValue;
      if (tab?.url && report.url === tab.url) renderPending(report);
    });
  }
  if (changes.lastReport?.newValue) renderLastReport(changes.lastReport.newValue);
  if (changes.reportStatus?.newValue?.state) applyStatus(changes.reportStatus.newValue.state);
});

// Submit — read user-context fields and send USER_SUBMITTED to background.
btn.addEventListener("click", () => {
  chrome.runtime.sendMessage({
    type: "USER_SUBMITTED",
    payload: {
      isLoggedIn: document.getElementById("is-logged-in").checked,
      isPrimeMember: document.getElementById("is-prime-member").checked,
      region: document.getElementById("region").value || null,
    },
  });
});
