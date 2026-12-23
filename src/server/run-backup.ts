import { backUpDatabase } from "./backup";
import { backupDir, databasePath } from "./config";

console.log(`Saved a copy of the database as ${backUpDatabase(databasePath, backupDir)}`);
