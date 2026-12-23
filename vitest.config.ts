import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // tests/e2e/ holds the browser (UI) tests; Playwright runs those, not Vitest.
    exclude: [...configDefaults.exclude, "tests/e2e/**"],
    // Measure how much of the server code the tests run, on every `npm test`.
    // Unit and integration tests are counted together.
    coverage: {
      enabled: true,
      provider: "v8",
      include: ["src/server/**/*.ts"],
      // Startup-only files: they open the real database file, start the server
      // or read settings. Tests build the app themselves with an in-memory
      // database, so these never run in tests and would only drag the number down.
      exclude: [
        "src/server/index.ts",
        "src/server/seed.ts",
        "src/server/run-backup.ts",
        "src/server/config.ts",
      ],
      reporter: ["text", "html"],
      // The test run fails if any measure drops below 95%.
      thresholds: {
        lines: 95,
        statements: 95,
        functions: 95,
        branches: 95,
      },
    },
  },
});
