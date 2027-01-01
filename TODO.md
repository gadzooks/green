# To do

Updated 2027-01-01. Milestones are in `CLAUDE.md`. This is what's waiting, in suggested order.

## Next: get the app to family through TestFlight

Steps and details are in `docs/iphone.md`. In order:

- [x] Sign in to Xcode, run `pnpm release:ios --check`, then `pnpm release:ios`. Uploaded 1.0 (261231.1704) with the widget on 2026-12-31.
- [ ] **Owner:** in App Store Connect, look for agreements waiting under Business, and fill in Test Information. The privacy policy is https://grow.karwande.workers.dev/privacy.
- [ ] **Owner:** create an invitation for a person called Reviewer. Use the code to get their write token, take them out of their forest, and give Apple the token as the password. Invite codes expire, so they won't do.
- [ ] **Owner:** create the internal group, then the external one, add the build and choose Submit Review.
- [ ] Once approved, create the public link, set `TESTFLIGHT_URL` in `apps/web/src/api.ts` and run `pnpm release`. Invitations then show how to install the app.
- [ ] After the review, remove Reviewer under Settings, People.

## Check on the iPhone

- [ ] The new habitats, animals and seeds, after the next `pnpm release`: they draw quickly, and the clearing doesn't feel crowded.
- [ ] Log a first workout and weigh-in on the live site.
- [ ] Health sync, also in the background.
- [ ] Reminders, and "Your tree grew" after a workout syncs with the app closed. Tested only in the simulator. It needs a build made after 2027-01-01.
- [ ] The native widget in both sizes, including offline and after a Health sync. It needs a build made after 2026-12-30 21:40.
- [ ] An invitation link: "I already have the FitGrove app" opens the app and joins. Tested only in the simulator.
- [ ] Admin mode, from a new person to a planted tree.
- [ ] The one-screen layout: nothing scrolls, pinching goes in and out without zooming the page, and the new landscapes draw quickly.
- [ ] The forest: smooth animation, battery use, flicking a workout, and sharing the "Seed to today" clip.
- [ ] The replay: open the app after a few workouts have synced, and see whether it runs smoothly and at a good pace.

## Turn on the daily database check

The check runs on GitHub every morning and opens an issue before the database nears a free plan limit, or when queries get slow. It is live, but **checks nothing until both secrets exist**. What it measures is under "Watching database use" in `docs/deploy.md`.

- [ ] **Owner:** in Cloudflare, open My Profile, API Tokens, Create Token, Custom token. Give it one permission: Account, Account Analytics, Read. Copy the token, because it is shown only once.
- [ ] **Owner:** get the account ID with `pnpm --filter @grow/api exec wrangler whoami`.
- [ ] **Owner:** save both from the repo, in your own terminal. Each command asks for the value, so it stays out of the shell history and out of chat:

  ```sh
  gh secret set CLOUDFLARE_ANALYTICS_TOKEN
  gh secret set CLOUDFLARE_ACCOUNT_ID
  ```
- [ ] Run it once with `gh workflow run usage.yml`, then read the log with `gh run view --log`. It should list up to 7 days of rows and query times. The request to Cloudflare has never run with a real token, so fix the query in `scripts/usage.ts` if it fails.
- [ ] Compare a day with `pnpm wrangler d1 info DB` in `apps/api`. The numbers should be similar, but that command counts the last 24 hours, not a UTC day. On 2026-12-31 it showed 18,625 rows read, 0.4% of the daily limit.
- [ ] Before open sign-up: divide the rows read by the number of active people, and use that to set the cap (now a guess of 50, in `docs/open-sign-up.md`).

## On hold or only if needed

- [ ] Garmin is on hold (owner, 2026-12-30). When it resumes:
  - [ ] **Owner decides the signing key.** `~/garmin-key/developer_key.der` exists (created 2026-12-27) but hasn't been used for FitGrove. Simulator builds used a temporary key.
  - [ ] Build with that key, copy the watch face to the Forerunner 970, and confirm it shows the tree (`docs/garmin.md`). Check whether macOS shows the watch as a drive.
- [ ] Only without the app: paste the current `widget/grow.js` into Scriptable and confirm it shows the tree (`docs/widget.md`).
- [ ] Only if the app falls short: check how Shortcuts shows a workout's start and duration ("Check first" in `docs/shortcut.md`), then build the Shortcut and its automation.

## To build

- [ ] Open sign-up (owner, 2026-12-31): start on your own or by invitation, without tokens. The steps are in `docs/open-sign-up.md`.
  - [x] 1. Separate forests, live since 2026-12-31
  - [ ] 2. A sign-in for each device
  - [x] 3. Anyone can invite, and people can be in several forests
  - [ ] 4. Start on your own with Apple, with the new privacy policy. Needs a new iPhone build.
- [ ] Stop a synced workout from coming back after it is deleted in FitGrove.
- [ ] Let someone undo a planting made by mistake.
- [ ] Add database checks to the older tables (dates, sources). They need rebuilding, so take a backup first.
- [x] iPhone app: reminders, and news when a synced workout grows the tree (2027-01-01). Needs a new build.
- [ ] iPhone app: a native Apple Health screen. Like the reminders, it helps against Apple's rule on repackaged websites (guideline 4.2) if the app ever goes public.
- [ ] A later release: drop `people.forest_id` and `people.sharing`, which nothing reads since the `members` table.
- [ ] Tell someone they were cheered while the app is closed. This needs push notifications.
- [ ] Android app with Health Connect, after the iPhone app works on a real phone.
- [ ] M3: history, weight trend, data export. The always-on watch view is already built.
- [ ] After the beta: reset both owner tokens (the write token was shown in chat on 2026-12-30).
