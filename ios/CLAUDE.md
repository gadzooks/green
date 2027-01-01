# iPhone app

The root `CLAUDE.md` still applies. This file holds only what matters for the iPhone app and its widget.

- The page passes the write token to the app with `tellApp` in `apps/web/src/native.ts`, and the app reports each sync with a `grow:health` event. Only the live site's main frame is trusted.
- `HealthSync` sends the last 7 days when the app opens and when iOS wakes it for new data. It never writes to Health in release builds.
- One value out of range makes the server refuse the whole request, so `GrowKit` skips those. Keep its limits the same as `validate.ts`.
- iOS never says whether reading was refused. It looks like there is no data.
- The widget (`ios/Widget`) reads the app's token from a shared Keychain group, so there is nothing to set up. It only calls `/v1/tree` and the pictures, and keeps the last tree for when it is offline. The app asks iOS to refresh it after a sync and when it closes.
- `Notifier` sends local notifications, so there is no push server and the server knows nothing about them. The page chooses what is wanted and what reminders say (`Reminders.tsx`, `reminderLines`), and `NoticePlan` in `GrowKit` decides when.
  - "Your tree grew" compares `/v1/tree` with the growth the page last showed (`seen`). It asks the server only when a sync in the background has a new workout, to save database reads.
  - Only 4 reminders are ever planned. Opening the app or working out plans 4 more, so they go quiet by themselves for someone who has stopped looking.
  - The page shows these choices only after the app answers `notices`, so older builds show nothing.
- `WebScreen` tells the page what this build can do with `window.growApp`, before the page loads. Add a word there for each new ability.
- `AppleSignIn` shows Apple's sheet and passes the answer to the page. The app keeps nothing from it, and asks for no name or email.
- `HealthScreen` is native. It shows what was read from Health, never what it means for the tree (`HealthWeek` in `GrowKit` arranges it). Older builds show `HealthPage.tsx` instead.
- `PrivacyInfo.xcprivacy` must match the privacy policy. App Store Connect refuses an app that uses `UserDefaults` without declaring why.
- `ios/test.sh` runs the whole path in a new simulator against a throwaway local server. CI only builds the app.

## Lessons learnt

The rules for adding one are in the root file.

- XcodeGen gives each target its own defaults, which override project-wide settings. `TARGETED_DEVICE_FAMILY` must be set on the target, or the build claims iPad support. Check the built `Info.plist`, not `project.yml`.
- `pnpm release:ios` needs Xcode signed in under Settings, Accounts. "No Accounts" means the owner must sign in at the Mac. An archive can succeed without it, so run `--check` first.
- A simulator must be running before `simctl uninstall`, and deleting the app leaves its Keychain items. Use a new simulator for a clean start.
- The page keeps running for a moment after the app closes, so what it reports then may be something nobody saw. Check `applicationState` before believing it.
- The keyboard can cover a button, and a UI test's tap then hits the keyboard without failing. Press Return instead.
- iOS hides a widget's text from UI tests while the Home Screen is being edited. Tap Done first.
