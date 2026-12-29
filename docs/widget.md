# iPhone setup

Do this after the first deploy. You need the `workers.dev` address and both tokens.

## PWA

1. Open the address in Safari, then choose Share, Add to Home Screen.
2. Open Grow **from the Home Screen** and enter the **write** token. Enter it there and not in Safari, because iOS keeps their storage separate.

## Widget

1. Install Scriptable from the App Store.
2. Create a script named `Grow` and paste in all of `widget/grow.js`.
3. Run it. Enter the address, starting with `https://`, and the **read** token. A preview of the tree appears.
4. Long-press the Home Screen, add a small Scriptable widget, then edit it and choose `Grow` as the script.

The script asks iOS to refresh every 15 minutes, but iOS decides when. If the server can't be reached, the widget shows the last tree with its age.

To change the address or token, run the script in Scriptable again.
