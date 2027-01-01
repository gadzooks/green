# iPhone app

FitGrove in a full-screen app that also syncs Apple Health. Web changes reach it with `pnpm release`. Only changes in `ios/` need a new build.

**Status:** the owner has it running on a real iPhone (2026-12-30). Background sync there is not yet confirmed.

## Put it on your iPhone

1. Open Xcode once so it can finish installing. In Settings, Accounts, sign in with your developer Apple Account.
2. Copy `ios/Config/Local.example.xcconfig` to `ios/Config/Local.xcconfig` and put in your team ID, from https://developer.apple.com/account under Membership details.
3. Open `ios/Grow.xcodeproj`. Connect the iPhone by cable, unlock it and trust the computer.
4. Pick the iPhone at the top of the window and press Run. If iOS asks, turn on Developer Mode in Settings, Privacy & Security, then run again.
5. In FitGrove, tap Other ways to connect and enter your **write** token. Allow Health access when asked. Then open Settings, Privacy and data, and add Apple, so you never need the token again.
6. Open Settings, Apple Health in FitGrove. It shows the last 7 days and how the last sync went.

## See everything without waiting

As the owner, open Settings, Admin mode. It is the real app on made-up data: jump to any number of workouts, skip days, change the time of day, add friends, or play the whole story. Nothing reaches the server or Apple Health, and leaving brings your own tree back.

## Add the widget

Hold down on the Home Screen, tap Edit, Add Widget, and search for FitGrove. Pick small or medium. It needs no token, because it uses the app's sign-in. iOS decides when it refreshes, usually within the hour, and it also updates after a Health sync or when you close the app. Offline, it shows the last tree and when it arrived.

## Check background sync

Close the app, record a short workout or add one in the Health app, and unlock the phone. Without opening FitGrove, check the live site on another device. iOS decides when to wake the app, so allow an hour or so. Swiping the app away in the app switcher can stop it from being woken.

## Share it with family

Use TestFlight. Testers don't need developer accounts.

1. Done 2026-12-30: the FitGrove app record in App Store Connect, with the bundle ID `com.karwande.grow`.
2. Run `pnpm release:ios --check` once, to see that the app builds and signs. Then run `pnpm release:ios` to upload it.
3. In the TestFlight tab, fill in Test Information. The reviewer needs a sign-in that doesn't expire, so give them the write token of a separate person who has left every forest, not an invite code.
4. Create an internal group, which Apple requires first, then an external one. Add the build to the external group and submit it for review.
5. Once approved, create the group's public link and put it in `TESTFLIGHT_URL` in `apps/web/src/api.ts`. Invitations then show how to install the app and join.

### Later builds

Run `pnpm release:ios` after changing anything in `ios/`. When Apple emails that the build is ready, add it to the external group. It signs in with Xcode's own account, so there is no key to create or keep. The build number is the UTC date and time, and each upload leaves a git tag such as `ios-261231.513`.

Builds expire after 90 days. If nothing in `ios/` changed, renew with `pnpm release:ios --again`.

By hand, in Xcode: choose Product, Destination, Any iOS Device, then Product, Archive, Distribute App. Don't choose TestFlight Internal Only. Xcode picks the build number.

## Develop

- `pnpm build && ios/test.sh` runs the whole path in a new simulator.
- In a simulator, Debug builds use staging (`deploy.md`), which has only made-up data. On a real iPhone they use the live site, because the phone's Health data is real.
- To use a local server, add the launch arguments `-server http://localhost:8797`, and `-sampleHealth YES` to fill an empty simulator.
