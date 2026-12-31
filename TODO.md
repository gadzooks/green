# To do

Saved 2026-12-30. Milestones are in `CLAUDE.md`. This is what's waiting, in suggested order.

## Needs the owner's decision

- [ ] **Choose the Garmin signing key.** `~/garmin-key/developer_key.der` exists (created 2026-12-27) but hasn't been used for FitGrove. Simulator builds used a temporary key.

## Needs the owner's devices

- [ ] Log a first workout and weigh-in on the live site.
- [ ] Paste the current `widget/grow.js` into Scriptable, set up the widget, and confirm it shows the tree (`docs/widget.md`).
- [ ] Build with the chosen key, copy the watch face to the Forerunner 970, and confirm it shows the tree (`docs/garmin.md`). Check whether macOS shows the watch as a drive.
- [ ] Check Health sync on the iPhone, also in the background (`docs/iphone.md`). The app itself runs there (2026-12-30).
- [ ] Put the app on TestFlight and set `TESTFLIGHT_URL` (`docs/iphone.md`).
- [ ] Garmin is on hold (owner, 2026-12-30).
- [ ] Only if the app falls short: on the iPhone, check how Shortcuts shows a workout's start and duration ("Check first" in `docs/shortcut.md`). This decides whether workouts can sync.
- [ ] Walk through Admin mode on the iPhone, from a new person to a planted tree.
- [ ] Check the forest on the iPhone: smooth animation, battery use, flicking a workout, and sharing the "Seed to today" clip.
- [ ] Check the one-screen layout on the iPhone: nothing scrolls, pinching goes in and out without zooming the page, and the new landscapes draw quickly.
- [ ] Check the replay on the iPhone: open the app after a few workouts have synced, and see whether it runs smoothly and at a good pace.
- [ ] Only if the app falls short: build the Shortcut and its automation (`docs/shortcut.md`).

## To build

- [ ] Stop a synced workout from coming back after it is deleted in FitGrove.
- [ ] Let someone undo a planting made by mistake.
- [ ] Add database checks to the older tables (dates, sources). They need rebuilding, so take a backup first.
- [ ] iPhone app: reminders.
- [ ] Tell someone they were cheered while the app is closed. This needs push notifications.
- [ ] Check the native widget on the real iPhone, including offline and after a Health sync.
- [ ] Android app with Health Connect, after the iPhone app works on a real phone.
- [ ] M3: history, weight trend, data export. The always-on watch view is already built.
- [ ] After the beta: reset both owner tokens (the write token was shown in chat on 2026-12-30).
