import { createApp } from "./app";
import { databasePath, port } from "./config";
import { openDatabase } from "./db";
import { createSendEmail } from "./email";
import { readSettings } from "./settings";

const settings = readSettings(process.env, port);
const db = openDatabase(databasePath);
const app = createApp(db, settings, createSendEmail(settings));

app.listen(port, () => {
  console.log(`Pawprint is running at ${settings.url}`);
  if (settings.allowedEmails.length === 0) {
    console.log("Nobody can sign in yet: copy .env.example to .env and put your email in it.");
  }
});
