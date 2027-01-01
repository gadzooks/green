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
| `GET /v1/me` | read | Name, whether this is the owner, and whether Apple is added |
| `POST /v1/join` | none | Trade an invite code for tokens |
| `POST /v1/apple` | none | Sign in with Apple, `{"token", "nonce"}`. Answers `{"new": true}` for an unknown account. Sent again with a `name`, it starts a tree |
| `PUT /v1/me/apple` | write | Add Apple to a tree that began with an invitation, or the owner's |
| `DELETE /v1/session` | write | Sign out this device, and anything using its tokens |
| `GET /v1/forest?id` | write | One of your forests, the list of them, invitations for you, and recent cheers |
| `PUT /v1/forest` | write | Your name, and what you share in one forest. Also accepts an invitation |
| `POST /v1/forests`, `PUT /v1/forests/:id` | write | Start a forest. Rename one you started |
| `DELETE /v1/forests/:id` | write | Delete a forest you started, for everyone in it |
| `POST /v1/forests/:id/members` | write | Invite someone from another of your forests, `{"personId": 2}` |
| `DELETE /v1/forests/:id/members/:personId` | write | Take someone out of a forest you started. The body repeats their name |
| `DELETE /v1/forests/:id/me` | write | Leave a forest, or turn down an invitation |
| `POST /v1/forests/code` | write | Someone who already has a tree opened an invitation link |
| `POST /v1/cheers` | write | Cheer for another member, `{"personId": 2}` |
| `DELETE /v1/me` | write | Delete everything about yourself. Not for the owner |
| `POST /v1/invites` | write | A code for someone new, `{"name": "Sam", "forestId": 1}`. With `personId` it replaces lost tokens, for the owner only |
| `GET /v1/people` | owner's write | List people |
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

**Forests** (several per person since 2026-12-31, owner): `members` says who is in which forest and what they share there: `none`, `growth` or `leaves`.

- **`none` means invited but not in yet.** They see nobody there, and nobody sees them. Any query about members must exclude it. `isMember` and `together` do.
- **Any query that crosses people must go through `members`.** People in Family and in Friends must never learn about each other through someone who is in both. Give the same answer for someone outside your forests and someone who doesn't exist.
- Any member can invite. People you already share a forest with get an invitation in the app, which names the forest and who is in it. Anyone else gets a code. New people start at `growth`, and first-run setup tells them so.
- Whoever started a forest can rename it, delete it and remove people. Deleting touches nobody's tree or logs. When they leave, it passes to whoever has been there longest. A forest nobody is in is deleted (`tidyForests`).
- Leaving or being removed also cancels the codes that person sent for the forest.
- Limits: 20 people in a forest and 10 forests for a person, because every look at a forest reads its members' logs. Someone can have started 3 at a time (owner, `MAX_STARTED` in the engine), counting any passed to them.
- `/v1/forest` returns name, tree, season, stage, growth and planted trees, and leaf health only for `leaves`, because leaf health hints at someone's goal. Never add weights, water, steps, goals, calories or workout details. Its type is shared through `packages/engine/src/forest.ts`.
- `people.forest_id` and `people.sharing` are old and unread.

**Cheers:** one tap, no text, at most once a day for each friend, and only between people who share a forest. Only the person cheered sees it, with the sender's name, for 2 days. It isn't tied to a workout, so it says nothing about who did or didn't exercise. Never show counts, rankings or who hasn't cheered. Rows are deleted after 7 days, when the next cheer is sent. The table has two people in it, so deleting someone clears both columns.

**Sign in with Apple** (`apple.ts`): checks the signature, issuer, app, expiry and nonce, and keeps only a hash of Apple's id. The page sends Apple the hash of the nonce and the server the nonce itself, so a token alone is no use. Someone new gets a forest of their own. Past 50 people (`MAX_PEOPLE`) nobody new can start, but signing in and invitations still work.

**Limits on signing in:** 20 tries a minute for each address on `/join`, `/apple` and `/me/apple`, counted by Cloudflare's rate limiter (`SIGN_INS`), not the database. It reacts late (about 120 quick tries on staging), so never rely on it for an exact limit.

**Auth:** each device has two random bearer tokens, in `tokens`. Signing in adds a pair and never replaces others. Only a code that replaces lost access removes them all. `people.read_hash` and `write_hash` are written for new people but never read, so the release can be undone. The read token goes on the widget and watch, and the write token goes in the PWA and Shortcut. The write token can also read. Never put tokens in URLs, logs or git.

**Every request:** at most 256 KB, and HTTPS only on `workers.dev`. Local servers may use HTTP. Headers for pages and files come from `apps/web/headers.ts`, and Cloudflare doesn't add those to API replies, so `index.ts` sets its own.

## Lessons learnt

The rules for adding one are in the root file.

- SQLite reuses the id of a deleted person, so anything destructive must check more than the id.
