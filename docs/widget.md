# iPhone setup

You need the address, https://grow.karwande.workers.dev, and an invite code. The owner uses the two tokens in `.dev.vars.production` instead (see `deploy.md`).

## PWA

1. Open the address in Safari, then choose Share, Add to Home Screen.
2. Open Grow **from the Home Screen** and enter the invite code there, not in Safari. iOS keeps their storage separate, and a code works only once. The owner enters the **write** token.
3. Enter a daily calorie target and check the timezone.

## Widget

Copy your read token first: in Grow, open Settings and choose **Copy read token**. The owner copies `READ_TOKEN` as shown in `deploy.md`.

1. Install Scriptable from the App Store.
2. Create a script named `Grow` and paste in all of `widget/grow.js`.
3. Run it. Enter the address, starting with `https://`, and the **read** token. A preview of the tree appears.
4. Long-press the Home Screen, add a small Scriptable widget, then edit it and choose `Grow` as the script.

The script asks iOS to refresh every 15 minutes, but iOS decides when. If the server can't be reached, the widget shows the last tree with its age.

To change the address or token, run the script in Scriptable again.

# Inviting people

1. In Grow, open Settings. Under People, enter a name and create an invite code. Only the owner sees this section.
2. Choose **Copy invitation** and send it. The code works once, within 7 days.

If someone loses access, choose **Replace lost access** next to their name and send them the new code. Their tree is kept, and their old tokens stop working once they use it. They then need to give the widget their new read token.
