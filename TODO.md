# To do

Saved 2026-12-30. Milestones are in `CLAUDE.md`. This is what's waiting, in suggested order.

## Needs the owner's decision

- [ ] **Choose the Garmin signing key.** `~/garmin-key/developer_key.der` exists (created 2026-12-27) but hasn't been used for Grow. Simulator builds used a temporary key.
- [ ] **Push `m0-walking-skeleton` to GitHub.** This Mac has the only copy of the work.

## Needs the owner's devices

- [ ] Log a first workout and weigh-in on the live site.
- [ ] Paste the current `widget/grow.js` into Scriptable, set up the widget, and confirm it shows the tree (`docs/widget.md`).
- [ ] Build with the chosen key, copy the watch face to the Forerunner 970, and confirm it shows the tree (`docs/garmin.md`). Check whether macOS shows the watch as a drive.
- [ ] On the iPhone, check how Shortcuts shows a workout's start and duration ("Check first" in `docs/shortcut.md`). This decides whether workouts can sync.
- [ ] Build the Shortcut and its automation (`docs/shortcut.md`).

## To build

- [ ] Let the owner remove a person, and let people delete their own data. Do this before inviting more than one or two people.
- [ ] Stop a synced workout from coming back after it is deleted in Grow.
- [ ] Sync weight from Apple Health, so weigh-ins don't need typing.
- [ ] M3: history, streaks, weight trend, data export. The always-on watch view is already built.
- [ ] After the beta: turn the sliders on the main screen back into progress bars, and reset both owner tokens (the write token was shown in chat on 2026-12-30).
