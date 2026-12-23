import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const keepDays = 14;

// Saves a complete copy of the database in the backup folder and returns where it
// is. Safe while Pawprint is running. Afterwards, removes copies older than 14
// days; if making the new copy fails, the old ones all stay.
export function backUpDatabase(databasePath: string, backupDir: string, now = new Date()): string {
  fs.mkdirSync(backupDir, { recursive: true });
  const backupPath = path.join(backupDir, backupName(now));

  const db = new DatabaseSync(databasePath, { readOnly: true });
  try {
    db.prepare("VACUUM INTO ?").run(backupPath);
  } finally {
    db.close();
  }

  // The names contain the time, so sorting by name is sorting by age.
  const oldestToKeep = backupName(new Date(now.getTime() - keepDays * 24 * 60 * 60 * 1000));
  for (const name of fs.readdirSync(backupDir)) {
    if (/^pawprint-.*\.db$/.test(name) && name < oldestToKeep) {
      fs.rmSync(path.join(backupDir, name));
    }
  }
  return backupPath;
}

// For example pawprint-2026-12-23T02-00-00.db
function backupName(time: Date): string {
  return `pawprint-${time.toISOString().slice(0, 19).replaceAll(":", "-")}.db`;
}
