import { CONFIG, type Season, type TreeKind } from "./config.ts";
import { addDays, dateIn, weekday } from "./dates.ts";
import { leafHealth, weightProgress, type WeighIn, type WeightProgress } from "./weight.ts";

export interface Settings {
  tree: TreeKind;
  season: Season;
  /** Only labels logged days. Calories never move the tree. */
  calorieTarget: number | null;
  calorieTolerancePct: number;
  weeklyWorkoutTarget: number;
  minWorkoutMinutes: number;
  goalWeightKg: number | null;
  units: "lb" | "kg";
  /** 0 is Sunday. */
  weekStartsOn: number;
  timezone: string;
}

export interface SettingsVersion extends Settings {
  effectiveFrom: string;
}

export interface Logs {
  /** `start` is Unix ms. */
  workouts: readonly { start: number; minutes: number }[];
  /** At most one total per date. */
  calories: readonly { date: string; kcal: number }[];
  /** At most one per date. */
  weights: readonly WeighIn[];
}

export type CalorieResult = "in range" | "above" | "below" | "pending" | "no target" | "not logged";

export interface Day {
  date: string;
  /** Whether a workout long enough to count was logged. */
  workout: boolean;
  /** False for a workout past the weekly limit. */
  workoutScored: boolean;
  /** Workout days so far this week, including this one. */
  weekWorkouts: number;
  kcal: number | null;
  calories: CalorieResult;
  /** Workouts that have grown the tree so far. */
  growth: number;
  /** Leaf health on this day. */
  health: number;
}

/** The version in force on a date, or the first one for earlier dates. Versions are sorted. */
const versionOn = (versions: readonly SettingsVersion[], date: string) =>
  versions.findLast((v) => v.effectiveFrom <= date) ?? versions[0]!;

/** The local date of an instant, using the timezone that was set at that time. */
export function localDate(versions: readonly SettingsVersion[], ms: number): string {
  const version = versions.findLast((v) => dateIn(v.timezone, ms) >= v.effectiveFrom) ?? versions[0]!;
  return dateIn(version.timezone, ms);
}

function calorieResult(kcal: number | undefined, s: Settings, settled: boolean): CalorieResult {
  if (!kcal) return "not logged";
  if (s.calorieTarget === null) return "no target";
  if (!settled) return "pending";
  // Integer math, so the edges of the range are exact.
  if (kcal * 100 > s.calorieTarget * (100 + s.calorieTolerancePct)) return "above";
  if (kcal * 100 < s.calorieTarget * (100 - s.calorieTolerancePct)) return "below";
  return "in range";
}

const byDate = <T>(key: (item: T) => string) => (a: T, b: T) => (key(a) < key(b) ? -1 : 1);

/** Replays every day from the first settings version to today. Nothing is carried between calls. */
export function replay(settingsVersions: readonly SettingsVersion[], logs: Logs, now: number): Day[] {
  if (settingsVersions.length === 0) return [];
  const versions = settingsVersions.toSorted(byDate((v) => v.effectiveFrom));
  const weighIns = logs.weights.toSorted(byDate((w) => w.date));

  const kcalByDate = new Map(logs.calories.map((c) => [c.date, c.kcal]));
  const longestByDate = new Map<string, number>();
  for (const { start, minutes } of logs.workouts) {
    if (start > now) continue;
    const date = localDate(versions, start);
    longestByDate.set(date, Math.max(minutes, longestByDate.get(date) ?? 0));
  }

  const days: Day[] = [];
  const today = localDate(versions, now);
  let growth = 0;
  let weekWorkouts = 0;

  for (let date = versions[0]!.effectiveFrom; date <= today; date = addDays(date, 1)) {
    const settings = versionOn(versions, date);
    if (weekday(date) === settings.weekStartsOn) weekWorkouts = 0;

    const workout = (longestByDate.get(date) ?? 0) >= settings.minWorkoutMinutes;
    if (workout) weekWorkouts += 1;
    const workoutScored = workout && weekWorkouts <= settings.weeklyWorkoutTarget + CONFIG.extraWorkoutDays;
    if (workoutScored) growth += 1;

    const kcal = kcalByDate.get(date);
    days.push({
      date, workout, workoutScored, weekWorkouts, kcal: kcal || null,
      calories: calorieResult(kcal, settings, date < today),
      growth,
      health: leafHealth(weighIns, settings.goalWeightKg, date),
    });
  }
  return days;
}

export interface Progress {
  week: { done: number; target: number };
  weight: WeightProgress | null;
}

/** What the app shows beside the tree. Null before the first settings are saved. */
export function computeProgress(settingsVersions: readonly SettingsVersion[], logs: Logs, now: number): Progress | null {
  const today = replay(settingsVersions, logs, now).at(-1);
  const settings = settingsVersions.toSorted(byDate((v) => v.effectiveFrom)).at(-1);
  if (!today || !settings) return null;
  return {
    week: { done: today.weekWorkouts, target: settings.weeklyWorkoutTarget },
    weight: weightProgress(logs.weights.toSorted(byDate((w) => w.date)), settings.goalWeightKg, today.date),
  };
}
