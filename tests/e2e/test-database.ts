import os from "node:os";
import path from "node:path";

// The UI tests use their own database file in the system temp folder, never
// data/pawprint.db. Shared by playwright.config.ts (which starts the app with
// it) and helpers.ts (which fills it with known fake dogs before each test).
export const testDatabasePath = path.join(os.tmpdir(), "pawprint-e2e.db");
