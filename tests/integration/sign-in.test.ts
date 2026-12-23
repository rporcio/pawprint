import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { addDog, listDogs, openDatabase } from "../../src/server/db";
import { findOrAddPerson } from "../../src/server/seed-dogs";
import type { Settings } from "../../src/server/settings";
import { sam, startTestApp } from "./test-app";

let db: DatabaseSync;
let app: Awaited<ReturnType<typeof startTestApp>>;

beforeEach(async () => {
  db = openDatabase(":memory:");
  app = await startTestApp(db);
});

afterEach(() => {
  app.server.close();
  vi.restoreAllMocks();
});

// Restarts the app with other settings but the same database.
async function restart(changes: Partial<Settings>) {
  app.server.close();
  app = await startTestApp(db, changes);
}

const dogsStatus = async (cookie: string) =>
  (await fetch(`${app.baseUrl}/api/dogs`, { headers: { cookie } })).status;
const count = (table: string) =>
  Number(db.prepare(`SELECT count(*) AS n FROM "${table}"`).get()?.n);

async function expectBadLink(response: Response) {
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toContain("/sign-in?error=");
  expect(response.headers.get("set-cookie")).toBeNull();
}

describe("signing in", () => {
  it("sends a link that signs in for 7 days and creates the account the first time", async () => {
    expect((await app.askForLink(sam)).status).toBe(204);
    expect(app.emails).toHaveLength(1);
    expect(app.emails[0].to).toBe(sam);
    expect(app.emails[0].text).toContain(`${app.baseUrl}/sign-in#token=`);
    expect(count("user")).toBe(0);

    const response = await app.openLink(app.newestToken());
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(`${app.baseUrl}/`);
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`Max-Age=${7 * 24 * 60 * 60};`);
    expect(await dogsStatus(cookie.split(";")[0])).toBe(200);

    await app.signIn();
    expect(count("user")).toBe(1);
    expect(count("session")).toBe(2);
  });

  it("ends after 7 days on the server too, even with visits in between", async () => {
    const cookie = await app.signIn();
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(now + 6.9 * day);
      expect(await dogsStatus(cookie)).toBe(200);
      vi.setSystemTime(now + 7.1 * day);
      expect(await dogsStatus(cookie)).toBe(401);
    } finally {
      vi.useRealTimers();
    }
  });

  it("accepts an allowed email typed with capitals and spaces", async () => {
    await app.askForLink(" Sam@Example.com ");
    expect(app.emails).toHaveLength(1);
  });

  it("writes the email in the language of the page", async () => {
    await app.askForLink(sam, "hu");
    expect(app.emails[0].subject).toBe("Bejelentkezés a Pawprintbe");
  });

  it("refuses a link that was already used", async () => {
    await app.signIn();
    await expectBadLink(await app.openLink(app.newestToken()));
  });

  it("accepts a link just before 5 minutes, and refuses it just after", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await app.askForLink(sam);
      vi.setSystemTime(Date.now() + 4.9 * 60 * 1000);
      const inTime = await app.openLink(app.newestToken());
      expect(inTime.headers.get("set-cookie")).not.toBeNull();

      await app.askForLink(sam);
      vi.setSystemTime(Date.now() + 5.1 * 60 * 1000);
      await expectBadLink(await app.openLink(app.newestToken()));
    } finally {
      vi.useRealTimers();
    }
  });

  it("never leads on to another website", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await app.askForLink(sam);
    const response = await fetch(
      `${app.baseUrl}/api/auth/magic-link/verify?token=${app.newestToken()}&callbackURL=https://evil.example`,
      { redirect: "manual" },
    );
    expect(response.status).toBe(403);
  });

  it("opening the page in the link doesn't use it up", async () => {
    await app.askForLink(sam);
    // Browsers and scanners don't send the part after the #.
    expect((await fetch(`${app.baseUrl}/sign-in`)).status).toBe(200);
    const response = await app.openLink(app.newestToken());
    expect(response.headers.get("set-cookie")).not.toBeNull();
  });

  it.each([undefined, 5, "", "sam", "sam@", "sam@example"])(
    "refuses %j as an email",
    async (email) => {
      const response = await app.askForLink(email);
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ code: "email_invalid" });
    },
  );

  it("refuses a request without any content", async () => {
    expect((await fetch(`${app.baseUrl}/api/sign-in`, { method: "POST" })).status).toBe(400);
  });

  it("answers 500, not 'invalid email', when something else goes wrong", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.exec('DROP TABLE "verification"');
    expect((await app.askForLink(sam)).status).toBe(500);
  });
});

describe("the allowed list", () => {
  it("gives the same answer for an email that isn't allowed, but sends nothing", async () => {
    const allowed = await app.askForLink(sam);
    const stranger = await app.askForLink("stranger@example.com");
    expect(stranger.status).toBe(allowed.status);
    expect(await stranger.text()).toBe(await allowed.text());
    expect(app.emails.map((email) => email.to)).toEqual([sam]);
    expect(count("user")).toBe(0);
  });

  it("ends the access of someone who is removed from the list", async () => {
    const cookie = await app.signIn();
    expect(await dogsStatus(cookie)).toBe(200);
    await restart({ allowedEmails: [sam] });
    expect(await dogsStatus(cookie)).toBe(200); // a restart alone changes nothing

    await restart({ allowedEmails: ["alex@example.com"] });
    expect(await dogsStatus(cookie)).toBe(401);
    const page = await fetch(app.baseUrl, { headers: { cookie }, redirect: "manual" });
    expect(page.headers.get("location")).toBe("/sign-in");
  });

  it("gives no access through a link asked for before being removed", async () => {
    await app.askForLink(sam);
    const token = app.newestToken();
    await restart({ allowedEmails: [] });
    const cookie = (await app.openLink(token)).headers.get("set-cookie")?.split(";")[0] ?? "";
    expect(await dogsStatus(cookie)).toBe(401);
  });
});

describe("too many requests", () => {
  it("allows 3 links per email, whether or not it's on the list", async () => {
    for (const email of [sam, "stranger@example.com"]) {
      for (let i = 0; i < 3; i++) expect((await app.askForLink(email)).status).toBe(204);
      const refused = await app.askForLink(email.toUpperCase());
      expect(refused.status).toBe(429);
      expect(await refused.json()).toMatchObject({ code: "too_many_requests" });
    }
    expect(app.emails).toHaveLength(3);
  });

  it("allows 10 links per visitor, using the address the web server passes on", async () => {
    const from = (address: string, i: number) =>
      app.askForLink(`person${i}@example.com`, "en", { "X-Forwarded-For": address });
    for (let i = 0; i < 10; i++) expect((await from("203.0.113.1", i)).status).toBe(204);
    expect((await from("203.0.113.1", 10)).status).toBe(429);
    expect((await from("203.0.113.2", 11)).status).toBe(204);
  });

  it("can't be avoided by asking the library directly", async () => {
    const response = await fetch(`${app.baseUrl}/api/auth/sign-in/magic-link`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: app.baseUrl },
      body: JSON.stringify({ email: sam }),
    });
    expect(response.status).toBe(401);
    expect(app.emails).toEqual([]);
  });
});

describe("signing out", () => {
  const signOut = (cookie: string, origin: string) =>
    fetch(`${app.baseUrl}/api/auth/sign-out`, { method: "POST", headers: { cookie, origin } });

  it("ends the sign-in, so even the old cookie stops working", async () => {
    const cookie = await app.signIn();
    const response = await signOut(cookie, app.baseUrl);
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(count("session")).toBe(0);
    expect(await dogsStatus(cookie)).toBe(401);
  });

  it("can't be triggered by another website", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const cookie = await app.signIn();
    expect((await signOut(cookie, "https://evil.example")).status).toBe(403);
    expect(await dogsStatus(cookie)).toBe(200);
  });
});

describe("without signing in", () => {
  let owner: string;

  beforeEach(() => {
    owner = findOrAddPerson(db, sam);
    addDog(db, owner, {
      name: "Testy",
      breed: "Poodle",
      birth_date: "2020-01-01",
      description: null,
    });
  });

  it.each([
    ["GET", "/api/dogs"],
    ["GET", "/api/dogs/1"],
    ["GET", "/API/dogs"],
    ["POST", "/api/dogs"],
    ["PUT", "/api/dogs/1"],
    ["DELETE", "/api/dogs/1"],
  ])("%s %s returns 401 and changes nothing", async (method, path) => {
    const dog = { name: "Rex", breed: "Pug", birth_date: "2022-02-02" };
    const response = await fetch(app.baseUrl + path, {
      method,
      headers: { "Content-Type": "application/json", cookie: "better-auth.session_token=fake.x" },
      body: method === "GET" ? undefined : JSON.stringify(dog),
    });
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Sign in first", code: "sign_in_required" });
    expect(listDogs(db, owner).map((d) => d.name)).toEqual(["Testy"]);
  });

  it.each(["/", "/index.html", "/dog.html", "/dogs/1", "/dogs/99", "/anything"])(
    "%s leads to the sign-in page",
    async (path) => {
      const response = await fetch(app.baseUrl + path, { redirect: "manual" });
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("/sign-in");
    },
  );

  it("the sign-in page and what it needs can be opened", async () => {
    for (const path of ["/sign-in", "/styles.css", "/language.js", "/fonts/nunito-latin.woff2"]) {
      expect((await fetch(app.baseUrl + path, { redirect: "manual" })).status, path).toBe(200);
    }
  });
});

describe("what is stored and sent", () => {
  it("never stores the link itself, or any password", async () => {
    await app.askForLink(sam);
    const token = app.newestToken();
    expect(token).toHaveLength(32);
    const stored = db.prepare('SELECT * FROM "verification"').all();
    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain(token);
    await app.openLink(token);
    expect(count("account")).toBe(0); // the only table with room for a password
  });

  it("the cookie can't be read by scripts, and online is sent over HTTPS only", async () => {
    await app.askForLink(sam);
    const local = (await app.openLink(app.newestToken())).headers.get("set-cookie");
    expect(local).toContain("HttpOnly");
    expect(local).toContain("SameSite=Lax");
    expect(local).not.toContain("Secure");

    await restart({ online: true, url: "https://pawprint.example.com" });
    await app.askForLink(sam);
    const online = (await app.openLink(app.newestToken())).headers.get("set-cookie");
    expect(online).toContain("HttpOnly");
    expect(online).toContain("; Secure");
  });

  it("browsers are told not to keep copies of pages and dogs", async () => {
    const cookie = await app.signIn();
    for (const path of ["/", "/dogs/1", "/api/dogs"]) {
      const response = await fetch(app.baseUrl + path, { headers: { cookie } });
      expect(response.headers.get("cache-control"), path).toBe("no-store");
    }
  });
});
