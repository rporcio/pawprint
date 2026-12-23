import http from "node:http";
import type { AddressInfo } from "node:net";
import type { DatabaseSync } from "node:sqlite";
import { createApp } from "../../src/server/app";
import type { Email } from "../../src/server/email";
import type { Settings } from "../../src/server/settings";

export const sam = "sam@example.com";
export const alex = "alex@example.com";

// Starts the app for a test. Emails aren't sent but collected in `emails`.
export async function startTestApp(db: DatabaseSync, changes: Partial<Settings> = {}) {
  // Port 0 means "pick any free port". The settings need to know which one.
  const server = http.createServer().listen(0);
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const settings: Settings = {
    url: baseUrl,
    online: false,
    secret: "a-made-up-secret-that-only-the-tests-use",
    allowedEmails: [sam],
    emailFrom: "",
    ...changes,
  };
  const emails: Email[] = [];
  const app = createApp(db, settings, async (email) => {
    emails.push(email);
  });
  server.on("request", app);

  const askForLink = (email: unknown, language = "en", headers: Record<string, string> = {}) =>
    fetch(`${baseUrl}/api/sign-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ email, language }),
    });

  // The secret part of the link in the newest email.
  const newestToken = () => emails.at(-1)?.text.match(/#token=(\w+)/)?.[1] ?? "";

  // What the "Sign in" button does. "manual" lets tests see where it leads.
  const openLink = (token: string) =>
    fetch(
      `${baseUrl}/api/auth/magic-link/verify?token=${token}&callbackURL=/&errorCallbackURL=/sign-in`,
      { redirect: "manual" },
    );

  // Signs in, and returns the cookie a browser would send from then on.
  async function signIn(email = sam): Promise<string> {
    await askForLink(email);
    const response = await openLink(newestToken());
    return response.headers.get("set-cookie")?.split(";")[0] ?? "";
  }

  return { server, baseUrl, emails, askForLink, newestToken, openLink, signIn };
}

// Starts the app and signs in. The returned `fetch` works like the normal one,
// but sends the sign-in cookie along.
export async function startSignedIn(db: DatabaseSync) {
  const { server, baseUrl, signIn } = await startTestApp(db);
  const cookie = await signIn();
  const signedInFetch = (url: string, options: RequestInit = {}) =>
    fetch(url, { ...options, headers: { ...options.headers, cookie } });
  return { server, baseUrl, fetch: signedInFetch };
}
