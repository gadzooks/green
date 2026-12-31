# Trees, habitats and exported pictures

The root `CLAUDE.md` still applies. For a change to how something looks, use the `ui-change` skill.

- `packages/art/src/trees.js` draws the owner's four canvas trees and the banyan at any growth and leaf health. The PWA draws them live and animates changes.
- Every tree stands in its natural habitat, recolored for autumn and winter: the Sierra Nevada, an Amazon valley, English parkland, the Aegean coast, an Indian monsoon forest. Two trees must never share one (owner, 2026-12-30). Look up where a tree grows wild before adding one.
- **Each habitat can be changed on its own** (owner, 2026-12-30): `packages/art/src/habitats/<name>.js` is its landscape and `apps/web/src/habitats/<name>.ts` its animals. Tools they share affect every habitat. `docs/architecture.md` has the details, and the steps to add a tree.
- `pnpm art` uses the same code to export JPGs for clients that can't draw. The Worker serves `/art/{tree}-{season}-{stage}-{cond}.jpg` (420 files) as public static files, with no token.
- The watch app bundles the natural-season pictures only, cut round for its black screen.
