/** Draws a fixed set of pictures with the code in one copy of the repo. Used by art-check.ts, once for each version. */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createCanvas, Path2D } from "@napi-rs/canvas";
import type * as Art from "@grow/art";
import type * as Engine from "@grow/engine";
import type * as Gifts from "../src/gifts.ts";
import type * as Wildlife from "../src/wildlife.ts";

const [repo, out] = process.argv.slice(2) as [string, string];
// The animals build their shapes as the file loads.
Object.assign(globalThis, { Path2D });
const load = (path: string) => import(pathToFileURL(join(repo, path)).href);
const art: typeof Art = await load("packages/art/src/index.ts");
const engine: typeof Engine = await load("packages/engine/src/index.ts");
const wildlife: typeof Wildlife = await load("apps/web/src/wildlife.ts");
const gifts: typeof Gifts = await load("apps/web/src/gifts.ts");
art.useCanvas(createCanvas as never);
mkdirSync(out, { recursive: true });

const found: Record<string, string> = {};
const picture = (name: string, width: number, height: number, paint: (canvas: never, c: CanvasRenderingContext2D) => void) => {
  const canvas = createCanvas(width, height);
  try {
    paint(canvas as never, canvas.getContext("2d") as unknown as CanvasRenderingContext2D);
  } catch (error) {
    found[name] = `failed: ${(error as Error).message}`;
    return;
  }
  found[name] = createHash("sha256").update(canvas.data()).digest("hex");
  writeFileSync(join(out, `${name}.png`), canvas.toBuffer("image/png"));
};

const [W, H] = [240, 300];
const SIZES = { seed: 0, sapling: 0.36, full: 1 };
const DAY = art.lightAt(12.5);
const NIGHT = art.lightAt(22);
for (const tree of engine.TREE_KINDS) {
  for (const season of engine.SEASONS) for (const [size, growth] of Object.entries(SIZES)) picture(`${tree} ${season} ${size}`, W, H, (canvas) => art.draw(canvas, { tree, season, growth, health: 1 }));
  picture(`${tree} night`, W, H, (canvas) => art.draw(canvas, { tree, season: "home", growth: 1, health: 1, light: NIGHT }));
  picture(`${tree} wilting`, W, H, (canvas) => art.draw(canvas, { tree, season: "home", growth: 1, health: 0.3 }));
  picture(`${tree} forest`, W, H, (canvas) => art.drawForest(canvas, { tree, season: "home", trees: [{ tree, growth: 0.5, health: 1 }, { tree: "oak", growth: 0.2, health: 1 }] }));
  // Two moments and a half-finished arrival, because animals move.
  for (const stage of [3, 4, 6]) for (const [moment, t, here] of [["arriving", 1, 0.5], ["early", 1, 1], ["later", 6.5, 1]] as const) {
    picture(`${tree} animals stage ${stage} ${moment}`, W, H, (canvas, c) => {
      const info = art.draw(canvas, { tree, season: "home", growth: art.AT[stage]!, health: 1 });
      wildlife.visitors(c, W, H, info, Object.fromEntries(engine.animalsAt(tree, stage).map((name) => [name, here])), t);
    });
    picture(`${tree} animals in the forest stage ${stage} ${moment}`, W, H, (_, c) => wildlife.companion(c, { x: W / 2, y: H * 0.85, B: W * 0.4, top: { x: W / 2, y: H * 0.3 }, limb: { x: W * 0.6, y: H * 0.5 } }, tree, stage, here, 1, t));
  }
  picture(`${tree} gifts`, W, H, (canvas, c) => {
    const info = art.draw(canvas, { tree, season: "home", growth: 1, health: 1 });
    for (const glowing of [false, true]) gifts.clearing(c, W, H, info, 80, gifts.unwrapped(80), 1, 1, DAY, glowing);
    gifts.meadow(c, W, H, info, 80, { count: 80 }, 1, 1);
  });
}
writeFileSync(join(out, "found.json"), JSON.stringify(found));
