# Garmin setup

## Developer key

Every build must be signed with a key.

1. In VS Code, install the Monkey C extension from Garmin.
2. Open the command palette and run **Monkey C: Generate a Developer Key**.
3. Save it outside this repo. Never commit it, and keep a backup.

## Build

1. Copy `garmin/secrets.example.xml` to `garmin/resources/secrets/secrets.xml`, then fill in the address and **read** token. Git ignores the copy.
2. Run `pnpm art` to export the pictures.
3. Run `GARMIN_KEY=/path/to/developer_key.der garmin/build.sh`. This writes `garmin/bin/release/grow.prg`.

The `.prg` contains your read token, so don't share it. Each person needs their own build.

## Simulator

With the SDK's `bin` folder on your path, run `connectiq`, then `monkeydo garmin/bin/release/grow.prg fr970`.

For unit tests, run `garmin/build.sh --test`, then `monkeydo garmin/bin/test/grow.prg fr970 -t`.

## Copy the app to the watch

1. Connect the watch over USB.
2. Copy `garmin/bin/release/grow.prg` to the `GARMIN/APPS` folder on the watch.
3. Disconnect, then choose the watch face on the watch.

Not yet checked: whether macOS shows the Forerunner 970 as a drive. If it does not appear in Finder, a file transfer app that supports MTP is probably needed.

The watch fetches through the paired phone every 15 minutes, so the first tree can take a few minutes to appear.
