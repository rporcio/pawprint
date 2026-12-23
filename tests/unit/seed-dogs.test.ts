import { beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { addDog, listDogs, openDatabase } from "../../src/server/db";
import { fakePerson, findOrAddPerson, seedDogs } from "../../src/server/seed-dogs";

let db: DatabaseSync;

beforeEach(() => {
  db = openDatabase(":memory:");
});

const dogNames = (email: string) => listDogs(db, findOrAddPerson(db, email)).map((dog) => dog.name);
const count = (table: string) =>
  Number(db.prepare(`SELECT count(*) AS n FROM "${table}"`).get()?.n);

describe("seedDogs", () => {
  it("gives the fake dogs to a fake person", () => {
    seedDogs(db);
    expect(dogNames(fakePerson)).toEqual(["Biscuit", "Pepper"]);
  });

  it("gives them to the email passed to it instead", () => {
    seedDogs(db, "alex@example.com");
    expect(dogNames("alex@example.com")).toEqual(["Biscuit", "Pepper"]);
    expect(count("user")).toBe(1);
  });

  it("replaces every dog, and running it again adds no copies", () => {
    addDog(db, findOrAddPerson(db, "alex@example.com"), {
      name: "Rex",
      breed: "Pug",
      birth_date: "2022-02-02",
      description: null,
    });
    seedDogs(db);
    seedDogs(db);
    expect(count("dogs")).toBe(2);
    expect(count("user")).toBe(2);
    expect(dogNames(fakePerson)).toEqual(["Biscuit", "Pepper"]);
  });

  it("refuses something that isn't an email, and changes nothing", () => {
    seedDogs(db);
    expect(() => seedDogs(db, "alex")).toThrow('"alex" is not an email address');
    expect(count("user")).toBe(1);
    expect(dogNames(fakePerson)).toEqual(["Biscuit", "Pepper"]);
  });
});
