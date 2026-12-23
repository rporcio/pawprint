// Playwright runs the UI tests in tests/e2e/: it starts the app, opens it in a
// real Chromium browser, and clicks and types like a person would.
import { defineConfig, devices } from "@playwright/test";
import { signedInPath, testDatabasePath, testSignIn } from "./tests/e2e/test-database";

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
    baseURL: testSignIn.url,
    // Keep a step-by-step recording when a test fails, to see what went wrong.
    trace: "retain-on-failure",
  },
  projects: [
    // Signs in once and saves the cookie, so the other tests start signed in.
    { name: "sign in", testMatch: "sign-in.setup.ts" },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: signedInPath },
      dependencies: ["sign in"],
    },
  ],
  webServer: {
    command: "npx tsx src/server/index.ts",
    url: testSignIn.url + "/sign-in",
    env: {
      DATABASE_PATH: testDatabasePath,
      PORT: new URL(testSignIn.url).port,
      APP_URL: testSignIn.url,
      AUTH_SECRET: testSignIn.secret,
      ALLOWED_EMAILS: testSignIn.allowedEmails.join(","),
    },
    // Never reuse a server that's already running: it might use the real database.
    reuseExistingServer: false,
  },
});
