// Playwright runs the UI tests in tests/e2e/: it starts the app, opens it in a
// real Chromium browser, and clicks and types like a person would.
import { defineConfig, devices } from "@playwright/test";
import { testDatabasePath } from "./tests/e2e/test-database";

const port = 3100; // not 3000, so it doesn't clash with `npm run dev`

export default defineConfig({
  testDir: "tests/e2e",
  // The tests share one database, so run them one at a time.
  workers: 1,
  fullyParallel: false,
  // In CI, fail if a test was left as `test.only`, and retry once to tell a
  // real failure from a one-off hiccup.
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    // Keep a step-by-step recording when a test fails, to see what went wrong.
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npx tsx src/server/index.ts",
    url: `http://127.0.0.1:${port}`,
    env: { DATABASE_PATH: testDatabasePath, PORT: String(port) },
    // Never reuse a server that's already running: it might use the real database.
    reuseExistingServer: false,
  },
});
