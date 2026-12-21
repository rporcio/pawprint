import { databasePath } from "./config";
import { openDatabase } from "./db";

// Fake data only. Running the seed again replaces these dogs rather than duplicating them.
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

const db = openDatabase(databasePath);

db.exec("DELETE FROM dogs");
const insert = db.prepare(
  "INSERT INTO dogs (name, breed, birth_date, description, photo_path) VALUES (?, ?, ?, ?, NULL)",
);
for (const dog of fakeDogs) {
  insert.run(dog.name, dog.breed, dog.birth_date, dog.description);
}

console.log(`Seeded ${fakeDogs.length} dogs into ${databasePath}`);
