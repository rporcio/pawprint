import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

export type Dog = {
  id: number;
  name: string;
  breed: string;
  birth_date: string;
  description: string | null;
  photo_path: string | null;
};

const migrationsDir = path.join(import.meta.dirname, "..", "..", "migrations");

// Opens (or creates) the SQLite database and brings its schema up to date.
// Pass ":memory:" for a throwaway database, which is what the tests use.
export function openDatabase(filePath: string): DatabaseSync {
  if (filePath !== ":memory:") {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
  }
  const db = new DatabaseSync(filePath);
  runMigrations(db);
  return db;
}

// Applies every .sql file in migrations/ that hasn't been applied yet,
// in filename order, and records each one in the schema_migrations table.
function runMigrations(db: DatabaseSync): void {
  db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)");

  const applied = new Set(
    db
      .prepare("SELECT name FROM schema_migrations")
      .all()
      .map((row) => String(row.name)),
  );
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    db.exec("BEGIN");
    try {
      db.exec(sql);
      db.prepare("INSERT INTO schema_migrations (name) VALUES (?)").run(file);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}

// Dogs from before dogs had owners go to the given person. Every newer dog has an
// owner, so this does something only the first time.
export function claimDogsWithoutOwner(db: DatabaseSync, ownerId: string): void {
  db.prepare("UPDATE dogs SET owner_id = ? WHERE owner_id IS NULL").run(ownerId);
}

// Everything below works only on the dogs of the given owner. Someone else's dog
// is treated exactly like a dog that doesn't exist.

export function listDogs(db: DatabaseSync, ownerId: string): Dog[] {
  const rows = db
    .prepare(
      "SELECT id, name, breed, birth_date, description, photo_path FROM dogs WHERE owner_id = ? ORDER BY id",
    )
    .all(ownerId);
  // SQLite returns generic rows; we know their shape from the query above.
  return rows as unknown as Dog[];
}

export type NewDog = {
  name: string;
  breed: string;
  birth_date: string;
  description: string | null;
};

export function addDog(db: DatabaseSync, ownerId: string, dog: NewDog): Dog {
  const result = db
    .prepare(
      "INSERT INTO dogs (owner_id, name, breed, birth_date, description) VALUES (?, ?, ?, ?, ?)",
    )
    .run(ownerId, dog.name, dog.breed, dog.birth_date, dog.description);
  return getDog(db, ownerId, Number(result.lastInsertRowid)) as Dog;
}

// Replaces a dog's details; its id, owner and photo stay the same. Returns the
// updated dog, or undefined if this owner has no dog with that id.
export function updateDog(
  db: DatabaseSync,
  ownerId: string,
  id: number,
  dog: NewDog,
): Dog | undefined {
  db.prepare(
    "UPDATE dogs SET name = ?, breed = ?, birth_date = ?, description = ? WHERE id = ? AND owner_id = ?",
  ).run(dog.name, dog.breed, dog.birth_date, dog.description, id, ownerId);
  return getDog(db, ownerId, id);
}

// Removes a dog. Returns false if this owner has no dog with that id.
export function deleteDog(db: DatabaseSync, ownerId: string, id: number): boolean {
  const result = db.prepare("DELETE FROM dogs WHERE id = ? AND owner_id = ?").run(id, ownerId);
  return Number(result.changes) > 0;
}

// Looks up one dog. Returns undefined if this owner has no dog with that id.
export function getDog(db: DatabaseSync, ownerId: string, id: number): Dog | undefined {
  const row = db
    .prepare(
      "SELECT id, name, breed, birth_date, description, photo_path FROM dogs WHERE id = ? AND owner_id = ?",
    )
    .get(id, ownerId);
  return row as unknown as Dog | undefined;
}
