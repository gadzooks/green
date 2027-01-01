# Stack

What FitGrove runs on, why, and what each choice costs. `architecture.md` covers how the code fits together, and which file to open for a change.

**Last checked against the code:** 2027-01-01. Update this file in the same commit as any change to a service, a client, a framework or how data flows.

Reasons marked **(Owner)** come from the owner's rules in the notes. The others are Claude's reading of the code and docs, not recorded decisions.

## At a glance

```
Garmin watch -> Garmin Connect -> Apple Health --+
Food logger --------------------> Apple Health --+-> iPhone app --> POST /v1/ingest/health
Web app (manual logging, settings) --------------------------------> Worker API + D1
                                                                        |
Web app, iPhone widget, Scriptable widget, watch face <-- GET /v1/tree -+
```

The iPhone app shows the live web app, so it reads the same data. The web app also reads routes that need the write token, such as `/v1/progress` and `/v1/forest`.

The iPhone app also reads `/v1/tree` after a background sync with a new workout, to say that the tree grew. Notifications are sent by the phone itself (Apple's UserNotifications). That is free and keeps the choices off the server, but only the phone can start one, so news of a cheer would still need push messages.

## Cloudflare

The setup is in `apps/api/wrangler.jsonc`.

| Element | Used for |
|---|---|
| **Workers** | One Worker, `grow`, runs the API (Hono) for `/v1/*` |
| **Static assets** | The built web app and exported tree pictures. They are free and never run the Worker |
| **D1** (SQLite) | One database: people, token hashes for each device, hashes of Apple ids, invites, forests and who is in them, settings, logs, plantings and cheers |
| **Rate limiting** | Slows down repeated sign-in attempts from one address (`SIGN_INS`). Counted in each Cloudflare location, and not stored in the database |
| **Worker secrets** | The owner's `READ_TOKEN` and `WRITE_TOKEN` |
| **Staging** | A second Worker and database, `grow-staging`, with made-up data. Each release goes there first (`deploy.md`) |

**Not used:** Durable Objects, R2, KV, Queues and Cron Triggers. Nothing needs live connections, large files or scheduled jobs today.

## Clients and shared code

| Part | Built with |
|---|---|
| `packages/engine` | TypeScript. Game rules as pure functions |
| `packages/art` | JavaScript with types. Draws trees on a canvas, and exports pictures |
| Web app | React and Vite, with a service worker for offline use |
| iPhone app | Swift. The live web app in a web view, plus Sign in with Apple, a native Health screen, Apple Health sync and local notifications |
| iPhone widget | Swift, part of the app. People without the app can use a Scriptable script |
| Watch face | Monkey C, Connect IQ, for the Forerunner 970 |
| Android app | Planned: Kotlin with Health Connect |

**Tooling:** pnpm workspaces, Vitest with coverage targets, and Playwright for screenshots. GitHub Actions checks every pull request but never deploys. Once a day it also checks database use, and opens an issue before a limit gets close (`deploy.md`). `pnpm release` deploys the Worker and web app, to staging and then production, and `pnpm release:ios` uploads to TestFlight.

## Why, and what it costs

**Cost came first (Owner, 2026-12-31).** The stack was chosen to be free to run, apart from the Apple Developer membership. The reasons below are why it also suits the project, or what follows from that choice.

### One Cloudflare Worker for the API and the web app

**Why:** free to run **(Owner)**, and one origin with one deploy.

- **Pros:** no server to look after. The page and the API are released together, and sharing an origin avoids cross-origin setup.
- **Cons:** tied to Cloudflare. A bad release affects the page and the API at once. While a deploy spreads, a phone can fetch mismatched files, so offline files carry fingerprints.

### D1

**Why:** relational data that is mostly small reads per person, on the same free plan.

- **Pros:** plain SQL, migrations in git, local copies for tests, and restore points through Time Travel.
- **Cons:** the free plan's daily limit covers everyone together. Past it, queries fail until midnight UTC, family included. `open-sign-up.md` has the numbers, and the reason for a cap of about 50 people.

### Logs are the truth, with no stored totals

**Why:** late syncs and corrections always come out right **(Owner)**.

- **Pros:** no totals that can drift, and a rule change applies to all history without a migration.
- **Cons:** every tree request reads all of that person's logs, so cost grows with history. This is what uses up D1's limit. The way out is a saved copy of the computed tree, cleared when a log changes or the day ends.

### The server owns the tree, and the rules live in one package

**Why:** every screen must show the same tree **(Owner)**.

- **Pros:** the watch and widget stay simple. The API and web app import the same rules, which are tested without a screen.
- **Cons:** `/v1/tree` and the picture names can't change freely, because installed apps depend on them. Without a connection, clients can only show the last tree.

### An iPhone app around the web app

**Why:** a web page can't read Apple Health or provide a widget. Everything else already existed on the web.

- **Pros:** one set of screens to build. Most changes reach the app through `pnpm release`, without a new build.
- **Cons:** it feels only as native as the web page does. The first launch needs a connection. The Swift code repeats some limits from `validate.ts`, and both must change together. Changes to Health sync or the widget still need a TestFlight build.

### Drawing trees in code

**Why:** a tree must look right at any size, season and hour, and grow smoothly.

- **Pros:** smooth growth, few image downloads in the web app, and one source for the live scene and the exported pictures.
- **Cons:** the drawing code is long and needs its own checks (`pnpm art:check`, `pnpm shots`). The widget and watch can't run it, so they show exported pictures without animals or gifts. The watch keeps its own copies and needs a rebuild after a change.

### Apple Health as the way in

**Why:** Garmin Connect and food loggers already write to it, with no paid service **(Owner)**.

- **Pros:** one integration covers many apps and devices.
- **Cons:** iOS decides when to wake the app and blocks Health while the phone is locked, so syncs can be late. iOS never says that access was refused. Android needs its own app.

### Sign in with Apple

**Why:** one step gives an account, a way back after losing a phone, and some protection from fake sign-ups **(Owner)**.

- **Pros:** free, no passwords or email to store, and the server only keeps a hash of Apple's id.
- **Cons:** only in the iPhone app for now. Signing in needs Apple's public keys, so it fails if Apple can't be reached. Telling Apple when someone deletes their account still needs a signing key from the owner.

### Two bearer tokens for each device

**Why:** no passwords or email to store, and the watch and widget get a token that can't change anything.

- **Pros:** little personal data, and only hashes are stored for everyone but the owner.
- **Cons:** someone without Apple who loses their token needs a new invite from the owner. Disconnecting a device also stops a widget or watch that uses its token.

## When to reconsider

| If this happens | Consider |
|---|---|
| D1's daily reads get close to the limit (18,625 of 5 million on 2026-12-31) | A saved copy of the computed tree, then the paid plan |
| People expect live updates, such as cheers appearing at once | Push notifications first, then Durable Objects |
| People upload photos or other large files | R2 |
| Something must run on a schedule | Cron Triggers |
| The web view holds the iPhone app back | Native screens, one at a time, on the same API |
