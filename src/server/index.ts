import { createApp } from "./app";
import { databasePath, port } from "./config";
import { openDatabase } from "./db";

const db = openDatabase(databasePath);
const app = createApp(db);

app.listen(port, () => {
  console.log(`Pawprint is running at http://localhost:${port}`);
});
