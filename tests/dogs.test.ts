import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/server/app";
import { openDatabase } from "../src/server/db";

describe("GET /api/dogs", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(() => {
    // A fresh in-memory database, so the test never touches the real data file.
    const db = openDatabase(":memory:");
    db.prepare(
      "INSERT INTO dogs (name, breed, birth_date, description, photo_path) VALUES (?, ?, ?, ?, ?)",
    ).run("Testy", "Poodle", "2020-01-01", "A test dog.", null);

    // Port 0 means "pick any free port".
    server = createApp(db).listen(0);
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(() => {
    server.close();
  });

  it("returns all dogs as JSON", async () => {
    const response = await fetch(`${baseUrl}/api/dogs`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual([
      {
        id: 1,
        name: "Testy",
        breed: "Poodle",
        birth_date: "2020-01-01",
        description: "A test dog.",
        photo_path: null,
      },
    ]);
  });
});
