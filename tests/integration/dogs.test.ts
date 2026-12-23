import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Server } from "node:http";
import { openDatabase } from "../../src/server/db";
import { findOrAddPerson } from "../../src/server/seed-dogs";
import { sam, startSignedIn } from "./test-app";

type Fetch = Awaited<ReturnType<typeof startSignedIn>>["fetch"];

describe("GET /api/dogs", () => {
  let server: Server;
  let baseUrl: string;
  let fetch: Fetch; // sends the sign-in cookie along

  beforeAll(async () => {
    // A fresh in-memory database, so the test never touches the real data file.
    const db = openDatabase(":memory:");
    db.prepare(
      "INSERT INTO dogs (owner_id, name, breed, birth_date, description, photo_path) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(findOrAddPerson(db, sam), "Testy", "Poodle", "2020-01-01", "A test dog.", null);

    ({ server, baseUrl, fetch } = await startSignedIn(db));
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
  let fetch: Fetch; // sends the sign-in cookie along

  beforeAll(async () => {
    ({ server, baseUrl, fetch } = await startSignedIn(openDatabase(":memory:")));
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
    expect(await blank.json()).toEqual({ error: "Name is required", code: "name_required" });
    expect(await list()).toEqual([]);
  });

  it("rejects a missing or blank breed and saves nothing", async () => {
    for (const breed of [undefined, "", "   "]) {
      const response = await post({ name: "Rex", breed, birth_date: "2022-02-02" });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "Breed is required", code: "breed_required" });
    }
    expect(await list()).toEqual([]);
  });

  it("rejects a missing or blank birth date and saves nothing", async () => {
    for (const birth_date of [undefined, "", "   "]) {
      const response = await post({ name: "Rex", breed: "Pug", birth_date });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "Birth date is required",
        code: "birth_date_required",
      });
    }
    expect(await list()).toEqual([]);
  });

  it("rejects a malformed birth date", async () => {
    const response = await post({ name: "Rex", breed: "Pug", birth_date: "yesterday" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Birth date must look like 2020-05-17",
      code: "birth_date_format",
    });
    expect(await list()).toEqual([]);
  });

  it("rejects a birth date that doesn't exist and saves nothing", async () => {
    const response = await post({ name: "Rex", breed: "Pug", birth_date: "2022-02-31" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Birth date must be a real date",
      code: "birth_date_not_real",
    });
    expect(await list()).toEqual([]);
  });

  it("rejects a birth date in the future and saves nothing", async () => {
    const response = await post({ name: "Rex", breed: "Pug", birth_date: "2999-01-01" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Birth date can't be in the future",
      code: "birth_date_in_future",
    });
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

describe("PUT /api/dogs/:id", () => {
  let server: Server;
  let baseUrl: string;
  let fetch: Fetch; // sends the sign-in cookie along

  const testy = {
    id: 1,
    name: "Testy",
    breed: "Poodle",
    birth_date: "2020-01-01",
    description: "A test dog.",
    photo_path: "testy.jpg",
  };

  // A fresh database for each test, so one test's edits don't affect another.
  beforeEach(async () => {
    const db = openDatabase(":memory:");
    db.prepare(
      "INSERT INTO dogs (owner_id, name, breed, birth_date, description, photo_path) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      findOrAddPerson(db, sam),
      testy.name,
      testy.breed,
      testy.birth_date,
      testy.description,
      testy.photo_path,
    );
    ({ server, baseUrl, fetch } = await startSignedIn(db));
  });

  afterEach(() => {
    server.close();
  });

  const put = (id: string, body: unknown) =>
    fetch(`${baseUrl}/api/dogs/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const list = async () => (await (await fetch(`${baseUrl}/api/dogs`)).json()) as unknown[];

  const valid = { name: "Rex", breed: "Pug", birth_date: "2022-02-02", description: "Edited." };

  it("updates the dog, returns it, and keeps its id and photo", async () => {
    const response = await put("1", { ...valid, name: " Rex " });
    expect(response.status).toBe(200);
    const expected = { ...testy, ...valid };
    expect(await response.json()).toEqual(expected);
    expect(await list()).toEqual([expected]);
  });

  it("clears the description when it's empty or left out", async () => {
    for (const description of ["", undefined]) {
      await put("1", valid);
      const response = await put("1", { ...valid, description });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ description: null });
    }
  });

  const notText = "Breed, birth date and description must be text";
  it.each([
    [{ name: undefined }, "Name is required", "name_required"],
    [{ name: "   " }, "Name is required", "name_required"],
    [{ breed: undefined }, "Breed is required", "breed_required"],
    [{ breed: "   " }, "Breed is required", "breed_required"],
    [{ birth_date: undefined }, "Birth date is required", "birth_date_required"],
    [{ birth_date: "   " }, "Birth date is required", "birth_date_required"],
    [{ birth_date: "yesterday" }, "Birth date must look like 2020-05-17", "birth_date_format"],
    [{ birth_date: "2022-02-31" }, "Birth date must be a real date", "birth_date_not_real"],
    [{ birth_date: "2999-01-01" }, "Birth date can't be in the future", "birth_date_in_future"],
    [{ breed: 5 }, notText, "details_not_text"],
    [{ birth_date: 20220202 }, notText, "details_not_text"],
    [{ description: ["a"] }, notText, "details_not_text"],
  ])("rejects %j and changes nothing", async (broken, error, code) => {
    const response = await put("1", { ...valid, ...broken });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error, code });
    expect(await list()).toEqual([testy]);
  });

  it("returns 404 for a missing or invalid id, even with invalid details", async () => {
    for (const id of ["99", "abc"]) {
      for (const body of [valid, {}]) {
        const response = await put(id, body);
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ error: "Dog not found", code: "dog_not_found" });
      }
    }
    expect(await list()).toEqual([testy]);
  });
});

describe("DELETE /api/dogs/:id", () => {
  let server: Server;
  let baseUrl: string;
  let fetch: Fetch; // sends the sign-in cookie along

  beforeAll(async () => {
    const db = openDatabase(":memory:");
    const owner = findOrAddPerson(db, sam);
    const insert = db.prepare(
      "INSERT INTO dogs (owner_id, name, breed, birth_date) VALUES (?, ?, ?, ?)",
    );
    insert.run(owner, "Doomed", "Pug", "2020-01-01");
    insert.run(owner, "Keeper", "Beagle", "2021-01-01");
    ({ server, baseUrl, fetch } = await startSignedIn(db));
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
    expect(await again.json()).toEqual({ error: "Dog not found", code: "dog_not_found" });
  });

  it("returns 404 for a non-numeric id", async () => {
    const response = await fetch(`${baseUrl}/api/dogs/abc`, { method: "DELETE" });
    expect(response.status).toBe(404);
  });
});

describe("dog page", () => {
  let server: Server;
  let baseUrl: string;
  let fetch: Fetch; // sends the sign-in cookie along

  beforeAll(async () => {
    const db = openDatabase(":memory:");
    db.prepare(
      "INSERT INTO dogs (owner_id, name, breed, birth_date, description) VALUES (?, ?, ?, ?, ?)",
    ).run(findOrAddPerson(db, sam), "Testy", "Poodle", "2020-01-01", "A test dog.");
    ({ server, baseUrl, fetch } = await startSignedIn(db));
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
    const missing = await fetch(`${baseUrl}/api/dogs/99`);
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ error: "Dog not found", code: "dog_not_found" });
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
    // The page itself says "Dog not found"; tests/e2e/ checks that in a browser.
    expect(await response.text()).toContain("Back to all dogs");
  });
});

describe("add-dog form", () => {
  let server: Server;
  let baseUrl: string;
  let fetch: Fetch; // sends the sign-in cookie along

  beforeAll(async () => {
    ({ server, baseUrl, fetch } = await startSignedIn(openDatabase(":memory:")));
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
