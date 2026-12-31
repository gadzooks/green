# API, people and privacy

The root `CLAUDE.md` still applies. Settings and game rules are in `packages/engine/CLAUDE.md`.

## Routes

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

**Family forest** (added 2026-12-30): `people.sharing` is `none`, `growth` or `leaves`. Invited people start at `growth`, and first-run setup tells them so. The owner starts at `none`. Only members see members, and only those with the same `people.forest_id`. Everyone from before 2026-12-31 is in forest 1, and a new person goes to the forest their invite came from. Someone without a forest sees nobody. Any query that crosses people must filter by forest. `/v1/forest` is the one query that crosses people. It returns name, tree, season, stage, growth and planted trees, and leaf health only for `leaves`, because leaf health hints at someone's goal. Never add weights, water, steps, goals, calories or workout details. Its type is shared through `packages/engine/src/forest.ts`.

**Cheers:** one tap, no text, at most once a day for each friend, and only between current members. Only the person cheered sees it, with the sender's name, for 2 days. It isn't tied to a workout, so it says nothing about who did or didn't exercise. Never show counts, rankings or who hasn't cheered. Rows are deleted after 7 days, when the next cheer is sent. The table has two people in it, so deleting someone clears both columns.

**Auth:** each person has two random bearer tokens. The read token goes on the widget and watch, and the write token goes in the PWA and Shortcut. The write token can also read. Never put tokens in URLs, logs or git.

**Every request:** at most 256 KB, and HTTPS only on `workers.dev`. Local servers may use HTTP. Headers for pages and files come from `apps/web/headers.ts`, and Cloudflare doesn't add those to API replies, so `index.ts` sets its own.

## Lessons learnt

The rules for adding one are in the root file.

- SQLite reuses the id of a deleted person, so anything destructive must check more than the id.
