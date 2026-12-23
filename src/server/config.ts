import path from "node:path";

// Where the database file lives. Normally the real one in data/ (which is
// gitignored); set the DATABASE_PATH environment variable to use another file,
// as the UI tests do so they never touch real data.
export const databasePath =
  process.env.DATABASE_PATH ?? path.join(import.meta.dirname, "..", "..", "data", "pawprint.db");

export const port = Number(process.env.PORT ?? 3000);

// Where `npm run backup` puts its copies of the database.
export const backupDir =
  process.env.BACKUP_DIR ?? path.join(import.meta.dirname, "..", "..", "data", "backups");
