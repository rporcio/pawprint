// The settings for signing in. They come from environment variables, which
// `npm run dev` reads from the .env file (see .env.example).
export type Settings = {
  url: string; // the address people open Pawprint at, without a / at the end
  online: boolean; // false when it runs on your own computer
  secret: string; // signs the sign-in cookie, so nobody can make one up
  allowedEmails: string[];
  emailFrom: string; // only used online
};

const localHosts = ["localhost", "127.0.0.1"];

// Reads the settings, and stops with a clear message if Pawprint would be
// online with something missing or unsafe.
export function readSettings(env: Record<string, string | undefined>, port: number): Settings {
  const address = new URL(env.APP_URL || `http://localhost:${port}`);
  const online = !localHosts.includes(address.hostname);

  if (online) {
    if (address.protocol !== "https:") throw new Error("APP_URL must start with https://");
    for (const name of ["AUTH_SECRET", "ALLOWED_EMAILS", "EMAIL_FROM", "AWS_REGION"]) {
      if (!env[name]?.trim()) throw new Error(`${name} must be set when Pawprint is online`);
    }
    if ((env.AUTH_SECRET ?? "").length < 32) {
      throw new Error("AUTH_SECRET must be at least 32 characters long");
    }
  }

  return {
    url: address.origin,
    online,
    // The fallback is public, which is fine on your own computer only.
    secret: env.AUTH_SECRET || "only-for-development-on-your-own-computer",
    allowedEmails: (env.ALLOWED_EMAILS ?? "")
      .split(",")
      .map(cleanEmail)
      .filter((email) => email !== ""),
    emailFrom: env.EMAIL_FROM ?? "",
  };
}

// The same address can be typed with capitals or spaces around it.
export function cleanEmail(email: string): string {
  return email.trim().toLowerCase();
}
