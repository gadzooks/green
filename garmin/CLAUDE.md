# Garmin watch face

The root `CLAUDE.md` still applies. This file holds only what matters for the watch.

- Fetch through a background service with `makeWebRequest`. The minimum interval is 5 minutes, so use 15.
- Background runs stop after 30 seconds and have very little memory. Keep that code minimal and annotate it `(:background)`.
- Return data with `Background.exit`, save it to `Storage`, and draw from there. Never fetch while drawing.
- Requests go through the paired phone, so offline is normal. Show the last state, with a small marker after 6 hours.
- The `fr970` screen is 454x454. Memory limits are 128 KB for the watch face and 64 KB for its background service.
- Load only the current tree image.
- The display is AMOLED. Provide a low-power always-on view with few lit pixels to respect burn-in limits.
- Editing settings on a sideloaded app is awkward. Put the API URL and read token in a gitignored resource file, with a committed example.
