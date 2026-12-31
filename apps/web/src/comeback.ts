import { stageName } from "@grow/art";
import { CONFIG, giftsAt, stageFor, type TreeState } from "@grow/engine";
import { GIFT_NAMES } from "./gifts.ts";
import { VISITOR_NAMES, visitorsAt } from "./wildlife.ts";
import { anA, plural } from "./words.ts";

/** Enough to follow, without making anyone wait. */
export const MOST_STEPS = 6;
/** Time to recognize the old tree before it changes. */
export const LOOK_MS = 1100;
/** Time for each step to grow and be read. */
export const STEP_MS = 2100;

/** A tree at an earlier size on its way to `after`. The leaves fill in along with it. */
function at(growth: number, before: TreeState, after: TreeState): TreeState {
  const stage = stageFor(growth);
  const share = (growth - before.growth) / (after.growth - before.growth);
  return { ...after, growth, stage, next: CONFIG.stages[stage + 1] ?? null, health: Math.round(before.health + (after.health - before.health) * share) };
}

/**
 * The trees to show one after another, from the last one seen to the real one. After a long time away
 * it keeps the workouts that brought the most. Anything but growth of the same tree is a single step.
 */
export function stepsBetween(before: TreeState, after: TreeState): TreeState[] {
  const count = after.growth - before.growth;
  if (count <= 1) return [after];
  const all = Array.from({ length: count - 1 }, (_, i) => before.growth + i + 1);
  const worth = (growth: number) => ((CONFIG.stages as readonly number[]).includes(growth) ? 2 : CONFIG.gifts.some((gift) => gift.at === growth) ? 1 : 0);
  const kept = all.toSorted((a, b) => worth(b) - worth(a) || b - a).slice(0, MOST_STEPS - 1).sort((a, b) => a - b);
  return [...kept.map((growth) => at(growth, before, after)), after];
}

/** What to show again on request, and to sum up. */
export interface Since {
  before: TreeState;
  after: TreeState;
}

/** What changed, in words. It only counts what happened, never the days between. */
export function sinceSummary({ before, after }: Since): { grew: string; brought: string[] } {
  const workouts = after.growth - before.growth;
  const became = after.stage > before.stage ? ` It's now ${anA(stageName(after.tree, after.stage))}.` : "";
  return {
    grew: `${plural(workouts, "workout")} grew your tree.${became}`,
    brought: [
      ...visitorsAt(after.tree, after.stage).slice(visitorsAt(after.tree, before.stage).length).map((name) => VISITOR_NAMES[name]),
      ...giftsAt(after.growth).slice(giftsAt(before.growth).length).map((name) => GIFT_NAMES[name]),
      ...(after.health > before.health ? ["fuller leaves"] : []),
      workouts === 1 ? "a new flower" : `${workouts} new flowers`,
    ],
  };
}
