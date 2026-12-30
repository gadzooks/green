import { stageName } from "@grow/art";
import { CONFIG, type Progress, type TreeState } from "@grow/engine";
import { fromKg } from "./units.ts";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "a sapling", but names like General Sherman and "Ancient oak" read better on their own terms. */
function toBecome(tree: TreeState): string {
  const name = stageName(tree.tree, tree.stage + 1);
  if (name === "General Sherman") return name;
  const lower = name.toLowerCase();
  return `${/^[aeiou]/.test(lower) ? "an" : "a"} ${lower}`;
}

export function nextStep(tree: TreeState): string {
  if (tree.next === null) return "Fully grown. Every workout still counts.";
  return `${plural(tree.next - tree.growth, "more workout")} to become ${toBecome(tree)}`;
}

/** What to celebrate after a change, or null if nothing got better. */
export function newsFrom(before: TreeState, after: TreeState): string | null {
  if (after.stage > before.stage) return `Your tree is now ${stageName(after.tree, after.stage) === "General Sherman" ? "General Sherman" : toBecome({ ...after, stage: after.stage - 1 })}!`;
  if (after.growth > before.growth) return `Your tree grew. ${nextStep(after)}.`;
  if (after.health > before.health) return "Your leaves are filling in.";
  return null;
}

/** What a leaf health value means in terms of weight. */
export function leafSummary(health: number): string {
  const { startHealth, goalHealth } = CONFIG.weight;
  if (health < startHealth) return "Above starting weight";
  if (health === startHealth) return "At starting weight";
  if (health >= goalHealth) return "At goal weight";
  return `${Math.round(((health - startHealth) / (goalHealth - startHealth)) * 100)}% of the way to goal`;
}

export interface WeightSummary {
  detail: string;
  value: number;
  max: number;
}

export function weightSummary(weight: NonNullable<Progress["weight"]>, units: "lb" | "kg"): WeightSummary {
  const show = (kg: number) => fromKg(Math.abs(kg), units);
  const lost = weight.startKg - weight.trendKg;
  const toLose = weight.startKg - weight.goalKg;
  if (toLose <= 0) {
    const over = weight.trendKg - weight.goalKg;
    return { detail: over > 0 ? `${show(over)} ${units} over goal` : "At your goal", value: over > 0 ? 0 : 1, max: 1 };
  }
  if (lost >= toLose) return { detail: `Goal reached, ${show(lost)} ${units} lost`, value: 1, max: 1 };
  if (show(lost) === 0) return { detail: `0 of ${show(toLose)} ${units}`, value: 0, max: toLose };
  if (lost < 0) return { detail: `${show(lost)} ${units} above your start`, value: 0, max: toLose };
  return { detail: `${show(lost)} of ${show(toLose)} ${units}`, value: lost, max: toLose };
}
