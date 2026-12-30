# Grow: a tree that tracks workouts and calories

A small private app: the owner and people they invite, each with a separate tree. Workouts and on-target eating grow a tree from a seed. Misses make it droop, and it can always recover. The same tree appears in a React PWA, an iPhone Home Screen widget and a Garmin Forerunner 970 watch face.

The owner is a senior software engineer. Be direct, and skip the basics except for Monkey C and iOS Shortcuts.

## Priorities

1. **End to end before depth.** Get an ugly tree onto all three screens before improving any one of them.
2. **Free to run.** No paid services, Apple Developer membership or Garmin Connect+.
3. **The server owns the tree.** Clients only draw what `/v1/tree` returns. No game rules in clients.
4. **Targets are settings, not constants.**

Not in v1: open sign-up, social features (nobody sees another person's tree), native Swift, App Store or Connect IQ store release, food database, barcode scanning.

## Architecture

```
Garmin watch -> Garmin Connect -> Apple Health --+
Food logger --------------------> Apple Health --+-> iOS Shortcut -> POST /v1/ingest/health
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
- iPhone widget: one Scriptable JS file
- Worker tests: `@cloudflare/vitest-plugin`, the new name for `@cloudflare/vitest-pool-workers`
- Watch: Monkey C, Connect IQ SDK 9.3.1, product ID `fr970` (confirmed in the installed SDK)

```
apps/api/        Hono routes, D1 migrations
apps/web/        React PWA
packages/engine/ Pure game rules, no I/O
packages/art/    SVG tree generator and PNG export script
widget/          Scriptable script
garmin/          Connect IQ project
docs/            Setup steps for the Shortcut, widget and watch
```

## Settings

All editable in the PWA. First run asks for the ones marked required.

| Setting | Default |
|---|---|
| `calorieTarget` (kcal/day) | none, required |
| `calorieTolerancePct` | 10 |
| `weeklyWorkoutTarget` | 3 |
| `minWorkoutMinutes` | 20 |
| `goalWeight` | none, optional |
| `units` (`lb` or `kg`) | `lb` |
| `weekStartsOn` | Monday |
| `timezone` (IANA) | from browser, required |

- `goalWeight` is stored in kg as `goalWeightKg`. `weekStartsOn` is stored as 0 (Sunday) to 6.
- Settings are versioned by `effectiveFrom` date. Changing a target today must not rescore past days.
- Current weight is a dated log entry, not a setting. "Current" means the latest entry. Store kg and convert for display.
- Show a non-blocking warning for a calorie target below 1,200, suggesting a check with a clinician. Keep the threshold in one constant.

## Game rules

`packages/engine` exports a pure function: `(settingsVersions, logs, now) -> TreeState`. Recompute from the logs every time and do not store running totals. This makes late syncs and corrections safe.

Two separate values:

- **Growth** starts at 0. No rule subtracts from it. It falls only if a log is corrected or deleted.
- **Health** starts at 80 and is clamped to 10-100 after every change. The tree never dies.

| Event | Growth | Health |
|---|---|---|
| Day with at least one qualifying workout | +10 | +5 |
| Day's calories within range (inclusive) | +5 | +5 |
| Day's calories above range | 0 | -8 |
| Day's calories below range | 0 | 0 |
| Day with no calories logged | 0 | 0 |
| Each workout short of the weekly target, at week end | 0 | -10 |

- Range is `calorieTarget` plus or minus `calorieTolerancePct`.
- Workouts score immediately, at most one per day. Beyond `weeklyWorkoutTarget + 2` days in a week they score nothing, so overtraining earns no extra.
- Calories score only after the day ends in the user's timezone. Today is shown as pending.
- A week settles after its last day ends. A partial first week has no shortfall penalty.
- The tree starts on the date of the first settings version. Earlier logs are kept but never score.
- Order within a day: workout, calories, then the week-end shortfall.
- Rest days are never penalized individually.
- Weight never affects the tree, because daily weight is noisy. Show it as a trend.

**Stage by growth:** 0 seed (0), 1 sprout (20), 2 seedling (60), 3 sapling (140), 4 young tree (280), 5 full tree (500).

**Condition by health:** thriving (75+), okay (50-74), drooping (25-49), wilted (below 25).

Keep these numbers in one config object, since they will need tuning.

### Required test fixture

Target 2,000 kcal, 10% tolerance, 3 workouts a week, starting on a Monday:

| Day | Workout | Calories | Growth | Health |
|---|---|---|---|---|
| Mon | yes | 1,900 | 15 | 90 |
| Tue | no | 2,200 | 20 | 95 |
| Wed | yes | 2,000 | 35 | 100 |
| Thu | no | 2,600 | 35 | 92 |
| Fri | no | 1,800 | 40 | 97 |
| Sat | no | none | 40 | 97 |
| Sun | no | 2,000 | 45 | 90 |

Values are after each day settles. Sunday reaches 100, then loses 10 for one missed workout. Result: sprout, thriving.

Also test: DST changes, day boundaries by timezone, a settings change mid-history, re-ingesting the same data, and a late sync into a settled week.

## API

| Route | Token | Purpose |
|---|---|---|
| `GET /v1/tree` | read | State for all clients |
| `GET /v1/history?from&to` | write | Logs and daily scores |
| `GET`, `PUT /v1/settings` | write | Settings |
| `POST /v1/workouts`, `DELETE /v1/workouts/:id` | write | Manual workouts |
| `PUT /v1/calories/:date` | write | Manual daily total |
| `PUT /v1/weight/:date` | write | Weight entry |
| `POST /v1/ingest/health` | write | Shortcut sync |
| `GET /v1/me` | read | Name, and whether this is the owner |
| `POST /v1/join` | none | Trade an invite code for tokens |
| `GET /v1/people`, `POST /v1/invites` | owner's write | List people, create codes |

`/v1/tree` must stay tiny, because the watch parses it in a memory-limited background process:

```json
{"v":1,"stage":1,"cond":"thriving","health":90,"growth":45,"next":60,"asOf":1798351200}
```

`next` is `null` at the last stage. `asOf` is Unix seconds.

Ingest payload:

```json
{
  "calories": [{"date": "2026-12-26", "kcal": 1950}],
  "workouts": [{"start": "2026-12-26T08:00:00-08:00", "minutes": 42, "type": "Running"}]
}
```

- Ingest is idempotent. Calories are the full total for a date, never a delta. Workouts are keyed by source and start time.
- A manual calorie entry overrides a synced one.
- Treat missing or zero calories as not logged.
- Shortcuts often sends numbers as strings, so coerce and validate them. Return a clear error naming the bad field.

**People:** every log and setting belongs to one person, and every query is filtered by the person the token identifies. The owner is person 1, whose tokens are Worker secrets. Everyone else joins with a one-time invite code that expires after 7 days, and only SHA-256 hashes of their tokens and codes are stored. A replacement code for an existing person issues new tokens and stops the old ones when it is used. The app tells people that the owner runs the server and could read their data.

**Auth:** each person has two random bearer tokens. The read token goes on the widget and watch, and the write token goes in the PWA and Shortcut. The write token can also read. Never put tokens in URLs, logs or git.

## Art

- One SVG generator, `(stage, condition) -> SVG`, giving 24 images. Original artwork.
- A build script exports PNGs: one set served by the Worker for the widget, and one sized for the watch and bundled in the app.
- Images are served as public static files at `/art/{stage}-{cond}.png`, with no token.
- Use placeholder shapes until M3. Each stage and condition must be distinguishable at watch size, and not by color alone.

## Client notes

**Scriptable widget**
- API docs are at `https://scriptable.app/docs/`. The old `docs.scriptable.app` page links are dead.
- iOS cannot show a PWA as a widget. Scriptable runs JS that builds a native one.
- It does not draw SVG directly, so load the PNG.
- iOS decides when widgets refresh. Set `refreshAfterDate`, but expect lag.
- Cache the last state and image. On failure, show them with their age.
- Keep the token in Scriptable's Keychain. Tapping the widget opens the PWA.

**Garmin watch face**
- Fetch through a background service with `makeWebRequest`. The minimum interval is 5 minutes, so use 15.
- Background runs stop after 30 seconds and have very little memory. Keep that code minimal and annotate it `(:background)`.
- Return data with `Background.exit`, save it to `Storage`, and draw from there. Never fetch while drawing.
- Requests go through the paired phone, so offline is normal. Show the last state, with a small marker after 6 hours.
- The `fr970` screen is 454x454. Memory limits are 128 KB for the watch face and 64 KB for its background service.
- Load only the current tree image.
- The display is AMOLED. Provide a low-power always-on view with few lit pixels to respect burn-in limits.
- Editing settings on a sideloaded app is awkward. Put the API URL and read token in a gitignored resource file, with a committed example.

**Apple Health sync**
- A web app cannot read Apple Health, so an iOS Shortcut does it.
- Send the last 7 days each run. Idempotent ingest makes this safe.
- Health data is unavailable while the phone is locked. Trigger the Shortcut when an app is opened or closed, such as the food logger, not at a fixed time.
- Garmin Connect must have Apple Health sharing turned on.
- Check early that Shortcuts exposes workout start and duration on the owner's iOS version. If not, use a free Health export app or keep manual workout logging.

## Milestones

Open items and pending decisions are in `TODO.md`.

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
- [ ] Shortcut sends calories and workouts, with setup documented in `docs/`

**Done when:** a Garmin workout and a food log update the tree with no manual entry.

### M3: Polish
- [ ] Final art and growth animation in the PWA
- [ ] History, streaks and weight trend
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
- Commit in small steps. Keep this file current when a decision changes.
