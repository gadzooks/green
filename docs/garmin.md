# Garmin setup

The watch face is not built yet. This covers what it will need.

## Developer key

Every build must be signed with a key.

1. In VS Code, install the Monkey C extension from Garmin.
2. Open the command palette and run **Monkey C: Generate a Developer Key**.
3. Save it outside this repo. Never commit it, and keep a backup.

## Copy the app to the watch

1. Connect the watch over USB.
2. Copy the built `.prg` file to the `GARMIN/APPS` folder on the watch.
3. Disconnect, then choose the watch face on the watch.

Not yet checked: whether macOS shows the Forerunner 970 as a drive. If it does not appear in Finder, a file transfer app that supports MTP is probably needed.
