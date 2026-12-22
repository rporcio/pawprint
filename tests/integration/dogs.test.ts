import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../../src/server/app";
import { openDatabase } from "../../src/server/db";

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

describe("POST /api/dogs", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(() => {
    server = createApp(openDatabase(":memory:")).listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
  });

  const post = (body: unknown) =>
    fetch(`${baseUrl}/api/dogs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const list = async () => (await (await fetch(`${baseUrl}/api/dogs`)).json()) as unknown[];

  it("rejects a missing or blank name and saves nothing", async () => {
    expect((await post({ breed: "Pug" })).status).toBe(400);
    const blank = await post({ name: "   " });
    expect(blank.status).toBe(400);
    expect(await blank.json()).toEqual({ error: "Name is required" });
    expect(await list()).toEqual([]);
  });

  it("rejects a missing or blank breed and saves nothing", async () => {
    for (const breed of [undefined, "", "   "]) {
      const response = await post({ name: "Rex", breed, birth_date: "2022-02-02" });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "Breed is required" });
    }
    expect(await list()).toEqual([]);
  });

  it("rejects a missing or blank birth date and saves nothing", async () => {
    for (const birth_date of [undefined, "", "   "]) {
      const response = await post({ name: "Rex", breed: "Pug", birth_date });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "Birth date is required" });
    }
    expect(await list()).toEqual([]);
  });

  it("rejects a malformed birth date", async () => {
    const response = await post({ name: "Rex", breed: "Pug", birth_date: "yesterday" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Birth date must look like 2020-05-17" });
    expect(await list()).toEqual([]);
  });

  it("rejects a birth date in the future and saves nothing", async () => {
    const response = await post({ name: "Rex", breed: "Pug", birth_date: "2999-01-01" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Birth date can't be in the future" });
    expect(await list()).toEqual([]);
  });

  it("saves a dog and returns it in the list", async () => {
    const response = await post({
      name: " Rex ",
      breed: "Pug",
      birth_date: "2022-02-02",
      description: "",
    });
    expect(response.status).toBe(201);
    const expected = {
      id: 1,
      name: "Rex",
      breed: "Pug",
      birth_date: "2022-02-02",
      description: null,
      photo_path: null,
    };
    expect(await response.json()).toEqual(expected);
    expect(await list()).toEqual([expected]);
  });
});

describe("DELETE /api/dogs/:id", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(() => {
    const db = openDatabase(":memory:");
    const insert = db.prepare("INSERT INTO dogs (name, breed, birth_date) VALUES (?, ?, ?)");
    insert.run("Doomed", "Pug", "2020-01-01");
    insert.run("Keeper", "Beagle", "2021-01-01");
    server = createApp(db).listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
  });

  it("deletes only the requested dog, then 404s on a repeat", async () => {
    const first = await fetch(`${baseUrl}/api/dogs/1`, { method: "DELETE" });
    expect(first.status).toBe(204);

    const names = ((await (await fetch(`${baseUrl}/api/dogs`)).json()) as { name: string }[]).map(
      (d) => d.name,
    );
    expect(names).toEqual(["Keeper"]);

    const again = await fetch(`${baseUrl}/api/dogs/1`, { method: "DELETE" });
    expect(again.status).toBe(404);
    expect(await again.json()).toEqual({ error: "Dog not found" });
  });

  it("returns 404 for a non-numeric id", async () => {
    const response = await fetch(`${baseUrl}/api/dogs/abc`, { method: "DELETE" });
    expect(response.status).toBe(404);
  });
});

describe("dog page", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(() => {
    const db = openDatabase(":memory:");
    db.prepare("INSERT INTO dogs (name, breed, birth_date, description) VALUES (?, ?, ?, ?)").run(
      "Testy",
      "Poodle",
      "2020-01-01",
      "A test dog.",
    );
    server = createApp(db).listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
  });

  it("GET /api/dogs/:id returns one dog", async () => {
    const response = await fetch(`${baseUrl}/api/dogs/1`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: 1, name: "Testy", breed: "Poodle" });
  });

  it("GET /api/dogs/:id returns 404 for a missing or invalid id", async () => {
    expect((await fetch(`${baseUrl}/api/dogs/99`)).status).toBe(404);
    expect((await fetch(`${baseUrl}/api/dogs/abc`)).status).toBe(404);
  });

  it("serves the dog page at /dogs/:id", async () => {
    const response = await fetch(`${baseUrl}/dogs/1`);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Back to all dogs");
  });

  it("serves the page with a 404 status for a dog that doesn't exist", async () => {
    const response = await fetch(`${baseUrl}/dogs/99`);
    expect(response.status).toBe(404);
    expect(await response.text()).toContain("Dog not found");
  });
});

describe("add-dog form", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(() => {
    server = createApp(openDatabase(":memory:")).listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
  });

  // There are no browser tests, so this checks the HTML the browser is given:
  // the browser itself refuses to submit a form while a `required` field is empty.
  it("requires name, breed and birth date", async () => {
    const html = await (await fetch(`${baseUrl}/`)).text();
    const form = html.match(/<form id="add-form"[^>]*>/)?.[0];
    expect(form).toBeDefined();
    expect(form).not.toContain("novalidate");
    for (const field of ["name", "breed", "birth_date"]) {
      expect(html).toMatch(new RegExp(`<input name="${field}"[^>]*\\brequired\\b`));
    }
    expect(html).not.toMatch(/<textarea name="description"[^>]*\brequired\b/);
  });
});
