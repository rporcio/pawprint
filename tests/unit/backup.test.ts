import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { backUpDatabase } from "../../src/server/backup";
import { addDog, listDogs, openDatabase } from "../../src/server/db";
import { findOrAddPerson } from "../../src/server/seed-dogs";

let folder: string;
let databasePath: string;
let backupDir: string;
let db: DatabaseSync;

beforeEach(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "pawprint-backup-"));
  databasePath = path.join(folder, "pawprint.db");
  backupDir = path.join(folder, "backups");
  db = openDatabase(databasePath);
});

afterEach(() => {
  db.close();
  fs.rmSync(folder, { recursive: true });
});

describe("backing up the database", () => {
  it("makes a copy that opens as a working database with the same dogs", () => {
    const samId = findOrAddPerson(db, "sam@example.com");
    addDog(db, samId, { name: "Rex", breed: "Pug", birth_date: "2022-02-02", description: null });

    // The database is still open here, as it is when Pawprint is running.
    const backupPath = backUpDatabase(databasePath, backupDir, new Date("2026-03-20T02:00:00Z"));
    addDog(db, samId, { name: "Bo", breed: "Pug", birth_date: "2022-02-02", description: null });

    expect(path.basename(backupPath)).toBe("pawprint-2026-03-20T02-00-00.db");
    const copy = openDatabase(backupPath);
    expect(listDogs(copy, samId).map((dog) => dog.name)).toEqual(["Rex"]);
    copy.close();
  });

  it("removes only its own copies older than 14 days", () => {
    fs.mkdirSync(backupDir);
    fs.writeFileSync(path.join(backupDir, "notes.txt"), "");
    for (const day of ["05", "06", "07"]) {
      backUpDatabase(databasePath, backupDir, new Date(`2026-03-${day}T02:00:00Z`));
    }
    backUpDatabase(databasePath, backupDir, new Date("2026-03-20T02:00:00Z"));

    expect(fs.readdirSync(backupDir).sort()).toEqual([
      "notes.txt",
      "pawprint-2026-03-06T02-00-00.db",
      "pawprint-2026-03-07T02-00-00.db",
      "pawprint-2026-03-20T02-00-00.db",
    ]);
  });

  it("keeps the old copies when there is no database to copy", () => {
    backUpDatabase(databasePath, backupDir, new Date("2026-03-01T02:00:00Z"));
    const missing = path.join(folder, "missing.db");

    expect(() => backUpDatabase(missing, backupDir, new Date("2026-03-20T02:00:00Z"))).toThrow();
    expect(fs.readdirSync(backupDir)).toEqual(["pawprint-2026-03-01T02-00-00.db"]);
  });
});
