import { testDatabasePath } from "./test-database";
import { openDatabase } from "../../src/server/db";

// Fake dogs every UI test starts with.
export const biscuit = {
  name: "Biscuit",
  breed: "Beagle",
  birth_date: "2019-04-12",
  description: "Loves long walks and stealing socks.",
};
export const pepper = {
  name: "Pepper",
  breed: "Border Collie",
  birth_date: "2021-09-30",
  description: "Herds anything that moves.",
};

// Replaces every dog in the test database with the given ones. The app server
// has the same file open; SQLite lets both use it safely.
export function resetDogs(dogs = [biscuit, pepper]): void {
  const db = openDatabase(testDatabasePath);
  try {
    db.exec("DELETE FROM dogs");
    const insert = db.prepare(
      "INSERT INTO dogs (name, breed, birth_date, description) VALUES (?, ?, ?, ?)",
    );
    for (const dog of dogs) insert.run(dog.name, dog.breed, dog.birth_date, dog.description);
  } finally {
    db.close();
  }
}

// How many dogs are saved, read straight from the test database.
export function countDogs(): number {
  const db = openDatabase(testDatabasePath);
  try {
    return Number(db.prepare("SELECT count(*) AS n FROM dogs").get()?.n);
  } finally {
    db.close();
  }
}
