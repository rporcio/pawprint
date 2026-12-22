import express from "express";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { addDog, deleteDog, getDog, listDogs, updateDog } from "./db";
import { parseId, validateNewDog } from "./validation";

const webDir = path.join(import.meta.dirname, "..", "web");

// Builds the web app. The database is passed in so tests can use their own.
export function createApp(db: DatabaseSync) {
  const app = express();

  app.get("/api/dogs", (_req, res) => {
    res.json(listDogs(db));
  });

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

  app.post("/api/dogs", express.json(), (req, res) => {
    const result = validateNewDog(req.body);
    if ("error" in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(addDog(db, result.dog));
  });

  // Replaces a dog's details, using the same rules as adding one.
  app.put("/api/dogs/:id", express.json(), (req, res) => {
    const id = parseId(req.params.id);
    if (!getDog(db, id)) {
      res.status(404).json({ error: "Dog not found" });
      return;
    }
    const result = validateNewDog(req.body);
    if ("error" in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(updateDog(db, id, result.dog));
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
