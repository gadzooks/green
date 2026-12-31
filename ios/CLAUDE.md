# iPhone app

The root `CLAUDE.md` still applies. This file holds only what matters for the iPhone app and its widget.

- The page passes the write token to the app with `tellApp` in `apps/web/src/native.ts`, and the app reports each sync with a `grow:health` event. Only the live site's main frame is trusted.
- `HealthSync` sends the last 7 days when the app opens and when iOS wakes it for new data. It never writes to Health in release builds.
- One value out of range makes the server refuse the whole request, so `GrowKit` skips those. Keep its limits the same as `validate.ts`.
- iOS never says whether reading was refused. It looks like there is no data.
- The widget (`ios/Widget`) reads the app's token from a shared Keychain group, so there is nothing to set up. It only calls `/v1/tree` and the pictures, and keeps the last tree for when it is offline. The app asks iOS to refresh it after a sync and when it closes.
- `ios/test.sh` runs the whole path in a new simulator against a throwaway local server. CI only builds the app.

## Lessons learnt

The rules for adding one are in the root file.

- XcodeGen gives each target its own defaults, which override project-wide settings. `TARGETED_DEVICE_FAMILY` must be set on the target, or the build claims iPad support. Check the built `Info.plist`, not `project.yml`.
- `pnpm release:ios` needs Xcode signed in under Settings, Accounts. "No Accounts" means the owner must sign in at the Mac. An archive can succeed without it, so run `--check` first.
- A simulator must be running before `simctl uninstall`, and deleting the app leaves its Keychain items. Use a new simulator for a clean start.
- iOS hides a widget's text from UI tests while the Home Screen is being edited. Tap Done first.
