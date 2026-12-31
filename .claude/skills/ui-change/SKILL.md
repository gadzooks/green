---
name: ui-change
description: Change how FitGrove looks and check it cheaply. Use for any work on trees, habitats, animals, gifts, seeds, light, seasons, screens or styles, and for refactors of drawing code that should change nothing.
---

# Change how FitGrove looks

Pictures cost tokens and long drawing files cost more. Let the scripts do the looking first, then look once at one small sheet.

## 1. Find the one file

| To change | Open |
|---|---|
| A landscape, its colors or foreground | `packages/art/src/habitats/<name>.js` |
| An animal of one habitat: look, place, name, hint | `apps/web/src/habitats/<name>.ts` |
| An animal every tree gets | `apps/web/src/wildlife.ts` |
| A gift or the flowers | `apps/web/src/gifts.ts` |
| A seed | `packages/art/src/seeds.js` |
| How a tree grows | `packages/art/src/trees.js` |
| Who or what arrives, and when | `packages/engine` (never in the app) |

Habitats: `sierra` (sequoia), `rainforest`, `meadow` (oak), `aegean` (cypress), `monsoon` (banyan). Read only the file you need, not every habitat. `docs/architecture.md` has the steps for adding a tree or animal, and `docs/design.md` the reasons behind the look.

For something new, sketch it in the real file and look at a sheet. Offer the owner a choice only when the options really differ.

## 2. Check without looking

```sh
pnpm typecheck
pnpm art:check           # which of the fixed pictures changed since master
```

- **A refactor** should report 0. Then there is nothing to look at.
- **A change to one habitat** should list only that tree. Any other name means a shared tool changed: `paint.js`, `plants.js`, `brush.js`, `sketch.ts`, `bigCat.ts` or `monkey.ts`.
- `--sheet` saves before and after, side by side, to `shots/changed.jpg`.
- It covers trees, landscapes, animals and gifts. It doesn't cover screens, panels or styles.

## 3. Look once

```sh
pnpm shots --tree banyan --workouts 0,14,28,80
pnpm shots --tree banyan --workouts 28 --season home,golden,winter --time midday,night
pnpm shots --view forest --lineup --tree sequoia
```

Ask for only the trees and sizes that changed. `--scene` leaves out the panel, and `--help` lists the rest. It also reports errors, and any screen that scrolls at 375x667.

Read the sheet and look for:

- animals or gifts on top of each other, or hidden behind something
- something floating, cut off at the edge, or too small to recognize
- clutter in the clearing at 80 workouts
- anything lost against its background at night or in winter
- a hint or picture that gives away a reward someone hasn't earned

If one detail is unclear, take that one picture again with `--width 600`. Don't enlarge the whole sheet.

## 4. Finish

1. Run `pnpm test`.
2. If the habitats look different, refresh the picture in the design doc: `pnpm shots --workouts 40 --scene --width 300 --out docs/habitats.jpg`.
3. Update `docs/design.md` if a decision changed, and mark the owner's own decisions **(Owner)**.
4. Show the owner the sheet. Say it was tested in a browser at phone size, never that it works on the iPhone.
5. Follow the owner's current instructions for pull requests and deploys. New pictures reach the widget with the next `pnpm release`, and the watch only when its app is rebuilt.
