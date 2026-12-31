# Plan: open sign-up

**Status:** planned 2026-12-31, not built. The owner decided to allow open sign-up. Everything marked **Proposed** is Claude's suggestion and open to change.

## What people get

Two ways to start, and nobody ever sees a token:

- **Start my tree:** continue with Apple, enter a name, choose a tree. You get your own forest and can invite people to it.
- **I have an invitation:** open the link. You join that person's forest. No Apple sign-in needed.

Everyone can invite others, not only the owner.

## Decisions

| Question | Proposed | Why |
|---|---|---|
| How does someone start alone? | Sign in with Apple, in the iPhone app | One step gives an account, a way back after losing a phone, and some protection from fake sign-ups. No passwords or email to store |
| What about the browser? | Invitations only, for now | Without Apple, a cleared browser would lose the tree. Apple's web sign-in can come later |
| How many forests can someone be in? | One | Keeps the first screen simple. Opening an invitation later offers to move your tree there |
| What do we keep from Apple? | Only a hash of Apple's id for the person | We ask for no email or name. People type the name they want in the forest |
| How many people? | A cap, starting at 50 | The free database has a daily limit, see below |
| Who runs the server? | The owner, as now | They can remove anyone, and the app keeps saying they could read what is stored |

## What stands in the way today

1. **One shared forest.** `loadMembers` returns everyone who shares, so strangers would see each other. This must change before anyone can sign up.
2. **One sign-in per person.** `people` holds one read and one write hash. Signing in on a second phone would cut off the first, and its widget.
3. **Only the owner can invite.**
4. **An invitation is ignored when someone is already connected.** Two people who each started alone could never share a forest.
5. **The owner's account hangs on a pasted `WRITE_TOKEN`.**

## Steps

Each step is released on its own, in this order. Invitations keep working throughout.

### 1. Separate forests

No visible change for people already here: they all go into forest 1.

- Migration: a `forests` table whose ids are never reused (`AUTOINCREMENT`), `people.forest_id`, and `invites.forest_id` and `invites.invited_by`. Everyone, and every open invite, goes into forest 1.
- `loadMembers` and cheers look only inside the person's own forest. Add an index on `people.forest_id`.
- `POST /v1/join` puts the new person in the forest the invite came from.
- Tests: two forests with members in each. Nobody sees or cheers for someone in the other, and the answer doesn't reveal that they exist.

### 2. A sign-in for each device

- Migration: a `tokens` table with the hash, person, whether it can write, and when it was made. Copy the hashes from `people`, and leave the old columns until a later release so this one can be undone.
- Joining and signing in add tokens instead of replacing them. **Replace lost access** removes all of that person's old ones, as it does now.
- `DELETE /v1/session` removes this device's tokens. **Disconnect** calls it.
- Add `tokens` to `TABLES` in `people.ts`.
- `WRITE_TOKEN` and `READ_TOKEN` keep working for the owner.
- Tests: tokens from before the migration still work, and disconnecting one device leaves the others connected.

### 3. Anyone can invite, and move

- `POST /v1/invites` with a name works for everyone, with at most 10 open invites per person. Replacing lost access stays owner only.
- `POST /v1/forest/move` with a code moves your tree to that forest. The app asks first, naming what changes: who will see you, and who no longer will. Planted trees go with you, and cheers between you and the old forest are deleted.
- The person who started a forest can move someone out. That person keeps their tree and gets a forest of their own.
- An invitation opened while connected offers the move instead of being ignored.
- Move inviting from the owner's Settings to the family page. The owner keeps **People** for removing someone and replacing lost access.
- Deleting someone also deletes the open invites they sent.
- Add the new calls to `sandbox.ts`.

### 4. Start on your own

**Server**
- `POST /v1/apple` takes Apple's identity token and a nonce, and returns tokens for this device. A known Apple id signs in. An unknown one creates a person and a forest, if there is room.
- Check the token's signature against Apple's public keys, and its issuer, audience (`com.karwande.grow`), expiry and nonce.
- `PUT /v1/me/apple` links Apple to an account that already exists. An Apple id can belong to only one person.
- Limit attempts for each address, and refuse new people past the cap with a friendly message. Signing in and invitations still work when it is full. Count invited people toward the cap too, but let family in past it.

**iPhone app** (needs `pnpm release:ios`)
- Add the Sign in with Apple capability to `project.yml`.
- The page sends `{type: "apple", nonce}` through `tellApp`, and the app answers with a `grow:apple` event, like `grow:health`.
- The app tells the page that it can do this. Older builds don't, so there the page keeps showing only the invitation.

**Web**
- The first screen offers **Continue with Apple** and **I have an invitation**. The token field moves behind a small "Other ways to connect" link.
- Settings offers **Protect your tree with Apple** to people who joined by invitation, so they can get back in by themselves.
- The owner links Apple once, then never needs to paste `WRITE_TOKEN` again.

**Owner**
- Allow the new capability for the app's identifier if Xcode doesn't do it by itself.
- Sign in with Apple can only be fully confirmed on a real iPhone.

### 5. Before telling more people

- Rewrite the privacy policy. It says "a small private app for invited people". Add what is kept from Apple, who can see you in a forest, and how to reach the owner. This ships **with** step 4, not after it.
- Consider the rules on health data. Some places, such as Washington State with its My Health My Data Act, regulate it even for small apps. The owner should check this before sharing the link beyond people they know.
- Reset both owner tokens, which is already in `TODO.md`.
- Before an App Store release, also tell Apple when someone deletes their account (token revocation). It needs a signing key from the owner. Until then the app deletes all our data and explains how to remove FitGrove in the iPhone's Apple Account settings.

## Limits of the free plan

Checked in Cloudflare's docs on 2026-12-31: 5 million database rows read a day, 100,000 written, and 100,000 requests. Since 2026-09-01, going over the database limits makes queries **fail until midnight UTC, for everyone**, family included.

The tree is recomputed from all of someone's logs each time. As a rough guess, a person with a year of daily logs has about 1,700 rows. At 60 reads a day that is about 100,000 rows, so around 50 such people would use up the day. A watch or a large forest uses more. Measure this in step 1 with the `rows_read` that D1 reports, then set the cap.

If more people come, keep a copy of the computed tree and clear it when a log changes or the day ends. The logs would still be the truth.

**Not confirmed:** whether Cloudflare's rate limiting works on the free plan. If it doesn't, count attempts in the database.

## Live data

Steps 1, 2 and 4 change the live database. Each only adds to it. As always, ask the owner first, save a restore point, and compare row counts afterwards.

## TestFlight meanwhile

The family beta doesn't wait for this. Submit build 261231.1704 with the Reviewer account and send invitations as planned. Steps 1 to 3 reach that build through `pnpm release`. Step 4 needs a new build.

## Questions for the owner

1. Is Sign in with Apple as the only way to start alone fine, with the browser by invitation only?
2. Is one forest per person enough for now?
3. Is a cap of about 50 people right until usage is measured?
