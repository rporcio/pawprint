import { databasePath } from "./config";
import { openDatabase } from "./db";
import { fakePerson, seedDogs } from "./seed-dogs";

// `npm run seed` gives the fake dogs to a fake person;
// `npm run seed -- you@example.com` gives them to that email.
const email = process.argv[2] ?? fakePerson;

seedDogs(openDatabase(databasePath), email);

console.log(`Replaced all dogs in ${databasePath} with fake ones that belong to ${email}`);
