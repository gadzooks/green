import { CONFIG, ENDLESS_TREE, type Condition, type Season, type TreeKind } from "@grow/engine";
import { AT, SCENES, stagesOf, TREES } from "./trees.js";

export * from "./light.ts";
export * from "./trees.js";

export const stageName = (tree: TreeKind, stage: number): string => stagesOf(tree)[stage]?.[0] ?? `Stage ${stage}`;

export const sceneOf = (tree: TreeKind, season: Season) => SCENES[season === "home" ? TREES[tree].home : season]!;

/** How many workouts past the last stage bring a banyan halfway from 1 to 2. It never gets all the way. */
const HALF_SPREAD = 60;

/** How big to draw a tree with this many workouts, from 0 to 1, or toward 2 for a banyan. Every workout adds a little. */
export function sizeFor(workouts: number, tree?: TreeKind): number {
  const { stages } = CONFIG;
  const stage = stages.findLastIndex((min) => workouts >= min);
  const [from, to] = [stages[stage], stages[stage + 1]];
  if (from === undefined) return 0;
  if (to === undefined) return tree === ENDLESS_TREE ? 2 - HALF_SPREAD / (HALF_SPREAD + workouts - from) : 1;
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
