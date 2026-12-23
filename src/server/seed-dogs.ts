import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { addDog } from "./db";
import { cleanEmail } from "./settings";

export const fakePerson = "sam@example.com";

// Fake data only.
const fakeDogs = [
  {
    name: "Biscuit",
    breed: "Beagle",
    birth_date: "2019-04-12",
    description: "Loves long walks and stealing socks.",
  },
  {
    name: "Pepper",
    breed: "Border Collie",
    birth_date: "2021-09-30",
    description: "Herds anything that moves, including the vacuum cleaner.",
  },
];

// Replaces every dog in the database with the fake ones, and gives them to the
// person with this email.
export function seedDogs(db: DatabaseSync, email = fakePerson): void {
  if (!email.includes("@")) throw new Error(`"${email}" is not an email address`);
  const ownerId = findOrAddPerson(db, email);
  db.exec("DELETE FROM dogs");
  for (const dog of fakeDogs) addDog(db, ownerId, dog);
}

// The id of the person with this email. Someone who has never signed in is added;
// signing in with the same email later finds this person again.
export function findOrAddPerson(db: DatabaseSync, email: string): string {
  const address = cleanEmail(email);
  const person = db.prepare('SELECT id FROM "user" WHERE email = ?').get(address);
  if (person) return String(person.id);

  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt)
     VALUES (?, '', ?, 0, ?, ?)`,
  ).run(id, address, now, now);
  return id;
}
