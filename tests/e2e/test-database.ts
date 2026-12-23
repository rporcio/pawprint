import os from "node:os";
import path from "node:path";
import type { Settings } from "../../src/server/settings";

// The UI tests use their own database file in the system temp folder, never
// data/pawprint.db. Shared by playwright.config.ts (which starts the app with
// it) and helpers.ts (which fills it with known fake dogs before each test).
export const testDatabasePath = path.join(os.tmpdir(), "pawprint-e2e.db");

// The cookie of someone who is signed in, saved by sign-in.setup.ts.
export const signedInPath = path.join(os.tmpdir(), "pawprint-e2e-signed-in.json");

// The app's sign-in settings in the UI tests, all made up. The port isn't 3000,
// so it doesn't clash with `npm run dev`.
export const testSignIn: Settings = {
  url: "http://127.0.0.1:3100",
  online: false,
  secret: "a-made-up-secret-that-only-the-tests-use",
  allowedEmails: ["sam@example.com", "alex@example.com"],
  emailFrom: "",
};
