// ============================================================
// playwright.config.js (MANDART-WEB)
// ============================================================
// Updated: 2026-11-30
//
// WHAT: Configure browser-based application regression tests.
//
// WHY: Verify that the complete application works in a browser.
// WHY: Detect failures involving JavaScript modules, WebAssembly,
//      Web Workers, canvas rendering, and user interactions.
//
// REQ: Browser tests MUST remain separate from Node.js unit tests.
// REQ: Tests MUST use the actual staged MandArt WASM engine.
// REQ: Failed browser tests MUST produce diagnostic information.
//
// OBS: Playwright starts and stops the local HTTP server.
// OBS: Chromium is the initial browser verification target.
// OBS: Firefox and WebKit can be added without rewriting tests.
// OBS: Browser testing does not require a production bundler.
//
// RUN: npm run test:e2e
// RUN: npm run test:e2e:ui
//
// REF: https://playwright.dev/docs/test-configuration
// REF: https://playwright.dev/docs/test-webserver
//
// SKILLS: Browser automation, integration testing, regression
//         testing, WebAssembly, and continuous integration.
// ============================================================

import { defineConfig, devices } from "@playwright/test";

// ============================================================
// === A) CONFIGURE: Environment ===
// ============================================================

const IS_CI = Boolean(process.env.CI);
const BASE_URL = "http://127.0.0.1:8080";

// ============================================================
// === B) CONFIGURE: Browser testing ===
// ============================================================

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.js",

  // WHY: Allow time for mathematical image calculations.
  timeout: 120_000,

  expect: {
    timeout: 60_000,
  },

  // WHY: Avoid competing computationally intensive renderings
  //      until browser test performance is established.
  fullyParallel: false,
  workers: 1,

  // WHY: Detect accidentally committed focused tests.
  forbidOnly: IS_CI,

  // WHY: Expose intermittent failures rather than hiding them.
  retries: 0,

  reporter: [["list"], ["html", { open: "never" }]],

  outputDir: "test-results",

  use: {
    baseURL: BASE_URL,

    // WHY: Keep diagnostic artifacts only when tests fail.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",

    // WHY: Prevent cached service-worker responses from hiding
    //      application failures during ordinary regression tests.
    serviceWorkers: "block",
  },

  // ==========================================================
  // === C) CONFIGURE: Browser projects ===
  // ==========================================================

  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],

  // ==========================================================
  // === D) CONFIGURE: Local application server ===
  // ==========================================================

  webServer: {
    command: "npm run serve",
    url: BASE_URL,

    // WHY: Test this repository rather than an unrelated
    //      application already running on the same port.
    reuseExistingServer: false,

    timeout: 30_000,
  },
});
