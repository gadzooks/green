# Launch milestones

From the first TestFlight build to an app anyone can download. Written 2027-01-01, and updated the same day when L4 and L5 were built.

**Now:** L1. Work through them in order, except where one says it can overlap. Tick items here, not in `TODO.md`.

| Milestone | Who can get FitGrove when it's done | Waits for |
|---|---|---|
| L1. Build on TestFlight | You | Your Apple sign-in on the Mac |
| L2. Family beta | People you invite | Apple's beta review |
| L3. Proven on real iPhones | The same people | L2 |
| L4. A sign-in for each device | The same people, more safely | Your OK for a migration |
| L5. Start on your own | Anyone with the TestFlight link, up to the cap | L3, L4 |
| L6. Ready for the App Store | The same people | L5 |
| L7. On the App Store | Anyone, up to the cap | Apple's full review |

There are no dates, because Apple's reviews and the family beta set the pace. **Owner** marks steps only the owner can do. The rest is for Claude to build.

The names start with L so they don't clash with M0 to M3 in `CLAUDE.md`.

## L1. Build on TestFlight

- [x] App record in App Store Connect, bundle ID `com.karwande.grow` (2026-12-30)
- [x] First upload, 1.0 (261231.1704), without notifications (2026-12-31)
- [x] Website side of reminders and "Your tree grew" released (2027-01-01)
- [ ] **Owner:** unlock the Mac and check that Xcode, Settings, Accounts is signed in. The upload on 2027-01-01 failed because Xcode couldn't read the saved sign-in.
- [ ] **Owner:** run `pnpm release:ios` in the Terminal app
- [ ] **Owner:** read Apple's email about the build. Pass on any warning, above all about a missing privacy manifest (see L6).

**Done when:** App Store Connect lists a build newer than 261231.1704 as ready to test.

## L2. Family beta

- [ ] **Owner:** in App Store Connect, accept any agreement waiting under Business
- [ ] **Owner:** fill in Test Information. The privacy policy is https://grow.karwande.workers.dev/privacy
- [ ] **Owner:** create an invitation for a person called Reviewer. Use the code to get their write token, take them out of their forest, and give Apple the token as the password. Invite codes expire, so they won't do. Tell them to tap Other ways to connect. Put the token only in App Store Connect.
- [ ] **Owner:** create the internal group, add yourself, and install the build through TestFlight
- [ ] **Owner:** create the external group, add the build and submit it for review
- [ ] **Owner:** once approved, create the public link. Set its tester limit to suit the family.
- [ ] Put the link in `TESTFLIGHT_URL` in `apps/web/src/api.ts` and run `pnpm release`. Invitations then show how to install the app.
- [ ] **Owner:** invite the first person and watch them join without helping. Note where they get stuck.
- [ ] **Owner:** after the review, remove Reviewer under Settings, People. Later builds can be reviewed again, and then need a new one.

**Done when:** someone else has installed FitGrove on their own iPhone from an invitation, and a workout has grown their tree.

## L3. Proven on real iPhones

Can overlap with L4.

- [ ] **Owner:** Health sync works with the app open, and in the background
- [ ] **Owner:** a reminder arrives at the chosen time. Only its schedule has been tested.
- [ ] **Owner:** "Your tree grew" arrives after a workout syncs with the app closed. Tested only in the simulator.
- [ ] **Owner:** the widget works in both sizes, offline, and after a sync
- [ ] **Owner:** an invitation link opens the app and joins
- [ ] Work through the rest of "Check on the iPhone" in `TODO.md`
- [ ] Turn on the daily database check, also in `TODO.md`
- [ ] Measure rows read per active person, and set the cap from that. It is 50 now, which is a guess.
- [ ] Fix what the family trips over, starting with joining and the first workout

**Done when:** at least two people have used it for two weeks, background sync is confirmed, and the cap rests on a measurement.

## L4. A sign-in for each device

Today a person has one sign-in, so joining on a second phone cuts off the first. Details are in step 2 of `open-sign-up.md`.

- [x] Migration: a `tokens` table, with the existing hashes copied in
- [x] Joining and signing in add tokens instead of replacing them
- [x] Disconnecting removes only that device's tokens
- [x] Deleting a person deletes their tokens
- [x] Tests: old tokens still work, and disconnecting one device leaves the others connected
- [ ] **Owner:** approve the migration. Save a restore point first, and compare row counts afterwards.

**Done when:** one person is signed in on two devices, disconnects one, and the other still works. Nobody had to sign in again after the migration.

## L5. Start on your own

Until this is done, a public link lets people install FitGrove but not use it. Details are in step 4 of `open-sign-up.md`.

- [x] Server: sign in with Apple, checking the token's signature, issuer, audience, expiry and nonce
- [x] Server: limit attempts, and show a friendly message when FitGrove is full
- [x] iPhone app: the Sign in with Apple capability and its bridge to the page
- [x] Web: **Continue with Apple** and **I have an invitation** on the first screen
- [x] Web: **Protect your tree with Apple** for people who joined by invitation
- [x] Rewrite the privacy policy for the public, and add a separate one for health data (`/health-privacy`)
- [ ] **Owner:** choose a public contact address. The App Store page needs one, and both policies should have it. Until then they point to TestFlight feedback, which people without TestFlight can't use.
- [ ] **Owner:** decide the open questions in `docs/health-data-laws.md` before sharing beyond people you know
- [ ] **Owner:** approve the migration, then confirm Apple sign-in on a real iPhone
- [ ] **Owner:** reset both owner tokens. The write token was shown in a chat on 2026-12-30.
- [ ] Upload a new build, add it to the external group, and raise the public link's tester limit

**Done when:** a stranger installs from the public link, starts a tree without an invitation or a token, and gets it back after reinstalling.

**You could stop here.** A TestFlight link can reach 10,000 testers, more than the free database can serve. The cost is a new build at least every 90 days, and people having to install TestFlight.

## L6. Ready for the App Store

**The app**
- [x] A native Apple Health screen. Apple can reject an app that is mostly a website (guideline 4.2), and notifications alone may not be enough.
- [x] Add a privacy manifest (`ios/Grow/PrivacyInfo.xcprivacy`). Apple refuses uploads that use `UserDefaults` without one.
- [ ] Tell Apple when someone deletes their account (token revocation). Deleting inside the app is already built.
- [ ] Read the current App Review Guidelines in full, above all on health data (5.1.3) and on names other people can see (1.2)
- [ ] Check VoiceOver, larger text and reduced motion on a real iPhone

**Capacity**
- [ ] Decide what happens at the cap. Going over the free database limit stops the app for everyone until midnight UTC.
- [ ] If the cap is too low for a public app, keep a copy of each computed tree, cleared when a log changes or the day ends
- [ ] Recheck that the app is still free to run

**The App Store page**
- [ ] Screenshots, in the sizes Apple asks for at the time
- [ ] Description, subtitle, keywords and category
- [ ] A support page with real contact details
- [ ] **Owner:** the App Privacy answers, matching the privacy policy. They include health and fitness data.
- [ ] **Owner:** the age rating questions
- [ ] **Owner:** check that the name FitGrove is free to use, including trademarks

**Done when:** everything App Store Connect requires is filled in, and the build being submitted has run on a real iPhone for a week.

## L7. On the App Store

- [ ] **Owner:** choose public or unlisted. Unlisted apps open only from a link and need Apple's separate approval. Apple declines beta versions.
- [ ] **Owner:** create a reviewer sign-in that doesn't expire, and add notes on Health, the widget and reminders
- [ ] **Owner:** submit for review, and choose to release by hand once approved
- [ ] Fix anything Apple rejects, and record it under "Lessons learnt" in `ios/CLAUDE.md`
- [ ] Point invitations and the landing page to the App Store instead of TestFlight
- [ ] **Owner:** release it
- [ ] Watch sign-ups and database use daily for the first two weeks

**Done when:** someone you don't know finds FitGrove, installs it from the App Store and grows a tree.

## Apple's pages

Rules change, so check these again at each step.

- [Invite external testers](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/)
- [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Account deletion](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/)
- [What the App Store page needs](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/)
- [App privacy answers](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy/)
- [Unlisted apps](https://developer.apple.com/support/unlisted-app-distribution/)
