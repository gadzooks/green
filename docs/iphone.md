# iPhone app

Grow in a full-screen app that also syncs Apple Health. Web changes reach it with `pnpm release`. Only changes in `ios/` need a new build.

**Status:** tested in the simulator. Not yet confirmed on a real iPhone.

## Put it on your iPhone

1. Open Xcode once so it can finish installing. In Settings, Accounts, sign in with your developer Apple Account.
2. Copy `ios/Config/Local.example.xcconfig` to `ios/Config/Local.xcconfig` and put in your team ID, from https://developer.apple.com/account under Membership details.
3. Open `ios/Grow.xcodeproj`. Connect the iPhone by cable, unlock it and trust the computer.
4. Pick the iPhone at the top of the window and press Run. If iOS asks, turn on Developer Mode in Settings, Privacy & Security, then run again.
5. In Grow, enter your **write** token. Allow Health access when asked.
6. Open Settings, Apple Health in Grow. It says what the last sync found.

## See everything without waiting

As the owner, open Settings, Admin mode. It is the real app on made-up data: jump to any number of workouts, skip days, change the time of day, add friends, or play the whole story. Nothing reaches the server or Apple Health, and leaving brings your own tree back.

## Check background sync

Close the app, record a short workout or add one in the Health app, and unlock the phone. Without opening Grow, check the live site on another device. iOS decides when to wake the app, so allow an hour or so. Swiping the app away in the app switcher can stop it from being woken.

## Share it with family

Use TestFlight: in Xcode choose Product, Archive, then Distribute App. Builds expire after 90 days. Each new build needs a higher `CURRENT_PROJECT_VERSION` in `ios/project.yml`, followed by `xcodegen`.

## Develop

- `pnpm build && ios/test.sh` runs the whole path in a new simulator.
- To use a local server, add the launch arguments `-server http://localhost:8797`, and `-sampleHealth YES` to fill an empty simulator.
