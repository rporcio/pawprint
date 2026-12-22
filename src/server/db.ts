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

export function listDogs(db: DatabaseSync): Dog[] {
  const rows = db
    .prepare("SELECT id, name, breed, birth_date, description, photo_path FROM dogs ORDER BY id")
    .all();
  // SQLite returns generic rows; we know their shape from the query above.
  return rows as unknown as Dog[];
}

export type NewDog = {
  name: string;
  breed: string;
  birth_date: string;
  description: string | null;
};

export function addDog(db: DatabaseSync, dog: NewDog): Dog {
  const result = db
    .prepare("INSERT INTO dogs (name, breed, birth_date, description) VALUES (?, ?, ?, ?)")
    .run(dog.name, dog.breed, dog.birth_date, dog.description);
  const row = db
    .prepare("SELECT id, name, breed, birth_date, description, photo_path FROM dogs WHERE id = ?")
    .get(Number(result.lastInsertRowid));
  return row as unknown as Dog;
}

// Replaces a dog's details; its id and photo stay the same. Returns the updated
// dog, or undefined if no dog with that id exists.
export function updateDog(db: DatabaseSync, id: number, dog: NewDog): Dog | undefined {
  db.prepare(
    "UPDATE dogs SET name = ?, breed = ?, birth_date = ?, description = ? WHERE id = ?",
  ).run(dog.name, dog.breed, dog.birth_date, dog.description, id);
  return getDog(db, id);
}

// Removes a dog. Returns false if no dog with that id exists.
export function deleteDog(db: DatabaseSync, id: number): boolean {
  const result = db.prepare("DELETE FROM dogs WHERE id = ?").run(id);
  return Number(result.changes) > 0;
}

// Looks up one dog. Returns undefined if no dog with that id exists.
export function getDog(db: DatabaseSync, id: number): Dog | undefined {
  const row = db
    .prepare("SELECT id, name, breed, birth_date, description, photo_path FROM dogs WHERE id = ?")
    .get(id);
  return row as unknown as Dog | undefined;
}
