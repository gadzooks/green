# FitGrove: a tree that tracks workouts and calories

A small app: each person has a separate tree. People join by invitation from anyone already here. Starting alone, with Sign in with Apple, needs the iPhone app (see Open sign-up). People stand together in forests, such as Family and Friends, and one person can be in several. Workouts grow a tree from a seed, and a goal each person chooses (water, steps, weight loss or none) fills out its leaves. It can always recover. The same tree appears in a React PWA, an iPhone app, an iPhone Home Screen widget and a Garmin Forerunner 970 watch face.

Renamed from Grow on 2026-12-30. People see FitGrove. Internal names keep `grow`: the web address, bundle ID, `grow://`, packages and Xcode project, because changing them would break sign-ins and links.

The owner is a senior software engineer. Be direct, and skip the basics except for Monkey C and iOS Shortcuts.

## Goals

**FitGrove invites people to do healthy things.** This is the underlying theme of the app, and every feature should serve it (owner, 2026-12-30).

- **Invite, never push.** Make the next healthy thing look inviting. No guilt, and no mention of what was missed.
- **Let people see their progress.** Whether they log a workout or Apple Health brings it in while they are away, show how the tree got from where it was to where it is.
- **Make healthy days look different.** Each one should leave something distinct to notice, even if it is small.

When a choice is unclear, pick the one that makes someone more likely to want to do something healthy today.

## Priorities

1. **End to end before depth.** Get an ugly tree onto all three screens before improving any one of them.
2. **Free to run.** No paid services or Garmin Connect+. The Apple Developer membership is the one exception (owner has it, 2026-12-30).
3. **The server owns the tree.** Clients only draw what `/v1/tree` returns. No game rules in clients.
   **Progress is data, and a screen only draws it** (owner, 2026-12-30). `packages/engine` says which stage, animals and gifts someone has and what comes next, never how they look. The web app asks it, and never decides who has arrived.
4. **Targets are settings, not constants.**
5. **How it looks in the iPhone app comes before the website** (owner, 2026-12-31). Design and check every screen at iPhone sizes first (375x667 and 390x844), with room for the notch, the Home bar and a thumb. When a choice suits one and not the other, the iPhone app wins. The website must still work, but it can be plainer.

Not in v1: social features beyond forests and their cheers, App Store or Connect IQ store release, food database, barcode scanning.

## Open sign-up

Decided by the owner on 2026-12-31, replacing the earlier rule against it. People can start on their own and invite others, or join by invitation. Built 2027-01-01, with the reasons in `docs/open-sign-up.md`. Only iPhone builds made after that offer it, and browsers still need an invitation.

- **Nobody should have to see or paste a token.** The app gets and keeps it by itself.
- **Forests stay separate** (owner, 2026-12-31). Someone can be in several, but each shows only its own members, and nobody is added without accepting.
- **Stay within the free plan.** Going over Cloudflare's daily database limit stops the app for everyone, so the number of people has a cap.

## Architecture

```
Garmin watch -> Garmin Connect -> Apple Health --+
Food logger --------------------> Apple Health --+-> iPhone app --> POST /v1/ingest/health
PWA (manual logging, settings) ------------------------------------> API + DB
                                                                       |
                              GET /v1/tree <---------------------------+
                              |-- PWA
                              |-- Scriptable widget (iPhone)
                              +-- Connect IQ watch face (Garmin)
```

## Stack

These are defaults. Check current docs and free-tier limits before starting, and raise any problem before switching.

- TypeScript, pnpm workspaces, Vitest
- API: Hono on Cloudflare Workers, with D1 (SQLite)
- Web: React + Vite PWA, served by the same Worker so there is one origin and one deploy
- iPhone app: Swift, in `ios/`. The live web app in a web view, plus Apple Health sync
- Android app: planned after the iPhone one, built the same way in Kotlin with Health Connect
- iPhone widget: part of the app, in `ios/Widget`. People without the app can use one Scriptable JS file
- Worker tests: `@cloudflare/vitest-plugin`, the new name for `@cloudflare/vitest-pool-workers`
- Watch: Monkey C, Connect IQ SDK 9.3.1, product ID `fr970` (confirmed in the installed SDK)

```
apps/api/        Hono routes, D1 migrations
apps/web/        React PWA
packages/engine/ Pure game rules, no I/O
packages/art/    Trees and habitats drawn on a canvas, and the picture export script
widget/          Scriptable script
ios/             iPhone app. `project.yml` generates `Grow.xcodeproj` with XcodeGen; commit both
garmin/          Connect IQ project
docs/            Architecture, design decisions, deploying, and setup steps for the Shortcut, widget and watch
```

## Rules that hold everywhere

The details are in each folder's notes, below. These are the ones that must never be broken by accident:

- **Logs are the truth.** Growth and leaves are recomputed from them every time. Store no running totals.
- **Growth is workouts only.** Missed days cost nothing and are never mentioned. Never build a count that resets.
- **Rewards never leave a growing tree,** and what comes next stays a surprise. The app says when, and hints at what, but never names it.
- **`/v1/tree` stays tiny, and holds no weights.** The watch, the widget and installed apps read it.
- **People in the same forest see only name, tree, season, stage, growth and planted trees,** and leaf health if someone shares it. Never weights, water, steps, goals, calories or workouts.
- **Every query is filtered by the person the token identifies.** Never put tokens in URLs, logs or git.
- **What is stored or shared is in the privacy policy** (`apps/web/public/privacy.html`), and for health data also in `health-privacy.html` and `ios/Grow/PrivacyInfo.xcprivacy`. Update them together.
- **Two trees never share a landscape,** and the forest and tree screens never scroll at 375x667.

## Notes in each folder

They load when you work in that folder. Read one first if you change something it covers from elsewhere, and put new notes there, not here:

- `packages/engine/CLAUDE.md`: settings, growth, leaf health, gifts, animals, weeks, and the required test
- `packages/art/CLAUDE.md`: trees, habitats and exported pictures
- `apps/api/CLAUDE.md`: routes, ingest, people, sharing, deleting, cheers and sign-in
- `apps/web/CLAUDE.md`: screens, replays, admin mode, light, and offline lessons
- `garmin/CLAUDE.md`: watch face limits and background fetching
- `ios/CLAUDE.md`: iPhone app, Health sync, its widget, and iPhone lessons learnt. Read it before `pnpm release:ios`
- `widget/CLAUDE.md`: the Scriptable widget and the Health Shortcut, for people without the app

Two things to know when working outside `ios/`:
- `GrowKit` repeats the limits in `validate.ts`. Change both together, because one value out of range makes the server refuse the whole request.
- `tellApp` in `apps/web/src/native.ts` passes the write token to the iPhone app, which answers with `grow:health` events. Only the live site's main frame is trusted.

## Milestones

Open items and pending decisions are in `TODO.md`. The path to TestFlight and the App Store is in `docs/launch.md`. How the code fits together, and which file to open for a change, is in `docs/architecture.md`. Read it before changing the engine, habitats or animals, and keep it current. The services, clients and frameworks, with why each was chosen and its pros and cons, are in `docs/stack.md`. **Update it in the same commit when any of those change**, or how data flows between them. The reasons behind the look and the rules are in `docs/design.md`.

Finish and demo each one before starting the next. Exception, decided 2026-12-30: M1 comes before the M0 watch face, so the app is usable sooner.

### M0: Walking skeleton
Prove every connection with placeholder art and one stored tree state.
- [x] Worker and D1 deployed over HTTPS with token auth (https://grow.karwande.workers.dev)
- [x] `/v1/tree` returns a row from the database
- [ ] PWA shows it and installs to the Home Screen
- [ ] Scriptable widget shows it on the real iPhone
- [x] Watch face shows it in the simulator
- [ ] Watch face shows it on the real watch

**Done when:** changing the database row changes all three screens.

### M1: Real game loop
- [x] Engine passes the fixture and edge cases above
- [x] Invite codes and separate trees
- [x] First-run setup and settings screen
- [x] Manual logging for workouts, calories and weight
- [x] `/v1/tree` computed from logs

**Done when:** logging a workout in the PWA reaches the widget and the watch.

### M2: Automatic sync
- [x] Ingest endpoint with idempotency tests
- [x] iPhone app syncs workouts, steps, water, calories and weight in the simulator
- [ ] The same on the real iPhone, including in the background (`docs/iphone.md`)

**Done when:** a Garmin workout and a food log update the tree with no manual entry.

### M3: Polish
- [x] Final art and growth animation in the PWA
- [x] Weeks on a vine, instead of streaks
- [ ] History and weight trend
- [ ] Always-on watch view, data export

## Steps only the owner can do

Stop and ask when you reach one of these:

- Create or sign in to Cloudflare and Garmin developer accounts
- Install the Connect IQ SDK and generate a developer key (never commit it)
- Install Scriptable, paste the script, and add the widget
- Build the Shortcut and grant Health access
- Copy the `.prg` file to the watch over USB

## Working rules

- Verify Connect IQ, Scriptable and Cloudflare APIs against current docs rather than memory.
- Do not say something works on a device until the owner confirms it.
- Run tests and type checks before calling a task done.
- **Coverage targets** (owner, 2026-12-31) are in each package's `vitest.config.ts`: 95% of lines and 90% of branches for the API, engine and art, 90% and 80% for the web app. `pnpm test` fails below them, so CI and `pnpm release` do too. Never lower a target or exclude a file to get past one: write the test. `coverage/index.html` in each package shows the gaps.
- For anything that changes how the app looks, use the `ui-change` skill. `pnpm art:check` lists which pictures changed, and `pnpm shots` puts phone-size screens on one sheet. Use them instead of writing a new script.
- Commit in small steps. Keep this file current when a decision changes.
- Always push finished changes to prod, without asking again (owner's instruction, 2026-12-30). Once tests and type checks pass: commit, then run `pnpm release` from the repo root. It tests, builds, updates staging and stops if that fails, deploys, pushes the current branch to GitHub and checks the live site without changing real data. It stops if migrations are pending; review them before using `--migrate`.
- GitHub Actions runs type checks, tests and the build on every pull request and push to `master`. A Dependabot PR merges itself when they pass if every update in it is a patch or a minor from 1.0 up, or it fixes a high or critical vulnerability (`.github/dependabot.yml`, the `decide` and `merge` jobs in `ci.yml`). Merging never deploys: run `pnpm release` for that.
- `pnpm release` never updates the iPhone app itself, only the website it shows. After changes in `ios/`, the owner runs `pnpm release:ios` on their Mac to upload to TestFlight. Ask before running it, because it reaches testers.
- Still ask first before a deploy that would alter or delete live data, such as a destructive migration, or that changes tokens.
- Capture lessons as part of the fix. When a bug reaches a device, a check misses something, or a tool behaves unexpectedly, add it to "Lessons learnt" (here, or in the folder's own `CLAUDE.md`) in the same commit, without being asked.

## Lessons learnt

One or two lines each: what happened, then what to do. Add only what the code doesn't make obvious and would cost time again. Prefer a test or a script check where one is possible, and then name it here. Merge duplicates and delete lessons that no longer apply.

**Deploys**
- Other sessions merge pull requests too. Pull before `pnpm release`, and read new migrations before `--migrate`. Save a restore point with `wrangler d1 time-travel info DB`, and compare row counts afterwards.
