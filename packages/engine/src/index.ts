import { CONFIG, DEFAULT_SETTINGS, type Season, type TreeKind } from "./config.ts";
import { replay, type Logs, type SettingsVersion } from "./replay.ts";

export * from "./animals.ts";
export * from "./config.ts";
export * from "./daily.ts";
export * from "./dates.ts";
export * from "./forest.ts";
export * from "./gifts.ts";
export * from "./guests.ts";
export * from "./replay.ts";
export * from "./surprise.ts";
export * from "./weight.ts";

export type Condition = (typeof CONFIG.conditions)[number]["name"];

/** The `/v1/tree` response. Keep it tiny: the watch parses it in the background. */
export interface TreeState {
  v: 1;
  tree: TreeKind;
  season: Season;
  stage: number;
  cond: Condition;
  /** Leaf health from the person's own leaf goal, 25 to 100. */
  health: number;
  /** Workouts that have grown the tree. */
  growth: number;
  /** Workouts needed for the next stage, or null at the last one. */
  next: number | null;
  /** Unix seconds. */
  asOf: number;
}

export function stageFor(growth: number): number {
  return Math.max(0, CONFIG.stages.findLastIndex((min) => growth >= min));
}

export function conditionFor(health: number): Condition {
  return CONFIG.conditions.find((c) => health >= c.minHealth)?.name ?? "wilting";
}

/** Whether the tree is fully grown, so it can be planted for good. */
export const canPlant = (growth: number): boolean => stageFor(growth) === CONFIG.stages.length - 1;

/** `now` is Unix ms. Before the first settings are saved, this is a new seed. */
export function computeTree(settingsVersions: readonly SettingsVersion[], logs: Logs, now: number): TreeState {
  const { growth, health } = replay(settingsVersions, logs, now).at(-1) ?? { growth: 0, health: CONFIG.weight.startHealth };
  const latest = settingsVersions.toSorted((a, b) => (a.effectiveFrom < b.effectiveFrom ? -1 : 1)).at(-1);
  const stage = stageFor(growth);
  return {
    v: 1,
    tree: latest?.tree ?? DEFAULT_SETTINGS.tree,
    season: latest?.season ?? DEFAULT_SETTINGS.season,
    stage,
    cond: conditionFor(health),
    health,
    growth,
    next: CONFIG.stages[stage + 1] ?? null,
    asOf: Math.floor(now / 1000),
  };
}
