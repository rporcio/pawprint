import { afterEach, describe, expect, it, vi } from "vitest";
import path from "node:path";

// config.ts reads the environment once, when it's first loaded. So each test
// sets the environment, then loads a fresh copy of the file.
async function loadConfig() {
  vi.resetModules();
  return import("../../src/server/config");
}

describe("databasePath", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is data/pawprint.db when DATABASE_PATH isn't set", async () => {
    vi.stubEnv("DATABASE_PATH", undefined);
    const { databasePath } = await loadConfig();
    expect(databasePath).toBe(path.join(import.meta.dirname, "..", "..", "data", "pawprint.db"));
  });

  it("uses DATABASE_PATH when it's set", async () => {
    vi.stubEnv("DATABASE_PATH", "/tmp/some-other.db");
    const { databasePath } = await loadConfig();
    expect(databasePath).toBe("/tmp/some-other.db");
  });
});
