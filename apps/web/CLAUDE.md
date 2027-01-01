# Web app

The root `CLAUDE.md` still applies. For a change to how something looks, use the `ui-change` skill. What `/v1/forest` may return is in `apps/api/CLAUDE.md`, and what earns which reward is in `packages/engine/CLAUDE.md`.

## Screens

**The landing page** (`Landing.tsx`, owner, 2026-12-31) greets visitors at `/`, and is always at `/about`. Invited people see it too (owner, 2026-12-31), with **Join the forest** as the way in. The code stays after the `#` on every link, so a look at the demo keeps it. Signed-in people, the iPhone app and the Home Screen app never see it at `/`, but **About FitGrove** in Settings opens it. `/join` asks for a code or token. It is short on purpose and doesn't show everything: gifts and animals stay a surprise. Its story (`Story.tsx`) plays by itself: one oak grows from a seed, the other kinds appear fully grown, then a family forest and cheers (owner, 2026-12-31). It uses the real drawing code, always in afternoon light, and stands still under reduced motion. The vine picture and the preview for shared links are real screens on made-up data. After changing how those look, run `pnpm landing` and commit `public/landing`.

The forest is the first screen, and shows only your own tree until you are in a forest. With several, it opens the one looked at last (`forestId` in `App.tsx`), and tapping its sign lists them all (`ForestList.tsx`) to switch or start one. `switchTo` loads a forest before showing it, so one forest's name never stands over another's people. `FamilyPage.tsx` is for one forest: its people, inviting, sharing, leaving and deleting. Yours always stands at the center, in front (owner, 2026-12-31). Tapping any tree goes up close. Swiping goes sideways between trees up close, and up or down between forests (`swipe.ts`). `slide.ts` copies the old picture so it can slide out while the new screen slides in: call `slideTo` just before the change. A pinch on the forest zooms (`zoom.ts`, with the movement in `spring.ts`) and never opens a tree. Closing two fingers there (`pinch.ts`), or the Forest plank, goes back. Up close, your own tree has lanterns that hold each week's workouts, which only you see. A friend's (`FriendScreen.tsx`) shows only what `/v1/forest` returns, with a button to cheer.

**No scrolling** (owner, 2026-12-30): the forest and the tree screens fit one phone screen. The picture takes the space the panel leaves, and only one card shows at a time. Goals and calories are behind the acorn (`Acorn.tsx`), which fills toward the next stage. Check new things at 375x667.

**Showing progress:** the app keeps the last tree each person saw on their device. When several workouts arrive at once, or any since another day, it replays them one at a time from that tree to the real one (`comeback.ts`), at most 6 steps, then sums them up with a way to watch again. One workout logged live makes the tree swell and settle, because its real growth is too small to see on a big tree. Every workout also adds a flower that never goes away, and the newest one glows. The summary never mentions days missed.

**Signing in** (`Connect.tsx`, `Apple.tsx`): the iPhone app offers Continue with Apple and an invitation. Browsers, and builds too old for Apple, offer only the invitation. Tokens are under Other ways to connect. `appCan` in `native.ts` says what the app around the page can do. Use it for anything that needs a new build, so older ones never show a dead button.

**Reminders** (`Reminders.tsx`) are chosen on the page but kept and sent by the iPhone app, so browsers and older builds never see them. First-run setup offers them too, all off. The wording must invite, never mention a missed day, and never name a reward.

**Admin mode** (Settings, owner only) runs the whole app on made-up data, to see every gift, animal, kind of tree, season, hour and forest size. "All five trees side by side" grows every kind at once. `sandbox.ts` answers like the API and scores with the real engine, in memory. It must never contact the server, the phone app or saved storage. When you add an API call, add it there too; the types enforce it.

**The demo** (`Demo.tsx`, owner, 2026-12-31) is the same thing for anyone, at `/demo`, without an account. It must never contact the server or show anything from a real account. Its panel starts closed, with **Watch it grow** and **Exit demo** always in reach. Watch it grow ends with every kind of tree fully grown. Exit leads to the landing page, or to their own tree for someone signed in, as in the iPhone app.

`pnpm shots` runs on the same made-up data, through `shots.html` and `src/shots.tsx`. Neither is in the build.

## Tests

- `test/screens.test.tsx` opens the real screens on `sandbox.ts`, or on a pretend server for sign-in. Find things by the names people see.
- `test/browser.ts` fills in what jsdom lacks, and draws on a real canvas. It asks for less motion unless a test calls `setStill(false)`.
- `test/drawing.test.ts` checks that every animal, gift and effect draws something. Whether it looks right is for `pnpm art:check` and `pnpm shots`.

## Moving things and light

- Animals run when touched (`shy.ts`). `alive` in `wildlife.ts` wraps each one with its shadow, and remembers where it was drawn. A new animal needs that wrapper, or it can't be startled. Exported pictures skip all of it.
- What moves on top (shared animals, light, surprises, rewards) is in `apps/web/src/effects.ts` and `wildlife.ts`, at 30 frames a second and only while visible. It stands still under reduced motion.
- The light follows the device's clock (`lightAt`): morning, midday, afternoon, evening and night, with the sun rising on the left and setting on the right. My tree can preview each. Gifts are in `gifts.ts`. Exported pictures are always in daylight.

## Lessons learnt

The rules for adding one are in the root file.

- A wide pinch also opened a tree, which looked like the app choosing one. A gesture should do one thing, and a zoom's last frames must not count as a tap. Check gestures with real touch input (`Input.dispatchTouchEvent`), because simulated events miss this.
- The app went blank after a deploy while Safari was fine (2026-12-30). The live site answers a missing file with the home page and "200 OK", so a phone that updates mid-deploy can save the wrong file offline for good. `vite.config.ts` gives every offline file a fingerprint, and `index.html` repairs a broken copy. Keep both.
- Safari, the Home Screen app and the iPhone app each keep their own offline copy and sign-in. "Works in Safari" says nothing about the app.
- A new install hides update bugs. For changes to saved data or the service worker, also test opening the new version over the old one.
- If saved data changes shape, change its key in `storage.ts`.
- The offline copy keeps the headers a page was saved with. After changing `headers.ts`, also change `cacheId` in `vite.config.ts`, or installed apps keep the old policy.
- The security policy blocked a font that Vite had built into the styles, and only a real browser showed it. After changing `headers.ts`, or adding anything loaded from elsewhere, look for policy errors in the console of the built site. `pnpm dev` doesn't send these headers.
- Chrome sometimes tiles or half-fades a picture when several pages are photographed at once. `scripts/shots.ts` takes them one at a time and waits for fades. Look at the sheet before trusting it.
