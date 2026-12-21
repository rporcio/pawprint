import express from "express";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { listDogs } from "./db";

const webDir = path.join(import.meta.dirname, "..", "web");

// Builds the web app. The database is passed in so tests can use their own.
export function createApp(db: DatabaseSync) {
  const app = express();

  app.get("/api/dogs", (_req, res) => {
    res.json(listDogs(db));
  });

  // Serves the files in src/web/, so "/" returns src/web/index.html.
  app.use(express.static(webDir));

  return app;
}
