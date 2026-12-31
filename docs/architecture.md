# Architecture

How FitGrove is put together, and which file to open for a change. `design.md` says why it looks and behaves the way it does, `stack.md` says which services and frameworks it runs on, with the pros and cons of each, and the `CLAUDE.md` in each folder holds its exact rules.

## The main split: progress and pictures

**Progress is data. A screen only draws it.** Two questions never share a file:

| Question | Answered by | Example |
|---|---|---|
| What has this person earned? | `packages/engine` | "Stage 4, 28 workouts. A squirrel and Bigfoot are here." |
| How does that look? | `packages/art` and `apps/web` | "Bigfoot stands left of the trunk and waves every 14 seconds." |

The engine has no pictures, words or screen sizes. The drawing code never decides who has arrived or what comes next.

```mermaid
flowchart LR
  logs[(Logs and settings)] --> engine[engine<br/>rules]
  engine -->|growth, stage, health| tree["/v1/tree"]
  tree --> web[apps/web<br/>live scene]
  engine -->|animals, gifts, next reward| web
  art[art<br/>trees and habitats] --> web
  art -->|pnpm art| pictures[420 pictures]
  tree --> small[Widget and watch]
  pictures --> small
```

1. The server works out growth and leaf health from the logs on every request. No totals are stored.
2. `/v1/tree` sends a few numbers and names. It lists no animals or gifts, because they follow from the growth and the kind of tree.
3. The web app passes those numbers to the same engine code to learn which animals and gifts to draw. That is not a second set of rules: both sides import one package.
4. The widget and the watch can't draw. They show the exported picture for the tree, season, stage and condition, without animals or gifts.

## Packages

| Folder | Job | May import |
|---|---|---|
| `packages/engine` | Rules, as pure functions with no I/O | Nothing |
| `packages/art` | Trees and landscapes on a canvas, and exported pictures | Types and numbers from `engine` |
| `apps/api` | Sign-in, storage, checking input | `engine` |
| `apps/web` | Screens, animals, gifts, light, words | `engine`, `art` |

`widget/`, `ios/` and `garmin/` share no code with these. They depend on the `/v1/tree` response and the picture names, so changing either breaks installed apps.

## Engine

| To change | Open |
|---|---|
| Any number: stages, gifts, when animals come | `config.ts` |
| Which animals live by which tree, and what comes next | `animals.ts` |
| Growth, weeks, resting | `replay.ts` |
| Leaf health | `weight.ts`, `daily.ts` |
| Today's guest, rare surprises | `guests.ts`, `surprise.ts` |

The web app asks it four things about rewards:

- `animalsAt(tree, stage)`: everyone who has arrived, oldest first
- `giftsAt(growth)`: every gift so far
- `untilReward(growth)`: how many workouts until something new
- `nextReward(growth, tree)`: what that is. Only hints may use it, because it's a surprise.

## Habitats

Each kind of tree has one habitat, in two files with the same name. You can rework one without touching the others.

| Tree | Habitat | Place |
|---|---|---|
| Giant sequoia | `sierra` | Sierra Nevada |
| Rainforest tree | `rainforest` | Amazon valley |
| Oak | `meadow` | English parkland |
| Cypress | `aegean` | Aegean coast |
| Banyan | `monsoon` | India's monsoon forest |

**Landscape:** `packages/art/src/habitats/<name>.js` exports three things:

- `palette`: colors for the sky, ground and plants. Autumn and winter in `trees.js` replace it.
- `landscape`: everything behind the tree. It is drawn once and kept, so detail costs little.
- `front`: plants that lean in from the edges.

**Animals:** `apps/web/src/habitats/<name>.ts` holds the two that live only there. The `HabitatAnimalArt` type in `animal.ts` describes each one:

- `name` and `hint`: its words. A test checks that the hint never gives the name away.
- `draw`: the animal, 1 unit tall, with its feet at 0,0
- `layer` and `spot`: where it stays up close
- `beside`: its size next to a tree in the forest

**Shared by every habitat:** `paint.js` (skies, hills, trees in the distance), `plants.js`, `brush.js`, `sketch.ts`, `bigCat.ts` and `monkey.ts`. A change there can move things in several habitats, so look at all five afterwards.

The six animals that every tree gets are in `apps/web/src/wildlife.ts`. Seeds are in `packages/art/src/seeds.js`.

## How a scene is drawn

There are two layers, so the slow part isn't repeated for every frame:

1. **The picture:** `draw` in `trees.js` paints the landscape, ground, tree, foreground and light. It repeats only when the tree, season, size, health or light changes.
2. **The living layer:** `TreeCanvas.tsx` paints what moves on top, 30 times a second: flowers, gifts, animals, the guest, nightfall, lanterns, then drifting light.

`draw` returns where things ended up (`Drawn`): the ground, treetop, a limb, and places to hang something. Animals and gifts use those points, so they fit a tree of any size.

The forest works the same way, with `drawForest` and `ForestScreen.tsx`.

## Checking how it looks

Both commands use made-up data, and need no server, account or token.

- **`pnpm art:check`** draws 155 fixed pictures with master's code and with yours, and lists the ones that differ. Both are drawn on the same computer, because a Mac and Linux can smooth edges differently. It covers trees, landscapes, animals and gifts, not panels or styles.
- **`pnpm shots`** opens the real screens at phone size and puts them on one labeled sheet in `shots/`, which git ignores. It reports errors, and screens that scroll. It needs Google Chrome.

The `ui-change` skill in `.claude/skills` walks Claude through both.

## Common changes

**Rework a landscape or an animal**

1. Edit that habitat's file.
2. `pnpm art:check` should list only that tree. Any other means a shared tool changed.
3. `pnpm shots --tree oak --workouts 0,14,28,80` shows it at phone size on one sheet. Check seasons and night too, with `--season` and `--time`.
4. `pnpm release`, which goes through staging first, exports the new pictures for the widget. The watch has its own copies, so its app needs a rebuild.

**Change when something arrives:** edit `config.ts` in the engine. Tests check that early workouts each bring something, that no gap is longer than 6 workouts, and that an animal and a gift never arrive together.

**Swap an animal:** change its name in `animals.ts`, then draw it in the habitat's file. Type checks fail until the new one is drawn. Delete the old drawing yourself.

**Add a kind of tree**

1. Engine: `TREE_KINDS` in `config.ts`, and its two animals in `animals.ts`.
2. Art: how it grows and its `home` in `trees.js`, a seed in `seeds.js`, and a habitat added to `habitats/index.js`. This is plain JavaScript, so type checks won't notice a missing part, but the art tests and `pnpm art` draw every kind.
3. Web: the animals' file, added to `habitats/index.ts`, and a short name in `AdminPanel.tsx`.
4. Database: a migration, because `plantings` lists the allowed trees. `0007_banyan.sql` shows how.
5. Watch: `Tree.mc` and `Tests.mc`.
6. Docs: the tables here, in `design.md`, in `packages/engine/CLAUDE.md` and in `.claude/skills/ui-change/SKILL.md`.
