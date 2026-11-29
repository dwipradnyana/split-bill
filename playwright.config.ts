import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  // Whole-bill journeys take ~17 s alone in WebKit and near 30 s when Chrome
  // and Safari run side by side on a laptop, so give them room.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
    // page.route can't see requests a service worker makes, so tests run
    // without one; e2e/offline.spec.ts turns it back on.
    serviceWorkers: "block",
  },
  // Mobile-first (NFR-1, NFR-4): test on phone-sized Chrome and Safari.
  projects: [
    {
      name: "mobile-chrome",
      use: { ...devices["Pixel 7"] },
      testIgnore: /perf\.spec\.ts/,
    },
    {
      name: "mobile-safari",
      use: { ...devices["iPhone 14"] },
      testIgnore: /perf\.spec\.ts/,
    },
    // Speed budgets are only meaningful on a quiet machine, so they run on
    // their own, one at a time, after the other tests have finished.
    {
      name: "performance",
      use: { ...devices["Pixel 7"] },
      testMatch: /perf\.spec\.ts/,
      fullyParallel: false,
      dependencies: ["mobile-chrome", "mobile-safari"],
    },
  ],
  webServer: {
    command: `npm run build && npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    // No Upstash in tests: published bills live in memory for this server run.
    env: { ALLOW_MEMORY_STORE: "1" },
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
