import express from "express";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { addDog, deleteDog, getDog, listDogs } from "./db";

const webDir = path.join(import.meta.dirname, "..", "web");

// Builds the web app. The database is passed in so tests can use their own.
export function createApp(db: DatabaseSync) {
  const app = express();

  app.get("/api/dogs", (_req, res) => {
    res.json(listDogs(db));
  });

  // Reads an id from the address; NaN if it isn't a plain whole number.
  const parseId = (text: string): number => {
    const id = /^\d+$/.test(text) ? Number(text) : NaN;
    return Number.isSafeInteger(id) ? id : NaN;
  };

  app.get("/api/dogs/:id", (req, res) => {
    const dog = getDog(db, parseId(req.params.id));
    if (!dog) {
      res.status(404).json({ error: "Dog not found" });
      return;
    }
    res.json(dog);
  });

  // The dog's own page. The same page is served for every id; it loads the dog
  // from the API. Unknown ids get the page with a 404 status so it can say "Dog not found".
  app.get("/dogs/:id", (req, res) => {
    if (!getDog(db, parseId(req.params.id))) res.status(404);
    res.sendFile(path.join(webDir, "dog.html"));
  });

  // Turns an optional text field from the form into trimmed text, or null if empty.
  const optionalText = (value: unknown): string | null | undefined => {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string") return undefined;
    return value.trim() === "" ? null : value.trim();
  };

  app.post("/api/dogs", express.json(), (req, res) => {
    const body = req.body ?? {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (name === "") {
      res.status(400).json({ error: "Name is required" });
      return;
    }
    const breed = optionalText(body.breed);
    const birthDate = optionalText(body.birth_date);
    const description = optionalText(body.description);
    if (breed === undefined || birthDate === undefined || description === undefined) {
      res.status(400).json({ error: "Breed, birth date and description must be text" });
      return;
    }
    // Every dog needs a breed and a birth date (only the description is optional).
    if (breed === null) {
      res.status(400).json({ error: "Breed is required" });
      return;
    }
    if (birthDate === null) {
      res.status(400).json({ error: "Birth date is required" });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      res.status(400).json({ error: "Birth date must look like 2020-05-17" });
      return;
    }
    const dog = addDog(db, { name, breed, birth_date: birthDate, description });
    res.status(201).json(dog);
  });

  app.delete("/api/dogs/:id", (req, res) => {
    if (!deleteDog(db, parseId(req.params.id))) {
      res.status(404).json({ error: "Dog not found" });
      return;
    }
    res.status(204).end();
  });

  // Serves the files in src/web/, so "/" returns src/web/index.html.
  app.use(express.static(webDir));

  return app;
}
