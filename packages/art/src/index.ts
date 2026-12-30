import { CONFIG, type Condition, type Season, type TreeKind } from "@grow/engine";
import { AT, SCENES, stagesOf, TREES } from "./trees.js";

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

/** Leaf health to draw for each condition, for clients that show ready-made pictures. */
export const PICTURE_HEALTH: Record<Condition, number> = { flourishing: 1, thriving: 0.8, thirsty: 0.55, wilting: 0.3 };
