# FitGrove: a tree that tracks workouts and calories

A small private app: the owner and people they invite, each with a separate tree. Family members show theirs in a shared forest, and can leave it. Workouts grow a tree from a seed, and a goal each person chooses (water, steps, weight loss or none) fills out its leaves. It can always recover. The same tree appears in a React PWA, an iPhone app, an iPhone Home Screen widget and a Garmin Forerunner 970 watch face.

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
4. **Targets are settings, not constants.**

Not in v1: open sign-up, social features beyond the family forest and its cheers, App Store or Connect IQ store release, food database, barcode scanning.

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
packages/art/    SVG tree generator and PNG export script
widget/          Scriptable script
ios/             iPhone app. `project.yml` generates `Grow.xcodeproj` with XcodeGen; commit both
garmin/          Connect IQ project
docs/            Design decisions, deploying, and setup steps for the Shortcut, widget and watch
```

## Settings

All editable in the PWA. First run asks for the ones marked required.

| Setting | Default |
|---|---|
| `tree` (`sequoia`, `rainforest`, `oak`, `cypress`, `banyan`) | `sequoia` |
| `season` (`home`, `golden`, `winter`) | `home` |
| `calorieTarget` (kcal/day) | none, optional |
| `calorieTolerancePct` | 10 |
| `weeklyWorkoutTarget` | 3 |
| `minWorkoutMinutes` | 20 |
| `leafGoals` (any of `weight`, `water`, `steps`) | none |
| `goalWeight` | none, only for `weight` |
| `waterTargetMl` | 2000 |
| `stepTarget` | 8000 |
| `units` (`lb` or `kg`) | `lb` |
| `weekStartsOn` | Monday |
| `timezone` (IANA) | from browser, required |

- `leafGoals` replaced a single `leafGoal`, which `validate.ts` still reads from old settings and old apps. Settings from before both get `weight` if they have a goal weight, otherwise no goal.
- Stored settings are JSON, so `store.ts` runs the same checks on the way out as `validate.ts` does on the way in. Damaged settings fail loudly.
- `goalWeight` is stored in kg as `goalWeightKg`. `weekStartsOn` is stored as 0 (Sunday) to 6.
- Settings are versioned by `effectiveFrom` date. Changing a target today must not rescore past days.
- Current weight is a dated log entry, not a setting. "Current" means the latest entry. Store kg and convert for display.
- Show a non-blocking warning for a calorie target below 1,200, suggesting a check with a clinician. Keep the threshold in one constant.

## Game rules

Changed 2026-12-30 at the owner's request: growth is workouts only. Changed again the same day: leaf health follows the person's `leafGoals`, because not everyone is losing weight.

`packages/engine` exports pure functions: `computeTree(settingsVersions, logs, now)` for clients, and `computeProgress` for the PWA. Recompute from the logs every time and do not store running totals. This makes late syncs and corrections safe.

**Growth** is the number of workouts that count.
- At most one a day, of at least `minWorkoutMinutes`.
- Beyond `weeklyWorkoutTarget + 2` days in a week they don't count, so overtraining earns nothing.
- It falls only if a log is corrected or deleted. Missed workouts cost nothing.

**Leaf health** (25 to 100) depends on `leafGoals`. Everyone starts at 75 or above, and `leavesFor` in `packages/art` draws 75 as a lush tree.
- No goal: always 100.
- Several goals: each adds or removes its own points from 75, and the sum stays within 25 to 100. Never average them, because then following another goal would thin the leaves.
- `water` and `steps`: 75, plus up to 25 for the last 7 days. Five full days earn all of it, and part of a day earns part. Missed days take nothing away.
- `weight`: as below.

**With the weight goal**, it shows weight now, compared with the first weigh-in and `goalWeightKg`.
- It uses the average of the week up to the latest weigh-in, because daily weight is noisy.
- 75 at the starting weight, 100 at the goal. It is also 75 before the first weigh-in.
- Loss faster than 1% of the starting weight per week earns nothing extra. Going below the goal earns nothing extra.
- Each 1% above the starting weight costs 10. Someone already at their goal starts at 100.
- It has no memory, so it always recovers. The tree never dies.

**Planting:** a fully grown tree can be planted for good. `plantings.through` is the date of its last workout, and growth counts only later ones. It stays computed from the logs, so a late sync reaches the tree that was growing then.

**Resting:** after 7 days without a workout, `computeProgress` says `resting`, and the next workout is a `welcomeBack`. It costs nothing, and the app never mentions missed days.

**Gifts** fill the clearing around a young tree: `CONFIG.gifts` lists one for nearly every workout up to the sapling, because stages alone leave long gaps in the first weeks. Later ones come at most 6 workouts apart until the full tree, and live in the tree, the sky or on earlier gifts, because the ground is full. The two that glow, the campfire and the fairy lights, come early (workouts 3 and 5). They follow growth, so nothing is stored, and a planted tree's successor starts with only the watering can. That one is there at 0 workouts, as a newcomer's first reward: after first-run setup it waits wrapped until they tap it. `untilReward` says how many workouts until something new, never what. The goals behind the acorn show a wrapped present, and My tree previews only the tree, so rewards stay a surprise (owner's decision). Tapping your own tree gives a hint (`hints.ts`) that teases what is next and never names it; a test checks that. A friend's tree up close shows only gifts you already have, for the same reason.

**Admin mode** (Settings, owner only) runs the whole app on made-up data, to see every gift, animal, kind of tree, season, hour and forest size. "All five trees side by side" grows every kind at once. `sandbox.ts` answers like the API and scores with the real engine, in memory. It must never contact the server, the phone app or saved storage. When you add an API call, add it there too; the types enforce it.

**Weeks** replace streaks (owner's decision, 2026-12-30). `computeProgress` returns the last 8 `weeks`, `activeWeeks` ever and workouts this `month`. A quiet week is only a bud, and `activeWeeks` never falls or starts over. Never build a count that resets.

**Animals** arrive with stages and never leave. Every tree gets the same six, one per stage, and two that no other kind has, at stages 3 and 4 (owner, 2026-12-30). `animals.ts` in the engine decides who arrives and when. They don't react to leaf health, so nobody loses one by gaining weight.

**Surprises:** `surpriseOn(date)` picks about one day in six for a fox, or a rainbow by day and shooting stars by night. It depends only on the date, so the whole family sees the same one and it can't become a streak.

**Showing progress:** the app keeps the last tree each person saw on their device. When several workouts arrive at once, or any since another day, it replays them one at a time from that tree to the real one (`comeback.ts`), at most 6 steps, then sums them up with a way to watch again. One workout logged live makes the tree swell and settle, because its real growth is too small to see on a big tree. Every workout also adds a flower that never goes away, and the newest one glows. The summary never mentions days missed.

**Guests:** half a day's target of water or steps brings a small visitor for that day (`guestOn`), so days without a workout have something too. It works for every leaf goal, a workout doesn't send it away, and the date picks which one comes, so there is nothing to collect. Only `/v1/progress` returns it, never the forest, because it hints at someone's logs.

**Calories** are optional records. They are labeled against the target but never change the tree.

The tree starts on the date of the first settings version. Earlier workouts are kept but don't count. Days end in the user's timezone.

**Stage by workouts:** 0 seed (0), 1 sprout (2), 2 seedling (6), 3 sapling (14), 4 young (28), 5 mature (50), 6 full giant (80). The last three are named after the tree. A banyan (`ENDLESS_TREE`) stays at stage 6 but keeps spreading with every workout: `sizeFor` goes on from 1 toward 2. It can still be planted. The widget and watch show its picture at 80.

**Condition by leaf health:** flourishing (90+), thriving (70-89), thirsty (45-69), wilting (below 45).

Keep these numbers in one config object, since they will need tuning.

### Required test fixture

Weight goal of 90 kg, 3 workouts a week, starting on a Monday. Workouts on days 1, 3 and 10. Weigh-ins of 100, 99 and 98 kg on days 1, 8 and 15:

| Day | Growth | Leaf health |
|---|---|---|
| 1 | 1 | 75 |
| 3 | 2 | 75 |
| 8 | 2 | 78 |
| 10 | 3 | 78 |
| 15 | 3 | 80 |

Result: sprout, thriving.

Also test: DST changes, day boundaries by timezone, a settings change mid-history, re-ingesting the same data, and late syncs.

## API

| Route | Token | Purpose |
|---|---|---|
| `GET /v1/tree` | read | State for all clients |
| `GET /v1/progress` | write | This week's workouts, recent weeks, and start, average and goal weight |
| `GET /v1/history?from&to` | write | Logs and daily scores |
| `GET`, `PUT /v1/settings` | write | Settings |
| `POST /v1/workouts`, `DELETE /v1/workouts/:id` | write | Manual workouts |
| `PUT /v1/calories/:date` | write | Manual daily total |
| `PUT /v1/weight/:date` | write | Weight entry |
| `PUT /v1/daily/:kind/:date` | write | The day's total `water` (ml) or `steps` |
| `POST /v1/plantings` | write | Plant a fully grown tree and start a new seed |
| `POST /v1/ingest/health` | write | Shortcut sync |
| `GET /v1/me` | read | Name, and whether this is the owner |
| `POST /v1/join` | none | Trade an invite code for tokens |
| `GET`, `PUT /v1/forest` | write | Members' trees, your forest name and sharing, and recent cheers for you |
| `POST /v1/cheers` | write | Cheer for another member, `{"personId": 2}` |
| `DELETE /v1/me` | write | Delete everything about yourself. Not for the owner |
| `GET /v1/people`, `POST /v1/invites` | owner's write | List people, create codes |
| `DELETE /v1/people/:id` | owner's write | Remove someone. The body repeats their name, because ids can be reused |

`/v1/tree` must stay tiny, because the watch parses it in a memory-limited background process:

```json
{"v":1,"tree":"oak","season":"home","stage":1,"cond":"thriving","health":80,"growth":4,"next":6,"asOf":1798351200}
```

`growth` and `next` are workouts, and `next` is `null` at the last stage. Never add weight values here, because a read token can see it. `asOf` is Unix seconds.

Ingest payload:

```json
{
  "calories": [{"date": "2026-12-26", "kcal": 1950}],
  "workouts": [{"start": "2026-12-26T08:00:00-08:00", "minutes": 42, "type": "Running"}],
  "water": [{"date": "2026-12-26", "amount": 1800}],
  "steps": [{"date": "2026-12-26", "amount": 9100}],
  "weights": [{"date": "2026-12-26", "kg": 80.5}]
}
```

- Ingest is idempotent. Calories, water and steps are the full total for a date, never a delta. Workouts are keyed by source and start time.
- A manual entry overrides a synced one.
- Treat missing or zero calories as not logged.
- Shortcuts often sends numbers as strings, so coerce and validate them. Return a clear error naming the bad field.

**People:** every log and setting belongs to one person, and every query is filtered by the person the token identifies. The owner is person 1, whose tokens are Worker secrets. Everyone else joins with a one-time invite code that expires after 2 days, and only SHA-256 hashes of their tokens and codes are stored. Invitations are links ending in `#join=CODE` that join by themselves. The part after `#` never reaches the server. On an iPhone the link doesn't join in Safari, whose storage is separate. It offers the app through `grow://join?code=`, or Add to Home Screen. Once `TESTFLIGHT_URL` in `apps/web/src/api.ts` is set, it leads with installing the app. A replacement code for an existing person issues new tokens and stops the old ones when it is used. The app tells people that the owner runs the server and could read their data.

**Deleting** someone removes their rows from every table, plus all spent invites, which hold names. A new table with a `person_id` must be added to `TABLES` in `people.ts`; a test fails if a table is missed. The privacy policy is `apps/web/public/privacy.html`, served at `/privacy`. Update it and its date whenever what is stored or shared changes.

**Family forest** (added 2026-12-30): `people.sharing` is `none`, `growth` or `leaves`. Invited people start at `growth`, and first-run setup tells them so. The owner starts at `none`. Only members see members. `/v1/forest` is the one query that crosses people. It returns name, tree, season, stage, growth and planted trees, and leaf health only for `leaves`, because leaf health hints at someone's goal. Never add weights, water, steps, goals, calories or workout details. Its type is shared through `packages/engine/src/forest.ts`.

The forest is the first screen, and shows only your own tree until you join. Tapping any tree, or spreading two fingers over it, goes up close (`pinch.ts`). Closing them, or the Forest plank, goes back. Up close, your own tree has lanterns that hold each week's workouts, which only you see. A friend's (`FriendScreen.tsx`) shows only what `/v1/forest` returns, with a button to cheer. The list of members and what you share is a page behind the forest's banner (`FamilyPage.tsx`).

**No scrolling** (owner, 2026-12-30): the forest and the tree screens fit one phone screen. The picture takes the space the panel leaves, and only one card shows at a time. Goals and calories are behind the acorn (`Acorn.tsx`), which fills toward the next stage. Check new things at 375x667.

**Cheers:** one tap, no text, at most once a day for each friend, and only between current members. Only the person cheered sees it, with the sender's name, for 2 days. It isn't tied to a workout, so it says nothing about who did or didn't exercise. Never show counts, rankings or who hasn't cheered. Rows are deleted after 7 days, when the next cheer is sent. The table has two people in it, so deleting someone clears both columns.

**Auth:** each person has two random bearer tokens. The read token goes on the widget and watch, and the write token goes in the PWA and Shortcut. The write token can also read. Never put tokens in URLs, logs or git.

## Art

- `packages/art/src/trees.js` draws the owner's four canvas trees and the banyan at any growth and leaf health. The PWA draws them live and animates changes.
- Every tree stands in its natural habitat, recolored for autumn and winter: the Sierra Nevada, an Amazon valley, English parkland, the Aegean coast, an Indian monsoon forest. Two trees must never share one (owner, 2026-12-30). Look up where a tree grows wild before adding one.
- **Each habitat can be changed on its own** (owner, 2026-12-30). `packages/art/src/habitats/<name>.js` has its colors, landscape and foreground. `apps/web/src/habitats/<name>.ts` has its animals: name, hint, drawing, and where they stand. Shared tools are in `paint.js`, `plants.js` and `brush.js`, and `animal.ts` and `sketch.ts`. Changing those affects every habitat.
- **Progress is data, the screen only draws it.** The engine says which stage, gifts and animals someone has, and what comes next (`nextReward`). It never says how they look, and `apps/web` never decides who has arrived.
- Seeds are in `seeds.js`, one for each tree.
- What moves on top (shared animals, light, surprises, rewards) is in `apps/web/src/effects.ts` and `wildlife.ts`, at 30 frames a second and only while visible. It stands still under reduced motion.
- The light follows the device's clock (`lightAt`): morning, midday, afternoon, evening and night, with the sun rising on the left and setting on the right. My tree can preview each. Gifts are in `gifts.ts`. Exported pictures are always in daylight.
- `pnpm art` uses the same code to export JPGs for clients that can't draw. The Worker serves `/art/{tree}-{season}-{stage}-{cond}.jpg` (420 files) as public static files, with no token.
- The watch app bundles the natural-season pictures only, cut round for its black screen.

## Client notes

**Scriptable widget** (the fallback for people without the app)
- API docs are at `https://scriptable.app/docs/`. The old `docs.scriptable.app` page links are dead.
- iOS cannot show a PWA as a widget. Scriptable runs JS that builds a native one.
- It does not draw SVG directly, so load the picture.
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

**iPhone app**
- The page passes the write token to the app with `tellApp` in `apps/web/src/native.ts`, and the app reports each sync with a `grow:health` event. Only the live site's main frame is trusted.
- `HealthSync` sends the last 7 days when the app opens and when iOS wakes it for new data. It never writes to Health in release builds.
- One value out of range makes the server refuse the whole request, so `GrowKit` skips those. Keep its limits the same as `validate.ts`.
- iOS never says whether reading was refused. It looks like there is no data.
- The widget (`ios/Widget`) reads the app's token from a shared Keychain group, so there is nothing to set up. It only calls `/v1/tree` and the pictures, and keeps the last tree for when it is offline. The app asks iOS to refresh it after a sync and when it closes.
- `ios/test.sh` runs the whole path in a new simulator against a throwaway local server. CI only builds the app.

**Apple Health sync with a Shortcut** (the fallback for people without the app)
- A web app cannot read Apple Health.
- Send the last 7 days each run. Idempotent ingest makes this safe.
- Health data is unavailable while the phone is locked. Trigger the Shortcut when an app is opened or closed, such as the food logger, not at a fixed time.
- Garmin Connect must have Apple Health sharing turned on.
- Check early that Shortcuts exposes workout start and duration on the owner's iOS version. If not, use a free Health export app or keep manual workout logging.

## Milestones

Open items and pending decisions are in `TODO.md`. The reasons behind the look and the rules are in `docs/design.md`.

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
- Commit in small steps. Keep this file current when a decision changes.
- Always push finished changes to prod, without asking again (owner's instruction, 2026-12-30). Once tests and type checks pass: commit, then run `pnpm release` from the repo root. It tests, builds, deploys, pushes the current branch to GitHub and checks the live site without changing real data. It stops if migrations are pending; review them before using `--migrate`.
- GitHub Actions runs type checks, tests and the build on every pull request and push to `master`. A Dependabot PR that fixes a high or critical vulnerability merges itself when they pass. Merging never deploys: run `pnpm release` for that.
- `pnpm release` never updates the iPhone app itself, only the website it shows. After changes in `ios/`, the owner runs `pnpm release:ios` on their Mac to upload to TestFlight. Ask before running it, because it reaches testers.
- Still ask first before a deploy that would alter or delete live data, such as a destructive migration, or that changes tokens.
- Capture lessons as part of the fix. When a bug reaches a device, a check misses something, or a tool behaves unexpectedly, add it to "Lessons learnt" in the same commit, without being asked.

## Lessons learnt

One or two lines each: what happened, then what to do. Add only what the code doesn't make obvious and would cost time again. Prefer a test or a script check where one is possible, and then name it here. Merge duplicates and delete lessons that no longer apply.

**Web and deploys**
- The app went blank after a deploy while Safari was fine (2026-12-30). The live site answers a missing file with the home page and "200 OK", so a phone that updates mid-deploy can save the wrong file offline for good. `vite.config.ts` gives every offline file a fingerprint, and `index.html` repairs a broken copy. Keep both.
- Safari, the Home Screen app and the iPhone app each keep their own offline copy and sign-in. "Works in Safari" says nothing about the app.
- A new install hides update bugs. For changes to saved data or the service worker, also test opening the new version over the old one.
- If saved data changes shape, change its key in `storage.ts`.
- Other sessions merge pull requests too. Pull before `pnpm release`, and read new migrations before `--migrate`. Save a restore point with `wrangler d1 time-travel info DB`, and compare row counts afterwards.

**Data**
- SQLite reuses the id of a deleted person, so anything destructive must check more than the id.

**iPhone**
- XcodeGen gives each target its own defaults, which override project-wide settings. `TARGETED_DEVICE_FAMILY` must be set on the target, or the build claims iPad support. Check the built `Info.plist`, not `project.yml`.
- `pnpm release:ios` needs Xcode signed in under Settings, Accounts. "No Accounts" means the owner must sign in at the Mac. An archive can succeed without it, so run `--check` first.
- A simulator must be running before `simctl uninstall`, and deleting the app leaves its Keychain items. Use a new simulator for a clean start.
- iOS hides a widget's text from UI tests while the Home Screen is being edited. Tap Done first.
