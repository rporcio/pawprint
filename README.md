# Pawprint

A small web app to keep track of my dog: profile, photos, vet visits,
weight, vaccinations and travels.

## Why this exists

This is also a learning project. I'm using it to try out AI coding agents
and software factories (issue → plan → build → review → PR) and to learn
how harness engineering works in practice: instruction files, tests,
linters and CI that keep agent output reliable.

## Status

Early stage. Nothing works yet.

## Planned features

- [ ] Dog profiles (name, breed, birth date, description, photo)
- [ ] Vet visit log
- [ ] Weight log with chart
- [ ] Vaccinations and medication reminders
- [ ] Travel log

## Tech stack

TypeScript, Node.js, SQLite (subject to change)

## Running locally

Needs Node.js 22.13 or newer.

1. `npm install`
2. Copy `.env.example` to `.env` and put your own email in `ALLOWED_EMAILS`
3. `npm run seed -- you@example.com`, with your own email, gives you made-up dogs
   (it replaces all dogs in the database, whoever they belong to). Without an
   email they go to a made-up person, sam@example.com
4. `npm run dev`, then open http://localhost:3000

To sign in, ask for a link on the page. On your own computer no email is sent:
the link is printed in the terminal.

## Signing in

People sign in with a link sent by email, and stay signed in for 7 days. There
are no passwords. Only the emails in `ALLOWED_EMAILS` can get in. To add or
remove someone, change it and restart Pawprint; removing someone also ends their
access if they are signed in.

Everyone sees only their own dogs. Dogs saved before dogs had owners go to the
first person who opens Pawprint signed in.

Online, Pawprint needs all the settings in `.env.example` and refuses to start
without them. Emails are sent through Amazon SES. If a web server such as Caddy
or nginx passes requests on to Pawprint, run it on the same machine and let it set
`X-Forwarded-For`, or all visitors share one limit for asking for links.

How to put it online, update it and restore a backup is in
[docs/deployment.md](docs/deployment.md).

## Learning notes

I'll keep notes on what worked and what didn't in `docs/learnings.md`.
