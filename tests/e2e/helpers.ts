import { testDatabasePath, testSignIn } from "./test-database";
import { createAuth } from "../../src/server/auth";
import { addDog, openDatabase } from "../../src/server/db";
import { findOrAddPerson } from "../../src/server/seed-dogs";

// Two made-up people. Most tests are signed in as Sam.
export const [sam, alex] = testSignIn.allowedEmails;

// Fake dogs every UI test starts with.
export const biscuit = {
  name: "Biscuit",
  breed: "Beagle",
  birth_date: "2019-04-12",
  description: "Loves long walks and stealing socks.",
};
export const pepper = {
  name: "Pepper",
  breed: "Border Collie",
  birth_date: "2021-09-30",
  description: "Herds anything that moves.",
};

// Replaces every dog in the test database with the given ones, which belong to
// Sam. The app server has the same file open; SQLite lets both use it safely.
export function resetDogs(dogs = [biscuit, pepper]): void {
  const db = openDatabase(testDatabasePath);
  try {
    db.exec("DELETE FROM dogs");
    const samId = findOrAddPerson(db, sam);
    for (const dog of dogs) addDog(db, samId, dog);
  } finally {
    db.close();
  }
}

// How many dogs are saved, read straight from the test database.
export function countDogs(): number {
  const db = openDatabase(testDatabasePath);
  try {
    return Number(db.prepare("SELECT count(*) AS n FROM dogs").get()?.n);
  } finally {
    db.close();
  }
}

// Makes a sign-in link like the one in the email. The app only prints its emails
// in the terminal, so this makes one directly in the test database instead.
export async function makeSignInLink(email = sam): Promise<string> {
  const db = openDatabase(testDatabasePath);
  try {
    let link = "";
    const auth = createAuth(db, testSignIn, async (message) => {
      link = message.text.match(/http\S+/)?.[0] ?? "";
    });
    await auth.api.signInMagicLink({
      body: { email },
      headers: new Headers(),
    });
    return link;
  } finally {
    db.close();
  }
}

// Makes every link that hasn't been used yet too old.
export function expireSignInLinks(): void {
  const db = openDatabase(testDatabasePath);
  try {
    db.exec("UPDATE verification SET expiresAt = '2020-01-01T00:00:00.000Z'");
  } finally {
    db.close();
  }
}
