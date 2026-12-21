import path from "node:path";

// Where the real (non-test) database file lives. The data/ folder is gitignored.
export const databasePath = path.join(import.meta.dirname, "..", "..", "data", "pawprint.db");

export const port = Number(process.env.PORT ?? 3000);
