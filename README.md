# FitGrove

[![CI](https://github.com/gadzooks/green/actions/workflows/ci.yml/badge.svg)](https://github.com/gadzooks/green/actions/workflows/ci.yml)

**Healthy habits that grow a tree.** Every workout helps a seed become a giant, and a goal you choose, such as water or steps, fills out its leaves. Rest days cost nothing.

[Try the demo](https://grow.karwande.workers.dev/demo), with no account needed, or [read about the app](https://grow.karwande.workers.dev/about).

![A family forest in FitGrove, with your own tree at the center](apps/web/public/landing/forest.jpg)

## Features

- **Growth from workouts.** Log one by hand, or let the iPhone app bring it in from Apple Health.
- **Goals that suit you.** Water, steps, weight loss, a mix of them, or none at all.
- **Five kinds of tree,** each in its own landscape: giant sequoia, rainforest tree, oak, cypress and banyan.
- **Surprises along the way.** Animals and gifts arrive as the tree grows.
- **A shared family forest.** See each other's trees and send cheers. Weights, water, steps, goals, calories and workouts are never shown to others.
- **One tree on every screen.** The web app, the iPhone app and its widget, and a Garmin watch face all read the same data.

## Status

FitGrove is a personal project in active development. Joining currently requires an invitation from the owner. [Open sign-up](docs/open-sign-up.md) is planned.

| Client | Status |
|---|---|
| Web app (PWA) | Live |
| iPhone app and widget | Runs on an iPhone. Background Health sync is not yet confirmed on a device |
| Garmin watch face (Forerunner 970) | Works in the simulator. Not yet confirmed on a watch |
| Android app | Planned |

## How it works

```mermaid
flowchart LR
  garmin[Garmin watch] --> connect[Garmin Connect] --> health[Apple Health]
  food[Food logger] --> health
  health --> ios[iPhone app]
  ios -->|health data| api[API and database]
  web[Web app] -->|manual logs, settings| api
  api -->|"/v1/tree"| screens[Web app, iPhone app and widget, watch face]
```

The server works out each tree from the logs on every request and stores no running totals, so late syncs and corrections always come out right. The game rules live in one shared package, and the clients only draw the result.

| Part | Built with |
|---|---|
| API | TypeScript, Hono, Cloudflare Workers, D1 (SQLite) |
| Web app | React, Vite, Canvas |
| iPhone app and widget | Swift, HealthKit |
| Watch face | Monkey C, Connect IQ |
| Tooling | pnpm workspaces, Vitest, GitHub Actions |

## Getting started

You need [Node.js](https://nodejs.org) 22.19 or later and [pnpm](https://pnpm.io).

```sh
git clone https://github.com/gadzooks/green.git
cd green
pnpm install
pnpm --filter @grow/api tokens     # create random local tokens in apps/api/.dev.vars
pnpm build                         # export the art and build the web app
pnpm --filter @grow/api db:local   # create the local database
pnpm --filter @grow/api dev        # serve everything at http://localhost:8797
```

Open http://localhost:8797/join and connect with the `WRITE_TOKEN` from `apps/api/.dev.vars`.

For hot reload, run `pnpm dev` instead of the last command and open http://localhost:5183.

The iPhone app and the watch face have their own setup guides, listed under [Documentation](#documentation).

## Development

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the API and the web app with hot reload |
| `pnpm test` | Runs all tests, and fails below the coverage targets |
| `pnpm typecheck` | Checks types in every package |
| `pnpm build` | Exports the art and builds the web app |
| `pnpm art:check` | Lists the pictures that differ from `master` |
| `pnpm shots` | Photographs the real screens at phone size. Needs Google Chrome |

GitHub Actions runs the type checks, tests and builds on every pull request. Merging does not deploy. See [Run and deploy](docs/deploy.md) for releases.

### Project structure

```
apps/api/          API routes and database migrations
apps/web/          Web app
packages/engine/   Game rules, as pure functions
packages/art/      Trees and landscapes, drawn on a canvas
ios/               iPhone app and widget
garmin/            Watch face
widget/            Scriptable widget, for iPhones without the app
docs/              Design, architecture and setup guides
```

Internal names use `grow`, the project's original name.

## Documentation

- [Architecture](docs/architecture.md): how the code fits together, and which file to open for a change
- [Stack](docs/stack.md): the services and frameworks, and the trade-offs behind them
- [Design](docs/design.md): why the app looks and behaves as it does
- [Run and deploy](docs/deploy.md): local setup, releases and monitoring
- [iPhone app](docs/iphone.md), [Garmin watch face](docs/garmin.md) and [Scriptable widget](docs/widget.md): setup guides
- [Apple Health Shortcut](docs/shortcut.md): syncing without the iPhone app

## Privacy

The [privacy policy](https://grow.karwande.workers.dev/privacy.html) explains what FitGrove stores and what others can see.
