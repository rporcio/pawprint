import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { listDogs, openDatabase } from "../../src/server/db";
import { findOrAddPerson, seedDogs } from "../../src/server/seed-dogs";
import { alex, sam, startTestApp } from "./test-app";

let db: DatabaseSync;
let app: Awaited<ReturnType<typeof startTestApp>>;

beforeEach(async () => {
  db = openDatabase(":memory:");
  app = await startTestApp(db, { allowedEmails: [sam, alex] });
});

afterEach(() => {
  app.server.close();
});

const rex = { name: "Rex", breed: "Pug", birth_date: "2022-02-02", description: null };
const bella = { name: "Bella", breed: "Beagle", birth_date: "2019-07-01", description: "Fast." };

// Sends a request as the person this cookie belongs to.
const send = (cookie: string, method: string, url: string, body?: unknown) =>
  fetch(app.baseUrl + url, {
    method,
    headers: { "Content-Type": "application/json", cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

async function dogNames(cookie: string): Promise<string[]> {
  const dogs = (await (await send(cookie, "GET", "/api/dogs")).json()) as { name: string }[];
  return dogs.map((dog) => dog.name);
}

describe("two people with a dog each", () => {
  let people: { cookie: string; dog: { id: number } }[];

  beforeEach(async () => {
    people = [];
    for (const [email, dog] of [
      [sam, rex],
      [alex, bella],
    ] as const) {
      const cookie = await app.signIn(email);
      const response = await send(cookie, "POST", "/api/dogs", dog);
      expect(response.status).toBe(201);
      people.push({ cookie, dog: (await response.json()) as { id: number } });
    }
  });

  it("each lists and opens only their own", async () => {
    expect(await dogNames(people[0].cookie)).toEqual(["Rex"]);
    expect(await dogNames(people[1].cookie)).toEqual(["Bella"]);
    for (const { cookie, dog } of people) {
      expect((await send(cookie, "GET", `/api/dogs/${dog.id}`)).status).toBe(200);
      expect((await send(cookie, "GET", `/dogs/${dog.id}`)).status).toBe(200);
    }
  });

  it.each([
    ["GET", "/api/dogs/", undefined],
    ["PUT", "/api/dogs/", { ...rex, name: "Stolen" }],
    ["PUT", "/api/dogs/", {}], // invalid details must not give the dog away either
    ["DELETE", "/api/dogs/", undefined],
    ["GET", "/dogs/", undefined],
  ])("%s %s with the other's dog answers as if it didn't exist", async (method, url, body) => {
    for (const [me, other] of [people, [...people].reverse()]) {
      const theirs = await send(me.cookie, method, url + other.dog.id, body);
      const missing = await send(me.cookie, method, `${url}999`, body);
      expect(theirs.status).toBe(404);
      expect(missing.status).toBe(404);
      expect(await theirs.text()).toBe(await missing.text());

      // The dog is still there, unchanged.
      const dog = await send(other.cookie, "GET", `/api/dogs/${other.dog.id}`);
      expect(await dog.json()).toEqual(other.dog);
    }
  });

  it("an owner sent in the request is ignored, when adding and when editing", async () => {
    const [{ cookie, dog }, { cookie: alexCookie }] = people;
    const owner_id = findOrAddPerson(db, alex);
    const forAlex = { ...rex, name: "Max", owner_id, ownerId: owner_id, userId: owner_id };
    expect((await send(cookie, "POST", "/api/dogs", forAlex)).status).toBe(201);
    expect((await send(cookie, "PUT", `/api/dogs/${dog.id}`, forAlex)).status).toBe(200);
    expect(await dogNames(cookie)).toEqual(["Max", "Max"]);
    expect(await dogNames(alexCookie)).toEqual(["Bella"]);
  });
});

describe("dogs from before dogs had owners", () => {
  // Puts the database back to how it was before migration 004, adds two dogs, and
  // then applies the real migration again.
  beforeEach(() => {
    db.exec(`
      DROP TRIGGER dogs_need_an_owner;
      DROP INDEX dogs_owner_id_idx;
      ALTER TABLE dogs DROP COLUMN owner_id;
      INSERT INTO dogs (name, breed, birth_date) VALUES
        ('Rex', 'Pug', '2022-02-02'), ('Bella', 'Beagle', '2019-07-01');
    `);
    const file = "../../migrations/004_dogs_belong_to_a_person.sql";
    db.exec(fs.readFileSync(path.join(import.meta.dirname, file), "utf8"));
  });

  const withoutOwner = () =>
    Number(db.prepare("SELECT count(*) AS n FROM dogs WHERE owner_id IS NULL").get()?.n);

  it("all go to the first person who signs in, and none to the second", async () => {
    const first = await app.signIn(alex);
    expect(await dogNames(first)).toEqual(["Rex", "Bella"]);
    const second = await app.signIn(sam);
    expect(await dogNames(second)).toEqual([]);
    expect(await dogNames(first)).toEqual(["Rex", "Bella"]);
  });

  it("go to someone who was already signed in before the change", async () => {
    // Signing in alone hands out nothing; the next page or request does.
    const cookie = await app.signIn(sam);
    expect(withoutOwner()).toBe(2);
    expect(await dogNames(cookie)).toEqual(["Rex", "Bella"]);
  });

  it("never go to someone who isn't on the allowed list any more", async () => {
    const removed = await app.signIn(sam);
    app.server.close();
    app = await startTestApp(db, { allowedEmails: [alex] });
    expect((await send(removed, "GET", "/api/dogs")).status).toBe(401);
    expect(withoutOwner()).toBe(2);
    expect(await dogNames(await app.signIn(alex))).toEqual(["Rex", "Bella"]);
  });
});

describe("seeded dogs", () => {
  it("are there when the person they were given to signs in", async () => {
    seedDogs(db, " Alex@Example.com ");
    expect(await dogNames(await app.signIn(alex))).toEqual(["Biscuit", "Pepper"]);
    expect(await dogNames(await app.signIn(sam))).toEqual([]);
    // Signing in found the seeded person instead of adding another.
    expect(listDogs(db, findOrAddPerson(db, alex))).toHaveLength(2);
    expect(db.prepare('SELECT count(*) AS n FROM "user"').get()?.n).toBe(2);
  });
});
