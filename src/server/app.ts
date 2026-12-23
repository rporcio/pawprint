import express from "express";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { isAPIError } from "better-auth/api";
import { toNodeHandler } from "better-auth/node";
import { createAuth, signedInUserId } from "./auth";
import { addDog, claimDogsWithoutOwner, deleteDog, getDog, listDogs, updateDog } from "./db";
import type { SendEmail } from "./email";
import { createLimiter } from "./limiter";
import { cleanEmail, type Settings } from "./settings";
import { errorReply, parseId, validateNewDog } from "./validation";

const webDir = path.join(import.meta.dirname, "..", "web");

// The only files anyone can open without signing in: what the sign-in page
// needs, together with the fonts.
const publicFiles = ["/styles.css", "/language.js", "/texts.js"];

const limitPeriodMs = 15 * 60 * 1000;

// Builds the web app. The database, settings and way of sending emails are
// passed in so tests can use their own.
export function createApp(db: DatabaseSync, settings: Settings, sendEmail: SendEmail) {
  const app = express();
  const auth = createAuth(db, settings, sendEmail);
  const visitorMayAsk = createLimiter(10, limitPeriodMs);
  const emailMayAsk = createLimiter(3, limitPeriodMs);

  // Online, a web server on the same machine passes requests on to this app and
  // says who the visitor is. Believe that only from this machine itself.
  app.set("trust proxy", "loopback");

  // Tells browsers to be strict with every page: load things only from Pawprint
  // itself, don't let other websites show it inside theirs, and don't tell them
  // which page a visitor came from. The pages have their scripts inside the
  // HTML, which 'unsafe-inline' allows.
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    });
    // Online, never open Pawprint without https again, for a year.
    if (settings.online) res.set("Strict-Transport-Security", "max-age=31536000");
    next();
  });

  app.use("/fonts", express.static(path.join(webDir, "fonts")));
  app.get(publicFiles, (req, res) => {
    res.sendFile(path.join(webDir, req.path));
  });
  app.get("/sign-in", (_req, res) => {
    res.sendFile(path.join(webDir, "sign-in.html"));
  });

  // Asks for a sign-in link. The answer is the same whether or not the email is
  // on the allowed list.
  app.post("/api/sign-in", express.json(), async (req, res) => {
    const { email, language } = req.body ?? {};
    if (typeof email !== "string" || !email.includes("@")) {
      res.status(400).json(errorReply("email_invalid"));
      return;
    }
    if (!visitorMayAsk(req.ip ?? "") || !emailMayAsk(cleanEmail(email))) {
      res.status(429).json(errorReply("too_many_requests"));
      return;
    }
    try {
      await auth.api.signInMagicLink({
        body: { email: cleanEmail(email), metadata: { language } },
        headers: new Headers(),
      });
    } catch (error) {
      if (!isAPIError(error) || error.statusCode !== 400) throw error;
      res.status(400).json(errorReply("email_invalid"));
      return;
    }
    res.status(204).end();
  });

  // The two things Better Auth handles itself: using a link, and signing out.
  // Its other addresses stay closed; asking it for a link directly would get
  // around the limits above.
  app.get("/api/auth/magic-link/verify", toNodeHandler(auth));
  app.post("/api/auth/sign-out", toNodeHandler(auth));

  // Everything below this point is only for people who are signed in.
  app.use(async (req, res, next) => {
    // Don't let the browser keep copies that could be opened after signing out.
    res.set("Cache-Control", "no-store");
    const userId = await signedInUserId(auth, settings, req.headers);
    if (userId !== undefined) {
      claimDogsWithoutOwner(db, userId);
      // Whose dogs the rest of this file may use. It comes from the sign-in only,
      // never from anything else in the request.
      res.locals.userId = userId;
      next();
    } else if (req.path.toLowerCase().startsWith("/api/")) {
      res.status(401).json(errorReply("sign_in_required"));
    } else {
      res.redirect("/sign-in");
    }
  });

  app.get("/api/dogs", (_req, res) => {
    res.json(listDogs(db, res.locals.userId));
  });

  app.get("/api/dogs/:id", (req, res) => {
    const dog = getDog(db, res.locals.userId, parseId(req.params.id));
    if (!dog) {
      res.status(404).json(errorReply("dog_not_found"));
      return;
    }
    res.json(dog);
  });

  // The dog's own page. The same page is served for every id; it loads the dog
  // from the API. Unknown ids and other people's dogs get the page with a 404
  // status, so it can say "Dog not found".
  app.get("/dogs/:id", (req, res) => {
    if (!getDog(db, res.locals.userId, parseId(req.params.id))) res.status(404);
    res.sendFile(path.join(webDir, "dog.html"));
  });

  app.post("/api/dogs", express.json(), (req, res) => {
    const result = validateNewDog(req.body);
    if ("error" in result) {
      res.status(400).json(result);
      return;
    }
    res.status(201).json(addDog(db, res.locals.userId, result.dog));
  });

  // Replaces a dog's details, using the same rules as adding one.
  app.put("/api/dogs/:id", express.json(), (req, res) => {
    const id = parseId(req.params.id);
    if (!getDog(db, res.locals.userId, id)) {
      res.status(404).json(errorReply("dog_not_found"));
      return;
    }
    const result = validateNewDog(req.body);
    if ("error" in result) {
      res.status(400).json(result);
      return;
    }
    res.json(updateDog(db, res.locals.userId, id, result.dog));
  });

  app.delete("/api/dogs/:id", (req, res) => {
    if (!deleteDog(db, res.locals.userId, parseId(req.params.id))) {
      res.status(404).json(errorReply("dog_not_found"));
      return;
    }
    res.status(204).end();
  });

  // Serves the files in src/web/, so "/" returns src/web/index.html.
  app.use(express.static(webDir));

  return app;
}
