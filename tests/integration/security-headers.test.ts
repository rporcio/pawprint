import { afterEach, describe, expect, it } from "vitest";
import { openDatabase } from "../../src/server/db";
import { startTestApp } from "./test-app";

let app: Awaited<ReturnType<typeof startTestApp>>;

afterEach(() => {
  app.server.close();
});

describe("security headers", () => {
  it("are on pages, files and API answers, signed in or not", async () => {
    app = await startTestApp(openDatabase(":memory:"));

    for (const address of ["/sign-in", "/styles.css", "/api/dogs"]) {
      const { headers } = await fetch(app.baseUrl + address);
      expect(headers.get("content-security-policy")).toContain("default-src 'self'");
      expect(headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
      expect(headers.get("referrer-policy")).toBe("no-referrer");
      expect(headers.get("x-content-type-options")).toBe("nosniff");
      expect(headers.get("x-powered-by")).toBeNull();
    }
  });

  it("insist on https only when Pawprint is online", async () => {
    app = await startTestApp(openDatabase(":memory:"));
    const local = await fetch(`${app.baseUrl}/sign-in`);
    expect(local.headers.get("strict-transport-security")).toBeNull();
    app.server.close();

    app = await startTestApp(openDatabase(":memory:"), { online: true });
    const online = await fetch(`${app.baseUrl}/sign-in`);
    expect(online.headers.get("strict-transport-security")).toBe("max-age=31536000");
  });
});
