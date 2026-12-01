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
        "No price detected. Try reloading — the page may still be loading, or the item is out of stock.";
      document.getElementById("price").textContent = "—";
      btn.textContent = "No price found on page";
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

// On open: check if pendingReport belongs to the current tab's page.
// If the URL doesn't match (user navigated to a new product), show "Detecting…"
// and wait for onChanged to deliver the new pending report.
chrome.storage.local.get("pendingReport", ({ pendingReport }) => {
  if (!pendingReport) return; // stays at default "Detecting price…"

  chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
    try {
      const currentPath = new URL(tab.url).pathname;
      const reportedPath = new URL(pendingReport.url).pathname;
      if (currentPath !== reportedPath) return; // stays at "Detecting price…"
    } catch (_) {
      // URL parse failed — fall through and render what we have
    }
    renderPending(pendingReport);
  });
});

// React to background updates in real time while popup is open.
chrome.storage.onChanged.addListener((changes) => {
  if (changes.pendingReport?.newValue) {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      const report = changes.pendingReport.newValue;
      try {
        const currentPath = new URL(tab.url).pathname;
        const reportedPath = new URL(report.url).pathname;
        if (currentPath !== reportedPath) return;
      } catch (_) {
        // fall through
      }
      renderPending(report);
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
