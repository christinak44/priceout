/**
 * Unit tests for the background service worker's message handling.
 *
 * The compliance-critical contract: a report POSTs only after the user
 * confirms (USER_SUBMITTED), never on detection (PRICE_DETECTED), and every
 * outbound request uses `credentials: 'omit'` — no cookies, no auth headers.
 */
const { handleMessage } = require("../../extension/background");

const flush = () => new Promise((r) => setTimeout(r, 0));

const PENDING = {
  url: "https://www.amazon.com/dp/B08VLCSTPC",
  price: 24.99,
  originalPrice: 29.99,
  productName: "Pampers Swaddlers",
  deviceType: "desktop",
};

/** Minimal chrome mock; `pendingReport` controls what storage.local returns. */
function mockChrome(pendingReport) {
  return {
    runtime: { onMessage: { addListener: jest.fn() } },
    action: {
      setBadgeText: jest.fn(),
      setBadgeBackgroundColor: jest.fn(),
    },
    storage: {
      local: {
        set: jest.fn(),
        get: jest.fn((_key, cb) => cb({ pendingReport })),
      },
      sync: {
        get: jest.fn((_key, cb) => cb({ apiBaseUrl: "" })),
      },
    },
  };
}

function okResponse() {
  return Promise.resolve({
    ok: true,
    status: 200,
    json: () =>
      Promise.resolve({
        accepted: true,
        delta_from_crowd_pct: 0,
        crowd_avg: 24.99,
        clean_url: PENDING.url,
      }),
  });
}

afterEach(() => {
  delete global.chrome;
  delete global.fetch;
  jest.clearAllMocks();
});

describe("USER_SUBMITTED", () => {
  it("POSTs to the report endpoint with credentials omitted", async () => {
    global.chrome = mockChrome(PENDING);
    global.fetch = jest.fn(okResponse);

    handleMessage({
      type: "USER_SUBMITTED",
      payload: { isLoggedIn: false, isPrimeMember: true, region: "us-west" },
    });
    await flush();

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [endpoint, opts] = global.fetch.mock.calls[0];
    expect(endpoint).toBe("https://api.priceout.app/api/v1/report-price");
    expect(opts.credentials).toBe("omit");

    const body = JSON.parse(opts.body);
    expect(body.reported_price).toBe(24.99);
    expect(body.original_price).toBe(29.99);
    expect(body.region).toBe("us-west");
  });

  it("retries a transient failure and then succeeds", async () => {
    jest.useFakeTimers();
    global.chrome = mockChrome(PENDING);
    let calls = 0;
    global.fetch = jest.fn(() => {
      calls += 1;
      return calls === 1 ? Promise.reject(new TypeError("network")) : okResponse();
    });

    handleMessage({
      type: "USER_SUBMITTED",
      payload: { isLoggedIn: false, isPrimeMember: false, region: null },
    });
    await jest.advanceTimersByTimeAsync(2000); // past the 1s backoff
    jest.useRealTimers();

    expect(global.fetch).toHaveBeenCalledTimes(2);
    const success = global.chrome.storage.local.set.mock.calls.find(
      ([a]) => a.reportStatus && a.reportStatus.state === "success"
    );
    expect(success).toBeTruthy();
  });

  it("queues the report after exhausting retries", async () => {
    jest.useFakeTimers();
    global.chrome = mockChrome(PENDING);
    global.fetch = jest.fn(() => Promise.reject(new TypeError("network")));

    handleMessage({
      type: "USER_SUBMITTED",
      payload: { isLoggedIn: false, isPrimeMember: false, region: null },
    });
    await jest.advanceTimersByTimeAsync(20000); // past all backoffs (1+3+6s)
    jest.useRealTimers();

    expect(global.fetch).toHaveBeenCalledTimes(4); // MAX_ATTEMPTS
    const queued = global.chrome.storage.local.set.mock.calls.find(([a]) => a.failedReports);
    expect(queued).toBeTruthy();
    expect(queued[0].failedReports).toHaveLength(1);
  });

  it("does nothing when there is no pending report", async () => {
    global.chrome = mockChrome(undefined);
    global.fetch = jest.fn(okResponse);

    handleMessage({
      type: "USER_SUBMITTED",
      payload: { isLoggedIn: false, isPrimeMember: false, region: null },
    });
    await flush();

    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe("PRICE_DETECTED", () => {
  it("stages a pending report but never POSTs", async () => {
    global.chrome = mockChrome(undefined);
    global.fetch = jest.fn(okResponse);

    handleMessage({
      type: "PRICE_DETECTED",
      payload: {
        url: PENDING.url,
        price: PENDING.price,
        originalPrice: PENDING.originalPrice,
        productName: PENDING.productName,
        deviceType: PENDING.deviceType,
      },
    });
    await flush();

    expect(global.fetch).not.toHaveBeenCalled();
    const staged = global.chrome.storage.local.set.mock.calls.find(
      ([arg]) => arg.pendingReport
    );
    expect(staged).toBeTruthy();
    expect(staged[0].pendingReport.price).toBe(24.99);
  });
});

describe("PRICE_UNAVAILABLE", () => {
  it("flags out-of-stock status and never POSTs", async () => {
    global.chrome = mockChrome(undefined);
    global.fetch = jest.fn(okResponse);

    handleMessage({ type: "PRICE_UNAVAILABLE" });
    await flush();

    expect(global.fetch).not.toHaveBeenCalled();
    const statusSet = global.chrome.storage.local.set.mock.calls.find(
      ([a]) => a.reportStatus && a.reportStatus.state === "unavailable"
    );
    expect(statusSet).toBeTruthy();
  });
});
