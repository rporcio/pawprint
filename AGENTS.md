# Pawprint

A small web app to track my dog: profile, photos, vet visits, weight, travels.
Public learning project, so never commit secrets or real personal data.

## Stack

- Node.js + TypeScript (strict mode), single package.json, no monorepo tooling
- Express for the server, SQLite for the database
- Vitest for unit and integration tests, Playwright for UI tests in a browser
- Keep it simple: prefer plain, readable code over clever abstractions

## Structure

- src/server/ - API and database code
- src/web/ - pages and UI
- migrations/ - database schema changes
- tests/ - tests: `unit/`, `integration/`, and `e2e/` (UI tests)

## Rules

- Add a test for every new endpoint or piece of logic
- New or changed UI behaviour needs a UI test in `tests/e2e/`
- Keep test coverage of `src/server/` at 95% or more (lines, statements,
  functions and branches); `npm test` fails below that
- Never edit a migration that has already been applied; add a new one
- Store birth date, not age
- Use fake seed data only
- Keep each PR to one concern. Don't add features that weren't asked for
- Don't change package-lock.json unless the task adds, removes or upgrades a
  dependency. Install with `npm ci`, which leaves it untouched
- Explain what you changed and why in plain language, since I'm not deeply
  familiar with JavaScript/TypeScript; focus on what it does, not how the
  TypeScript works

## Git workflow

- Never commit or push directly to `main`
- Do every change on its own branch, named by type: `feature/<short-name>`,
  `bug/<short-name>`, `chore/<short-name>`, `docs/<short-name>`
- Changes reach `main` only by merging that branch (e.g. via a pull request)
- Merge PRs with squash (`gh pr merge --squash`); merge commits are disabled

## Commands

Requires Node.js 22.13 or newer (uses the built-in `node:sqlite`).

- Install: `npm install`
- Seed fake data: `npm run seed` (replaces all dogs in `data/pawprint.db`). They
  belong to a fake person; `npm run seed -- <email>` gives them to that email
- Dev server: `npm run dev` (http://localhost:3000, restarts on file changes)
- Test (unit and integration): `npm test`
- UI tests in a real browser: `npm run test:e2e` (first time only:
  `npx playwright install chromium`). They use their own database in the
  system temp folder, never `data/pawprint.db`
- Type check: `npm run typecheck`
- Lint (ESLint, typescript-eslint recommended rules): `npm run lint`
- Format all files (Prettier, rewrites them): `npm run format`
- Check formatting without changing files: `npm run format:check`
- Check (type check + lint + format:check + tests, run before committing):
  `npm run check`
