# Fallbacks for people without the iPhone app

The root `CLAUDE.md` still applies.

## Scriptable widget

- API docs are at `https://scriptable.app/docs/`. The old `docs.scriptable.app` page links are dead.
- iOS cannot show a PWA as a widget. Scriptable runs JS that builds a native one.
- It does not draw SVG directly, so load the picture.
- iOS decides when widgets refresh. Set `refreshAfterDate`, but expect lag.
- Cache the last state and image. On failure, show them with their age.
- Keep the token in Scriptable's Keychain. Tapping the widget opens the PWA.

## Apple Health sync with a Shortcut

- A web app cannot read Apple Health.
- Send the last 7 days each run. Idempotent ingest makes this safe.
- Health data is unavailable while the phone is locked. Trigger the Shortcut when an app is opened or closed, such as the food logger, not at a fixed time.
- Garmin Connect must have Apple Health sharing turned on.
- Check early that Shortcuts exposes workout start and duration on the owner's iOS version. If not, use a free Health export app or keep manual workout logging.
