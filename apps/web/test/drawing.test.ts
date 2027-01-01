import { AT, draw, type Drawn, lightAt, sceneOf, useCanvas } from "@grow/art";
import { animalsAt, CONFIG, type Guest, SEASONS, type Surprise, TREE_KINDS } from "@grow/engine";
import { createCanvas, Path2D } from "@napi-rs/canvas";
import { describe, expect, it } from "vitest";
import { air, BURST_MS, burst, dusk, lantern, surprise } from "../src/effects.ts";

// The animals build their shapes as the file loads.
Object.assign(globalThis, { Path2D });
useCanvas(createCanvas as never);
const { clearing, meadow, newestGift, NOTHING_YET, posy, unwrapped } = await import("../src/gifts.ts");
const { companion, guest, GUEST_NAMES, guestBeside, startled, visitors } = await import("../src/wildlife.ts");
const { Shy } = await import("../src/shy.ts");

const [W, H] = [160, 200];
const [DAY, NIGHT] = [lightAt(12.5), lightAt(22)];
const PLACE = { x: W / 2, y: H * 0.85, B: W * 0.4, top: { x: W / 2, y: H * 0.3 }, limb: { x: W * 0.6, y: H * 0.5 } };

type Paint = (c: CanvasRenderingContext2D) => void;
/** How many pixels a layer changes on an empty picture. It also fails if the layer leaves the brush changed. */
function painted(paint: Paint): number {
  const canvas = createCanvas(W, H);
  const c = canvas.getContext("2d") as unknown as CanvasRenderingContext2D;
  paint(c);
  expect([c.globalAlpha, c.getTransform().a, c.getTransform().e]).toEqual([1, 1, 0]);
  const { data } = c.getImageData(0, 0, W, H);
  let count = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i]! > 0) count++;
  return count;
}
const sceneryFor = (tree: (typeof TREE_KINDS)[number], growth = 1): Drawn =>
  draw(createCanvas(W, H) as never, { tree, season: "home", growth, health: 1 });

describe.each(TREE_KINDS)("beside a %s", (tree) => {
  const info = sceneryFor(tree);

  it.each(animalsAt(tree, 6))("draws the %s up close, and moves it", (animal) => {
    // Some are in sight only part of the time, so look at several moments.
    const looks = [1, 4, 6.5, 9, 13, 21].map((t) => painted((c) => visitors(c, W, H, info, { [animal]: 1 }, t)));
    expect(Math.max(...looks)).toBeGreaterThan(0);
  });

  it("draws one more kind of company in the forest as the tree grows", () => {
    const stages = AT.map((_, stage) => animalsAt(tree, stage).length > 0 && painted((c) => companion(c, PLACE, tree, stage, 1, 1, 2)) > 0);
    expect(stages.at(-1)).toBe(true);
    expect(stages[0]).toBe(animalsAt(tree, 0).length > 0);
  });
});

describe("an animal that is touched", () => {
  const info = sceneryFor("oak");
  const scene = () => {
    const shy = new Shy();
    const frame = (now: number, paint: Paint) => painted((c) => {
      shy.frame(c, W, now);
      startled(shy, "", () => paint(c));
    });
    /** Tries everywhere, like a child with a phone. */
    const poke = () => {
      for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) if (shy.touch(x / W, y / W)) return true;
      return false;
    };
    return { shy, frame, poke };
  };

  it.each(TREE_KINDS.flatMap((tree) => animalsAt(tree, 6).map((animal) => [animal, tree] as const)))("lets the %s by the %s run, and come home", (animal, tree) => {
    const near = sceneryFor(tree);
    const { frame, poke } = scene();
    const draw = (now: number) => frame(now, (c) => visitors(c, W, H, near, { [animal]: 1 }, 1));
    draw(0);
    expect(poke()).toBe(true);
    for (const now of [0.3, 0.9, 1.5, 2.2]) expect(draw(now)).toBeGreaterThan(0);
  });

  it("runs away from the finger, turns back, and is home again soon", () => {
    const { shy, frame } = scene();
    const at = (now: number) => {
      frame(now, (c) => guest(c, W, H, info, "hedgehog", 1, 1));
      return shy.dash("hedgehog");
    };
    expect(at(0)).toBeNull();
    // Nobody is in the sky.
    expect(shy.touch(0.5, 0.05)).toBe(false);
    let hit = false;
    for (let y = 0; y < H && !hit; y += 4) for (let x = 0; x < W && !hit; x += 4) hit = shy.touch(x / W, y / W);
    expect(hit).toBe(true);
    const [out, back] = [at(0.5)!, at(1.6)!];
    expect(Math.abs(out.x)).toBeGreaterThan(Math.abs(back.x));
    expect(back.left).toBe(!out.left);
    expect(at(3)).toBeNull();
  });

  it("works for company and guests in the forest, each beside its own tree", () => {
    for (const stage of [1, 2, 3, 4, 5, 6]) {
      const { frame, poke } = scene();
      const draw = (now: number) => frame(now, (c) => companion(c, PLACE, "oak", stage, 1, 1, 2));
      draw(0);
      expect(poke()).toBe(true);
      expect(draw(0.5)).toBeGreaterThan(0);
    }
  });
});

describe("gifts", () => {
  const info = sceneryFor("oak");
  const gifts = (workouts: number, light = DAY) => painted((c) => {
    for (const glowing of [false, true]) clearing(c, W, H, info, workouts, unwrapped(workouts), 1, 1, light, glowing);
  });

  it("shows nothing before the first one, then more as workouts add up", () => {
    expect(gifts(NOTHING_YET)).toBe(0);
    const [first, some, all] = [0, 14, 80].map((workouts) => gifts(workouts));
    expect(first).toBeGreaterThan(0);
    expect(some).toBeGreaterThan(first!);
    expect(all).toBeGreaterThan(some!);
    expect(gifts(80, NIGHT)).toBeGreaterThan(0);
  });

  it("opens a new one bit by bit", () => {
    const open = unwrapped(0);
    for (let i = 0; i < 40; i++) painted((c) => clearing(c, W, H, info, 1, open, i / 10, 0.1, DAY, false));
    expect(open).toEqual(unwrapped(1));
  });

  it.each(CONFIG.gifts.map(({ at }) => at))("shows the newest one beside your tree in the forest, at %i workouts", (at) => {
    expect(painted((c) => newestGift(c, PLACE, at, 1, 1, NIGHT))).toBeGreaterThan(0);
  });

  it("adds a flower for each workout", () => {
    const flowers = (count: number) => painted((c) => meadow(c, W, H, info, count, { count }, 1, 1));
    expect(flowers(0)).toBe(0);
    expect(flowers(20)).toBeGreaterThan(flowers(3));
    expect(painted((c) => posy(c, PLACE, 12, 1, 1))).toBeGreaterThan(0);
  });
});

describe("what comes and goes", () => {
  it.each(Object.keys(GUEST_NAMES) as Guest[])("draws %s, up close and in the forest", (name) => {
    expect(painted((c) => guest(c, W, H, sceneryFor("oak"), name, 1, 2))).toBeGreaterThan(0);
    expect(painted((c) => guestBeside(c, PLACE, name, 1, 1, 2))).toBeGreaterThan(0);
  });

  it.each(["fox", "sky"] as Surprise[])("draws the %s surprise by day and night", (kind) => {
    for (const light of [DAY, NIGHT]) {
      const looks = Array.from({ length: 80 }, (_, i) => painted((c) => surprise(c, W, H, i * 0.3, kind, light)));
      expect(Math.max(...looks)).toBeGreaterThan(0);
    }
  });

  it.each(["sun", "rain", "cheer"] as const)("draws a burst of %s, gone once it is over", (kind) => {
    const at = (ms: number) => painted((c) => burst(c, 1000 + ms, { kind, at: 1000 }, { x: W / 2, y: H * 0.8 }, 60));
    expect(Math.max(...[300, 900, 1500].map(at))).toBeGreaterThan(0);
    expect(at(BURST_MS)).toBe(0);
  });

  it("darkens only the night, and lights the lanterns", () => {
    const white = (light: typeof DAY) => {
      const c = createCanvas(2, 1).getContext("2d");
      c.fillStyle = "#fff";
      c.fillRect(0, 0, 1, 1);
      dusk(c as never, 2, 1, light);
      const [seen, , , , , , , empty] = c.getImageData(0, 0, 2, 1).data;
      // It never tints the empty part, where the picture behind shows through.
      expect(empty).toBe(0);
      return seen!;
    };
    expect(white(DAY)).toBe(255);
    expect(white(NIGHT)).toBeLessThan(200);
    for (const light of [DAY, NIGHT]) expect(painted((c) => lantern(c, { x: 80, y: 80 }, 1, 0, light))).toBeGreaterThan(0);
  });

  it("moves something in the air in every place and season", () => {
    for (const tree of TREE_KINDS) for (const season of SEASONS) for (const light of [DAY, NIGHT]) {
      expect(painted((c) => air(c, W, H, 3, sceneOf(tree, season), light)), `${tree} ${season}`).toBeGreaterThan(0);
    }
  });
});
