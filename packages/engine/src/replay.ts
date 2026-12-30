import { CONFIG } from "./config.ts";
import { addDays, dateIn, daysBetween, weekday } from "./dates.ts";

export interface Settings {
  calorieTarget: number;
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
}

export type CalorieResult = "in range" | "above" | "below" | "pending" | "not logged";

export interface Day {
  date: string;
  /** Whether a workout long enough to count was logged. */
  workout: boolean;
  /** False for a workout past the weekly scoring limit. */
  workoutScored: boolean;
  kcal: number | null;
  calories: CalorieResult;
  /** Workouts short of the target. Set only on the last day of a settled week. */
  missedWorkouts: number;
  /** Totals after this day. */
  growth: number;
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
  if (!settled) return "pending";
  if (!kcal) return "not logged";
  // Integer math, so the edges of the range are exact.
  if (kcal * 100 > s.calorieTarget * (100 + s.calorieTolerancePct)) return "above";
  if (kcal * 100 < s.calorieTarget * (100 - s.calorieTolerancePct)) return "below";
  return "in range";
}

/** Replays every day from the first settings version to today. Nothing is carried between calls. */
export function replay(settingsVersions: readonly SettingsVersion[], logs: Logs, now: number): Day[] {
  if (settingsVersions.length === 0) return [];
  const versions = settingsVersions.toSorted((a, b) => (a.effectiveFrom < b.effectiveFrom ? -1 : 1));

  const kcalByDate = new Map(logs.calories.map((c) => [c.date, c.kcal]));
  const longestByDate = new Map<string, number>();
  for (const { start, minutes } of logs.workouts) {
    if (start > now) continue;
    const date = localDate(versions, start);
    longestByDate.set(date, Math.max(minutes, longestByDate.get(date) ?? 0));
  }

  const { score, healthRange, extraWorkoutDays } = CONFIG;
  let { growth, health }: { growth: number; health: number } = CONFIG.start;
  const apply = (change: { growth: number; health: number }, times = 1) => {
    growth += change.growth * times;
    health = Math.min(healthRange.max, Math.max(healthRange.min, health + change.health * times));
  };

  const days: Day[] = [];
  const today = localDate(versions, now);
  let weekStart = versions[0]!.effectiveFrom;
  let workoutDays = 0;

  for (let date = weekStart; date <= today; date = addDays(date, 1)) {
    const settings = versionOn(versions, date);
    const settled = date < today;

    const workout = (longestByDate.get(date) ?? 0) >= settings.minWorkoutMinutes;
    if (workout) workoutDays += 1;
    const workoutScored = workout && workoutDays <= settings.weeklyWorkoutTarget + extraWorkoutDays;
    if (workoutScored) apply(score.workout);

    const kcal = kcalByDate.get(date);
    const calories = calorieResult(kcal, settings, settled);
    if (calories === "in range") apply(score.caloriesInRange);
    if (calories === "above") apply(score.caloriesAbove);

    let missedWorkouts = 0;
    const tomorrow = addDays(date, 1);
    if (weekday(tomorrow) === settings.weekStartsOn) {
      // A first week, or one cut short by moving the week's start, has no penalty.
      const fullWeek = daysBetween(weekStart, tomorrow) >= 7;
      if (settled && fullWeek) {
        missedWorkouts = Math.max(0, settings.weeklyWorkoutTarget - workoutDays);
        apply(score.missedWorkout, missedWorkouts);
      }
      weekStart = tomorrow;
      workoutDays = 0;
    }

    days.push({ date, workout, workoutScored, kcal: kcal || null, calories, missedWorkouts, growth, health });
  }
  return days;
}
