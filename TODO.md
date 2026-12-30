# To do

Saved 2026-12-30. Milestones are in `CLAUDE.md`. This is what's waiting, in suggested order.

## Needs the owner's decision

- [ ] **Deploy the current version.** Not live yet: the Apple Health endpoint, and the fix that updates open apps automatically. No database change. Steps are under "Later deploys" in `docs/deploy.md`. Each device may need one last hard reload afterwards.
- [ ] **Choose the Garmin signing key.** `~/garmin-key/developer_key.der` exists (created 2026-12-27) but hasn't been used for Grow. Simulator builds used a temporary key.
- [ ] **Push `m0-walking-skeleton` to GitHub.** This Mac has the only copy of the work.

## Needs the owner's devices

- [ ] Finish "Plant your tree" on the live site and log a first workout. If the old version still shows, hard reload (Cmd+Shift+R in Chrome).
- [ ] Set up the iPhone widget and confirm it shows the tree (`docs/widget.md`).
- [ ] Build with the chosen key, copy the watch face to the Forerunner 970, and confirm it shows the tree (`docs/garmin.md`). Check whether macOS shows the watch as a drive.
- [ ] On the iPhone, check how Shortcuts shows a workout's start and duration ("Check first" in `docs/shortcut.md`). This decides whether workouts can sync.
- [ ] After the deploy, build the Shortcut and its automation (`docs/shortcut.md`).

## To build

- [ ] Let the owner remove a person, and let people delete their own data. Do this before inviting more than one or two people.
- [ ] Stop a synced workout from coming back after it is deleted in Grow.
- [ ] M3: final art and growth animation, history, streaks, weight trend, data export. The always-on watch view is already built.
