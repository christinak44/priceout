// options.js — persists the API base URL to chrome.storage.sync (classic script,
// no ES modules, to match popup.js). background.js reads key `apiBaseUrl`.

const DEFAULT_API_BASE = "http://localhost:8080";
const input = document.getElementById("apiUrl");
const statusEl = document.getElementById("status");

chrome.storage.sync.get("apiBaseUrl", ({ apiBaseUrl }) => {
  input.value = (apiBaseUrl || "").trim() || DEFAULT_API_BASE;
});

document.getElementById("save").addEventListener("click", () => {
  const normalized = input.value.trim().replace(/\/+$/, "");
  chrome.storage.sync.set({ apiBaseUrl: normalized }, () => {
    statusEl.textContent = normalized ? `Saved: ${normalized}` : "Saved: (default localhost)";
  });
});
