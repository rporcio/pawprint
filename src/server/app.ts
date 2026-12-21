import express from "express";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { addDog, deleteDog, listDogs } from "./db";

const webDir = path.join(import.meta.dirname, "..", "web");

// Builds the web app. The database is passed in so tests can use their own.
export function createApp(db: DatabaseSync) {
  const app = express();

  app.get("/api/dogs", (_req, res) => {
    res.json(listDogs(db));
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
    if (birthDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      res.status(400).json({ error: "Birth date must look like 2020-05-17" });
      return;
    }
    const dog = addDog(db, { name, breed, birth_date: birthDate, description });
    res.status(201).json(dog);
  });

  app.delete("/api/dogs/:id", (req, res) => {
    const id = /^\d+$/.test(req.params.id) ? Number(req.params.id) : NaN;
    if (!Number.isSafeInteger(id) || !deleteDog(db, id)) {
      res.status(404).json({ error: "Dog not found" });
      return;
    }
    res.status(204).end();
  });

  // Serves the files in src/web/, so "/" returns src/web/index.html.
  app.use(express.static(webDir));

  return app;
}
