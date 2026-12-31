import type { HealthStatus } from "./native.ts";
import { stageName } from "@grow/art";
import { CONFIG, type DailyProgress, ENDLESS_TREE, type Cheer, type Gift, giftsAt, type Guest, type LeafGoal, newAnimals, type Progress, type TreeKind, type TreeState } from "@grow/engine";
import { GIFT_NAMES } from "./gifts.ts";
import { fromKg, fromMl, waterUnit } from "./units.ts";
import { ANIMAL_NAMES, GUEST_NAMES } from "./wildlife.ts";

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** "Sam", "Sam and Kim" or "Sam, Kim and Lee". */
export const listed = (names: readonly string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "");

/** "a sapling", but names like General Sherman and "Ancient oak" read better on their own terms. */
function toBecome(tree: TreeState): string {
  return anA(stageName(tree.tree, tree.stage + 1));
}
export function anA(name: string): string {
  if (name === "General Sherman") return name;
  const lower = name.toLowerCase();
  return `${/^[aeiou]/.test(lower) ? "an" : "a"} ${lower}`;
}

export const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** Only counts what happened, so nothing here can be lost. */
export function vineSummary(activeWeeks: number, month: number): string {
  if (activeWeeks === 0) return "Your first leaf is one workout away";
  return `${plural(activeWeeks, "week")} growing${month > 0 ? `, ${plural(month, "workout")} this month` : ""}`;
}

/** Who arrives with a new stage. */
function moveIns(tree: TreeKind, stage: number): string {
  const names = newAnimals(tree, stage).map((animal) => ANIMAL_NAMES[animal]);
  return names.length > 0 ? `${capital(names.join(" and "))} moved in.` : "";
}

export function nextStep(tree: TreeState): string {
  if (tree.next === null && tree.tree === ENDLESS_TREE) return "It never stops spreading. Every workout helps it reach further.";
  if (tree.next === null) return "Fully grown. Every workout still counts.";
  return `${plural(tree.next - tree.growth, "more workout")} to become ${toBecome(tree)}`;
}

/** Says nothing about days missed, because they cost nothing. */
export const RESTING = "Your tree has been resting. Any workout wakes it up.";

/** Later gifts live in the tree and the sky, not in the clearing. */
export const giftNews = (gift: Gift) => `${capital(GIFT_NAMES[gift])} ${giftsAt(CONFIG.stages[3]).includes(gift) ? "for your clearing" : "just appeared"}!`;

/** What to celebrate after a change, or null if nothing got better. */
export function newsFrom(before: TreeState, after: TreeState, welcomeBack = false): string | null {
  if (welcomeBack && after.growth > before.growth) return "Welcome back! Your tree is glad to see you.";
  // Planting a finished tree starts a new one.
  if (before.next === null && after.growth === 0) return "Planted for good. Here's your new seed.";
  if (after.stage > before.stage) return `Your tree is now ${anA(stageName(after.tree, after.stage))}! ${moveIns(after.tree, after.stage)}`.trim();
  const gift = giftsAt(after.growth).slice(giftsAt(before.growth).length).at(-1);
  if (gift) return giftNews(gift);
  if (after.growth > before.growth && after.next === null && after.tree === ENDLESS_TREE) return "Your banyan spread, and a new flower opened.";
  if (after.growth > before.growth) return "Your tree grew, and a new flower opened.";
  if (after.health > before.health) return "Your leaves are filling in.";
  return null;
}

/** "Maya, Theo and Sam cheered for you", once each even if they cheered on two days. */
export const cheerSummary = (cheers: readonly Cheer[]) => `${listed([...new Set(cheers.map((cheer) => cheer.name))])} cheered for you`;
/** Those that weren't there last time. */
export const newCheers = (before: readonly Cheer[], after: readonly Cheer[]) =>
  after.filter((cheer) => !before.some((old) => old.name === cheer.name && old.date === cheer.date));

/** Who dropped by because of some water or steps. */
export const guestNews = (guest: Guest) => `${capital(GUEST_NAMES[guest])} came to visit.`;

/** What a leaf health value means for the goals someone follows. */
export function leafSummary(health: number, goals: readonly LeafGoal[]): string {
  const { startHealth, goalHealth } = CONFIG.weight;
  const share = `${Math.round(((health - startHealth) / (goalHealth - startHealth)) * 100)}%`;
  if (!goals.includes("weight")) return health >= goalHealth ? "A great week" : `${share} of a great week`;
  if (goals.length > 1) return health >= goalHealth ? "In full leaf" : health < startHealth ? "Fewer than at the start" : `${share} of the way to full`;
  if (health < startHealth) return "Above starting weight";
  if (health === startHealth) return "At starting weight";
  if (health >= goalHealth) return "At goal weight";
  return `${share} of the way to goal`;
}

export interface WeightSummary {
  detail: string;
  value: number;
  max: number;
}

export const LEAF_LABELS: Record<LeafGoal, string> = { weight: "Weight loss", water: "Water today", steps: "Steps today" };

export function dailySummary({ kind, today, target }: DailyProgress, units: "lb" | "kg"): WeightSummary {
  const show = (n: number) => (kind === "water" ? fromMl(n, units) : n).toLocaleString();
  const unit = kind === "water" ? ` ${waterUnit(units)}` : "";
  return { detail: today >= target ? `${show(today)}${unit}, goal met` : `${show(today)} of ${show(target)}${unit}`, value: Math.min(today, target), max: target };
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

export function healthSummary(status: HealthStatus | null): string {
  if (!status) return "Not synced yet.";
  if (status.state === "syncing") return "Syncing";
  if (status.state === "failed") return `Couldn't sync. ${status.message}`;
  const { workouts, steps, water, calories, weights } = status.found;
  const days = (count: number, what: string) => count > 0 && `${count} ${count === 1 ? "day" : "days"} of ${what}`;
  const found = [workouts > 0 && `${workouts} ${workouts === 1 ? "workout" : "workouts"}`, days(steps, "steps"), days(water, "water"), days(calories, "calories"), days(weights, "weight")].filter(Boolean);
  const time = new Date(status.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return found.length > 0 ? `Synced at ${time}: ${found.join(", ")}.` : `Checked at ${time}, but found nothing from the last 7 days. FitGrove may not have permission to read it.`;
}
