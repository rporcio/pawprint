import type { DatabaseSync } from "node:sqlite";
import type { IncomingHttpHeaders } from "node:http";
import { betterAuth } from "better-auth";
import { fromNodeHeaders } from "better-auth/node";
import { magicLink } from "better-auth/plugins";
import { signInEmail, type SendEmail } from "./email";
import { cleanEmail, type Settings } from "./settings";

const linkSeconds = 5 * 60;
const signedInSeconds = 7 * 24 * 60 * 60;

export type Auth = ReturnType<typeof createAuth>;

// Sets up the Better Auth library, which makes and checks the sign-in links and
// remembers who is signed in. Passwords are off, because nothing turns them on.
export function createAuth(db: DatabaseSync, settings: Settings, sendEmail: SendEmail) {
  return betterAuth({
    database: db,
    baseURL: settings.url,
    secret: settings.secret,
    telemetry: { enabled: false },
    // The sign-in ends after 7 days, however often someone visits.
    session: { expiresIn: signedInSeconds, disableSessionRefresh: true },
    // app.ts limits the requests, per email as well as per visitor.
    rateLimit: { enabled: false },
    advanced: {
      // Refuse requests from other websites. This is normal behaviour, but the
      // library turns it off in tests unless told otherwise.
      disableOriginCheck: false,
      useSecureCookies: settings.online, // send the cookie over HTTPS only
      ipAddress: { disableIpTracking: true }, // we have no use for it
    },
    plugins: [
      magicLink({
        expiresIn: linkSeconds,
        storeToken: "hashed",
        sendMagicLink: ({ email, token, metadata }) => {
          if (!isEmailAllowed(settings, email)) return;
          // The link opens our own page, whose button then uses it up. What is
          // after the # stays in the browser, so it never ends up in a log.
          const link = `${settings.url}/sign-in#token=${token}`;
          // Not waiting for the email: a slower answer would show that this
          // address is on the list.
          sendEmail(signInEmail(email, link, String(metadata?.language))).catch((error) => {
            console.error("Could not send a sign-in email:", error);
          });
        },
      }),
    ],
  });
}

function isEmailAllowed(settings: Settings, email: string): boolean {
  return settings.allowedEmails.includes(cleanEmail(email));
}

// The id of the person a request comes from, or undefined if they aren't signed
// in or are no longer on the list.
export async function signedInUserId(
  auth: Auth,
  settings: Settings,
  headers: IncomingHttpHeaders,
): Promise<string | undefined> {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(headers) });
  if (session === null || !isEmailAllowed(settings, session.user.email)) return undefined;
  return session.user.id;
}
