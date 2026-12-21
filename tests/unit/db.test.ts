import { beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { addDog, deleteDog, getDog, listDogs, openDatabase } from "../../src/server/db";

describe("dog database functions", () => {
  let db: DatabaseSync;

  // A fresh in-memory database for each test, so tests don't affect each other.
  beforeEach(() => {
    db = openDatabase(":memory:");
  });

  const rex = { name: "Rex", breed: "Pug", birth_date: "2022-02-02", description: null };
  const bella = { name: "Bella", breed: "Beagle", birth_date: "2019-07-01", description: "Fast." };

  it("addDog saves a dog and returns it with its new id", () => {
    expect(addDog(db, rex)).toEqual({ id: 1, ...rex, photo_path: null });
    expect(addDog(db, bella)).toEqual({ id: 2, ...bella, photo_path: null });
  });

  it("listDogs returns nothing for an empty database", () => {
    expect(listDogs(db)).toEqual([]);
  });

  it("listDogs returns every dog in the order they were added", () => {
    addDog(db, rex);
    addDog(db, bella);
    expect(listDogs(db).map((dog) => dog.name)).toEqual(["Rex", "Bella"]);
  });

  it("getDog finds a dog by id, or gives undefined", () => {
    const saved = addDog(db, rex);
    expect(getDog(db, saved.id)).toEqual(saved);
    expect(getDog(db, 99)).toBeUndefined();
    expect(getDog(db, NaN)).toBeUndefined();
  });

  it("deleteDog removes only that dog and says whether it existed", () => {
    const first = addDog(db, rex);
    addDog(db, bella);
    expect(deleteDog(db, first.id)).toBe(true);
    expect(listDogs(db).map((dog) => dog.name)).toEqual(["Bella"]);
    expect(deleteDog(db, first.id)).toBe(false);
    expect(deleteDog(db, NaN)).toBe(false);
  });
});

describe("openDatabase", () => {
  it("creates a database file, and reopening it keeps the data and skips applied migrations", () => {
    // A throwaway folder (inside the system temp folder) that doesn't exist yet.
    const folder = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pawprint-")), "nested");
    const file = path.join(folder, "test.db");
    try {
      const first = openDatabase(file);
      addDog(first, { name: "Rex", breed: "Pug", birth_date: "2022-02-02", description: null });
      first.close();

      const again = openDatabase(file);
      expect(listDogs(again).map((dog) => dog.name)).toEqual(["Rex"]);
      again.close();
    } finally {
      fs.rmSync(path.dirname(folder), { recursive: true, force: true });
    }
  });
});
