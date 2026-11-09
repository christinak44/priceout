/**
 * Jest config for the PriceOut extension unit tests (dev-only).
 *
 * jsdom gives the content-script tests a `document`/`window`; the background
 * tests stub `chrome` + `fetch` directly. No Babel — the extension and tests
 * are plain CommonJS, so files run as-is.
 */
module.exports = {
  testEnvironment: "jsdom",
  testMatch: ["<rootDir>/tests/extension/**/*.test.js"],
};
