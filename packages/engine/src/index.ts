import { CONFIG } from "./config.ts";
import { replay, type Logs, type SettingsVersion } from "./replay.ts";

export * from "./config.ts";
export * from "./dates.ts";
export * from "./replay.ts";

export type Condition = (typeof CONFIG.conditions)[number]["name"];

/** The `/v1/tree` response. Keep it tiny: the watch parses it in the background. */
export interface TreeState {
  v: 1;
  stage: number;
  cond: Condition;
  health: number;
  growth: number;
  /** Growth needed for the next stage, or null at the last one. */
  next: number | null;
  /** Unix seconds. */
  asOf: number;
}

export function stageFor(growth: number): number {
  return Math.max(0, CONFIG.stages.findLastIndex((s) => growth >= s.minGrowth));
}

export function conditionFor(health: number): Condition {
  return CONFIG.conditions.find((c) => health >= c.minHealth)?.name ?? "wilted";
}

export function toTreeState(growth: number, health: number, asOf: number): TreeState {
  const stage = stageFor(growth);
  return {
    v: 1,
    stage,
    cond: conditionFor(health),
    health,
    growth,
    next: CONFIG.stages[stage + 1]?.minGrowth ?? null,
    asOf,
  };
}

/** `now` is Unix ms. Before the first settings are saved, this is a new seed. */
export function computeTree(settingsVersions: readonly SettingsVersion[], logs: Logs, now: number): TreeState {
  const { growth, health } = replay(settingsVersions, logs, now).at(-1) ?? CONFIG.start;
  return toTreeState(growth, health, Math.floor(now / 1000));
}
