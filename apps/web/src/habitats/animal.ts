import type { Drawn } from "@grow/art";
import { type Ctx, el } from "../sketch.ts";

/** Around a tree, in tree units from the trunk, and how far down the hill as a share of the height. */
export interface Spot {
  x: number;
  down: number;
  size: number;
  /** Facing left. */
  flip?: boolean;
  /** Passed on to `draw`, such as how far an arm is raised. */
  pose?: number;
}

/** How one animal looks, and where it stays. The engine decides when it arrives. */
export interface HabitatAnimalArt {
  /** For "... moved in". */
  name: string;
  /** Teases it before it arrives. It must never name it. */
  hint: string;
  /** About 1 unit tall, feet at 0,0, facing right. `t` is seconds. */
  draw: (c: Ctx, t: number, pose?: number) => void;
  /** Behind the shared animals, or in front of everything. */
  layer: "back" | "front";
  /** Where it stays up close, or null to hang from a branch instead. */
  spot: (t: number, scene: { settled: boolean; limb: number }) => Spot | null;
  /** Its size beside a tree in the forest, and how wide it is for its height. */
  beside: { size: number; wide: number; pose?: (t: number) => number };
}

/** Where a picture's tree is, in the units of the layer. */
export type Scale = { k: number; gy: number; B: number; cx: number };
export const scaleOf = (W: number, I: Drawn): Scale => ({ k: W / I.W, gy: I.gy * (W / I.W), B: I.B * (W / I.W), cx: W / 2 });

/** Fingers, toes or claws in a row. */
export const toes = (c: Ctx, x: number, y: number, f: string, gap = .045, r = .024) => { for (const k of [-1, 0, 1]) el(c, x + k * gap, y, r, r * 1.1, 0, f); };
