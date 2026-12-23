import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { addDog, claimDogsWithoutOwner, listDogs, openDatabase } from "../../src/server/db";
import { findOrAddPerson } from "../../src/server/seed-dogs";

// Gives the dogs in an old database to a person, as the first visit does, so they
// can be listed. Returns that person's id.
function claimForSam(db: DatabaseSync): string {
  const samId = findOrAddPerson(db, "sam@example.com");
  claimDogsWithoutOwner(db, samId);
  return samId;
}

const migrationsDir = path.join(import.meta.dirname, "..", "..", "migrations");

describe("002: breed and birth date are required in the database", () => {
  let folder: string;
  let file: string;

  // A throwaway database file for each test, in the system temp folder.
  beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "pawprint-"));
    file = path.join(folder, "test.db");
  });

  afterEach(() => {
    fs.rmSync(folder, { recursive: true, force: true });
  });

  // Builds a database as it was before this ticket: only migration 001 applied,
  // with the given dogs in it. Returns nothing; the file is left closed.
  function createOldDatabase(
    dogs: Array<{
      id: number;
      name: string;
      breed: string | null;
      birth_date: string | null;
      description?: string | null;
      photo_path?: string | null;
    }>,
  ) {
    const db = new DatabaseSync(file);
    db.exec("CREATE TABLE schema_migrations (name TEXT PRIMARY KEY)");
    db.exec(fs.readFileSync(path.join(migrationsDir, "001_create_dogs.sql"), "utf8"));
    db.prepare("INSERT INTO schema_migrations (name) VALUES (?)").run("001_create_dogs.sql");
    const insert = db.prepare(
      "INSERT INTO dogs (id, name, breed, birth_date, description, photo_path) VALUES (?, ?, ?, ?, ?, ?)",
    );
    for (const dog of dogs) {
      insert.run(
        dog.id,
        dog.name,
        dog.breed,
        dog.birth_date,
        dog.description ?? null,
        dog.photo_path ?? null,
      );
    }
    db.close();
  }

  // Reads straight from the file without running any migrations.
  function readRaw<T>(sql: string): T {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      return db.prepare(sql).all() as T;
    } finally {
      db.close();
    }
  }

  it("makes breed and birth date NOT NULL and records the migration", () => {
    const db = openDatabase(":memory:");
    const columns = db.prepare("PRAGMA table_info(dogs)").all() as Array<{
      name: string;
      notnull: number;
    }>;
    const required = Object.fromEntries(columns.map((c) => [c.name, c.notnull === 1]));
    expect(required).toEqual({
      id: false,
      name: true,
      breed: true,
      birth_date: true,
      description: false,
      photo_path: false,
      owner_id: false, // may be empty only for older dogs; see 004 below
    });
    const applied = db.prepare("SELECT name FROM schema_migrations ORDER BY name").all();
    expect(applied.map((row) => row.name)).toEqual([
      "001_create_dogs.sql",
      "002_require_breed_and_birth_date.sql",
      "003_create_sign_in_tables.sql",
      "004_dogs_belong_to_a_person.sql",
    ]);
  });

  it("keeps every existing dog unchanged, ids included", () => {
    const rex = {
      id: 1,
      name: "Rex",
      breed: "Pug",
      birth_date: "2022-02-02",
      description: null,
      photo_path: null,
    };
    const bella = {
      id: 4,
      name: "Bella",
      breed: "Beagle",
      birth_date: "2019-07-01",
      description: "Fast.",
      photo_path: "photos/bella.jpg",
    };
    createOldDatabase([rex, bella]);

    const db = openDatabase(file);
    expect(listDogs(db, claimForSam(db))).toEqual([rex, bella]);
    db.close();
  });

  it("never reuses the id of a dog deleted before the migration", () => {
    createOldDatabase([
      { id: 1, name: "Rex", breed: "Pug", birth_date: "2022-02-02" },
      { id: 2, name: "Bella", breed: "Beagle", birth_date: "2019-07-01" },
    ]);
    // Delete the newest dog in the old database, so the highest id left is 1.
    const old = new DatabaseSync(file);
    old.prepare("DELETE FROM dogs WHERE id = 2").run();
    old.close();

    const db = openDatabase(file);
    const added = addDog(db, claimForSam(db), {
      name: "Max",
      breed: "Boxer",
      birth_date: "2023-03-03",
      description: null,
    });
    expect(added.id).toBe(3);
    db.close();
  });

  it("stops with a clear message, changing nothing, when a dog has no breed", () => {
    createOldDatabase([
      { id: 1, name: "Rex", breed: "Pug", birth_date: "2022-02-02" },
      { id: 7, name: "Luna", breed: null, birth_date: "2020-05-17" },
    ]);

    expect(() => openDatabase(file)).toThrow(
      'Dog "Luna" (id 7) has no breed. Add one, then restart the app.',
    );

    // Nothing changed: same dogs, the old table (breed may be null), 002 not recorded.
    expect(readRaw<unknown[]>("SELECT id, breed FROM dogs ORDER BY id")).toEqual([
      { id: 1, breed: "Pug" },
      { id: 7, breed: null },
    ]);
    expect(readRaw<unknown[]>("SELECT name FROM schema_migrations")).toEqual([
      { name: "001_create_dogs.sql" },
    ]);
    expect(readRaw<unknown[]>("SELECT name FROM sqlite_master WHERE name = 'dogs_new'")).toEqual(
      [],
    );
  });

  it("stops with a clear message when a dog's breed is only spaces", () => {
    createOldDatabase([{ id: 3, name: "Max", breed: "   ", birth_date: "2020-05-17" }]);
    expect(() => openDatabase(file)).toThrow('Dog "Max" (id 3) has no breed.');
  });

  it("stops with a clear message, changing nothing, when a dog has no birth date", () => {
    createOldDatabase([{ id: 2, name: "Bella", breed: "Beagle", birth_date: null }]);

    expect(() => openDatabase(file)).toThrow(
      'Dog "Bella" (id 2) has no birth date. Add one, then restart the app.',
    );
    expect(readRaw<unknown[]>("SELECT name FROM schema_migrations")).toEqual([
      { name: "001_create_dogs.sql" },
    ]);
  });

  it("stops with a clear message when a dog's birth date is empty", () => {
    createOldDatabase([{ id: 5, name: "Coco", breed: "Poodle", birth_date: "" }]);
    expect(() => openDatabase(file)).toThrow('Dog "Coco" (id 5) has no birth date.');
  });

  it("can run again once the dog is fixed", () => {
    createOldDatabase([{ id: 7, name: "Luna", breed: null, birth_date: "2020-05-17" }]);
    expect(() => openDatabase(file)).toThrow();

    const old = new DatabaseSync(file);
    old.prepare("UPDATE dogs SET breed = 'Husky' WHERE id = 7").run();
    old.close();

    const db = openDatabase(file);
    expect(listDogs(db, claimForSam(db))).toMatchObject([{ id: 7, name: "Luna", breed: "Husky" }]);
    db.close();
  });
});

describe("the dogs table refuses a dog without a breed or birth date", () => {
  const db = openDatabase(":memory:");
  const samId = findOrAddPerson(db, "sam@example.com");
  const insert = db.prepare(
    "INSERT INTO dogs (owner_id, name, breed, birth_date) VALUES (?, ?, ?, ?)",
  );

  it.each([null, "", "   "])("refuses breed %j", (breed) => {
    expect(() => insert.run(samId, "Rex", breed, "2022-02-02")).toThrow(/constraint failed/);
  });

  it.each([null, "", "   "])("refuses birth date %j", (birthDate) => {
    expect(() => insert.run(samId, "Rex", "Pug", birthDate)).toThrow(/constraint failed/);
  });

  it("still accepts a complete dog", () => {
    expect(() => insert.run(samId, "Rex", "Pug", "2022-02-02")).not.toThrow();
    expect(listDogs(db, samId)).toHaveLength(1);
  });
});

describe("004: every dog has an owner", () => {
  const db = openDatabase(":memory:");
  const samId = findOrAddPerson(db, "sam@example.com");
  const insert = db.prepare(
    "INSERT INTO dogs (owner_id, name, breed, birth_date) VALUES (?, 'Rex', 'Pug', '2022-02-02')",
  );

  it("refuses a new dog without an owner, or with one who doesn't exist", () => {
    expect(() => insert.run(null)).toThrow("A dog must have an owner");
    expect(() => insert.run("nobody")).toThrow(/constraint failed/);
  });

  it("refuses to delete a person who still has dogs", () => {
    insert.run(samId);
    expect(() => db.prepare('DELETE FROM "user" WHERE id = ?').run(samId)).toThrow(
      /constraint failed/,
    );
  });
});
