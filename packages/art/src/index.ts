import { CONFIG, type Condition, type Season, type TreeKind } from "@grow/engine";
import { AT, SCENES, stagesOf, TREES } from "./trees.js";

export * from "./light.ts";
export * from "./trees.js";

export const stageName = (tree: TreeKind, stage: number): string => stagesOf(tree)[stage]?.[0] ?? `Stage ${stage}`;

export const sceneOf = (tree: TreeKind, season: Season) => SCENES[season === "home" ? TREES[tree].home : season]!;

/** How big to draw a tree with this many workouts, from 0 to 1. Every workout adds a little. */
export function sizeFor(workouts: number): number {
  const { stages } = CONFIG;
  const stage = stages.findLastIndex((min) => workouts >= min);
  const [from, to] = [stages[stage], stages[stage + 1]];
  if (from === undefined) return 0;
  if (to === undefined) return 1;
  return AT[stage]! + ((AT[stage + 1]! - AT[stage]!) * (workouts - from)) / (to - from);
}

/** Points of leaf health, and how full to draw the leaves there. 75 is where everyone starts, and it looks lush. */
const LEAVES: readonly (readonly [number, number])[] = [[0, 0.1], [25, 0.25], [45, 0.55], [75, 0.93], [100, 1]];

/** How full to draw the leaves for a leaf health, from 0 to 1. */
export function leavesFor(health: number): number {
  const next = Math.max(1, LEAVES.findIndex(([at]) => at >= health));
  const [from, a] = LEAVES[next - 1]!;
  const [to, b] = LEAVES[next]!;
  return a + ((b - a) * (health - from)) / (to - from);
}

/** Leaf fullness to draw for each condition, for clients that show ready-made pictures. */
export const PICTURE_HEALTH: Record<Condition, number> = { flourishing: 1, thriving: 0.93, thirsty: 0.65, wilting: 0.3 };
