# iPhone setup

You need the address, https://grow.karwande.workers.dev, and an invitation link. The owner uses the two tokens in `.dev.vars.production` instead (see `deploy.md`).

## PWA

1. Open the invitation link in Safari, then choose Share, Add to Home Screen. The owner opens https://grow.karwande.workers.dev/join.
2. Open FitGrove **from the Home Screen**. It joins by itself. If it asks for a code, enter the one shown in Safari. The owner enters the **write** token.
3. Choose a tree and goals, and check the timezone.

## Widget without the app

The iPhone app has its own widget, which needs no setup (see `iphone.md`). Use this one only without the app.

Copy your read token first: in FitGrove, open Settings, Widget and watch, then choose **Copy read token**. The owner copies `READ_TOKEN` as shown in `deploy.md`.

1. Install Scriptable from the App Store.
2. Create a script named `FitGrove` and paste in all of `widget/grow.js`.
3. Run it. Enter the address, starting with `https://`, and the **read** token. A preview of the tree appears.
4. Long-press the Home Screen, add a small Scriptable widget, then edit it and choose `FitGrove` as the script.

The script asks iOS to refresh every 15 minutes, but iOS decides when. If the server can't be reached, the widget shows the last tree with its age.

To change the address or token, run the script in Scriptable again.

# Inviting people

1. In FitGrove, open Settings, then People. Enter a name and create an invitation. Only the owner sees this section.
2. Choose **Send invitation**. The link works once, within 2 days.

If someone loses access, choose **Replace lost access** next to their name and send them the new link. Their tree is kept, and their old tokens stop working once they use it. They then need to give the widget their new read token.
