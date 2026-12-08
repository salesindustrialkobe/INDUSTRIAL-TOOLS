# Industrial Tools — Render Edition

The "Industrial Tools" sales app for PT. Kobexindo Equipment (Industrial
Department), rebuilt as a standalone Node.js web app so it can run on the
user's own rented server (Render) with team access.

## Stage 1 scope (what works now)

- **Login / logout** with a session cookie.
  - One seeded admin user: username `augus`, password `changeme123`.
  - ⚠️ `changeme123` is a **temporary first-login password** — change it as
    soon as password management lands in a later stage. Passwords are stored
    in plain text and data is kept **in memory only** at this stage, so
    everything resets when the server restarts. This is scaffolding, not
    production auth.
- **Home screen** with the app branding (PT. Kobexindo Equipment —
  Industrial Department; AntOn by Jungheinrich; Bobcat) and the main
  buttons: QUOTATION, SITE VISIT, BEAM SYSTEM, BROCHURES, plus a Monitoring
  section.
- **Quotation**: a working form (salesman initials AB / FS / MH / MR / ES,
  company name in ALL CAPITALS, model, price, status Sent / Process / Win /
  Loss) that saves to the server, and a list of saved quotations below it.

## Later stages (not in Stage 1)

- Site Visit form
- Beam System / racking layout
- Brochures
- Quotation PDF sheet generation
- Excel register / Industrial Database monitoring
- Real database (data currently lives in memory)
- Password hashing and per-user accounts for the whole team

## Run locally

```bash
npm start
# then open http://localhost:3000
```

Requires Node.js 18 or newer. There are **no external dependencies** — the
server uses only Node built-ins, so there is nothing to install.

## Deploy on Render

Create a **Web Service** connected to this repository with:

| Setting        | Value        |
| -------------- | ------------ |
| Runtime        | Node         |
| Build Command  | `npm install` (harmless — no dependencies) or leave empty |
| Start Command  | `npm start`  |
| Region         | Singapore    |

Render sets the `PORT` environment variable automatically; the server
listens on it.
