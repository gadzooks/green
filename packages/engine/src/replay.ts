import { CONFIG, DAILY_KINDS, type LeafGoal, type Season, type TreeKind } from "./config.ts";
import { dailyHealth, type DailyProgress, type DailyTotal } from "./daily.ts";
import { addDays, dateIn, daysBetween, weekday } from "./dates.ts";
import { type Guest, guestOn } from "./guests.ts";
import { leafHealth, weightProgress, type WeighIn, type WeightProgress } from "./weight.ts";

export interface Settings {
  tree: TreeKind;
  season: Season;
  /** Only labels logged days. Calories never move the tree. */
  calorieTarget: number | null;
  calorieTolerancePct: number;
  weeklyWorkoutTarget: number;
  minWorkoutMinutes: number;
  /** In the order of `LEAF_GOALS`, without repeats. */
  leafGoals: readonly LeafGoal[];
  goalWeightKg: number | null;
  waterTargetMl: number;
  stepTarget: number;
  units: "lb" | "kg";
  /** 0 is Sunday. */
  weekStartsOn: number;
  timezone: string;
}

export interface SettingsVersion extends Settings {
  effectiveFrom: string;
}

/** A finished tree that now stands in the forest for good. */
export interface Planting {
  tree: TreeKind;
  /** The day of its last workout. Later ones grow the next tree. */
  through: string;
}

export interface Logs {
  /** `start` is Unix ms. */
  workouts: readonly { start: number; minutes: number }[];
  /** At most one total per date. */
  calories: readonly { date: string; kcal: number }[];
  /** At most one per date. */
  weights: readonly WeighIn[];
  /** At most one total per kind and date. */
  dailies?: readonly DailyTotal[];
  plantings?: readonly Planting[];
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
  /** Workouts that have grown the current tree so far. */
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

const targetOf = (s: Settings) => ({ water: s.waterTargetMl, steps: s.stepTarget });

function healthOn(date: string, settings: Settings, weighIns: readonly WeighIn[], dailies: readonly DailyTotal[]): number {
  const { startHealth, goalHealth, minHealth } = CONFIG.weight;
  if (settings.leafGoals.length === 0) return goalHealth;
  const healths = settings.leafGoals.map((goal) =>
    goal === "weight" ? leafHealth(weighIns, settings.goalWeightKg, date) : dailyHealth(dailies, goal, targetOf(settings)[goal], date));
  // Each goal adds its own leaves, so following another one never costs any.
  const earned = healths.reduce((sum, health) => sum + health - startHealth, 0);
  return Math.min(goalHealth, Math.max(minHealth, startHealth + earned));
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

  const planted = new Set(logs.plantings?.map((p) => p.through));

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
    // Counted from the logs like everything else, so a late sync still reaches the right tree.
    if (planted.has(date)) growth = 0;

    const kcal = kcalByDate.get(date);
    days.push({
      date, workout, workoutScored, weekWorkouts, kcal: kcal || null,
      calories: calorieResult(kcal, settings, date < today),
      growth,
      health: healthOn(date, settings, weighIns, logs.dailies ?? []),
    });
  }
  return days;
}

export interface Week {
  /** First day of the week. */
  start: string;
  /** Days with a workout. */
  workouts: number;
  /** Whether it reached the target that was set at the time. */
  met: boolean;
}

export interface Progress {
  /** The latest weeks, oldest first and including this one. */
  weeks: Week[];
  /** Weeks with any workout, ever. It never falls or starts over, unlike a streak. */
  activeWeeks: number;
  /** Workout days this calendar month. */
  month: number;
  week: { done: number; target: number };
  /** Null unless weight is one of the leaf goals. */
  weight: WeightProgress | null;
  /** Water and steps, for those who follow them. */
  daily: DailyProgress[];
  /** No workout for a while. Costs nothing. */
  resting: boolean;
  /** Today's workout ended a rest. */
  welcomeBack: boolean;
  /** Today already has a workout that counts, so a reminder would be pointless. */
  movedToday: boolean;
  /** Today's small visitor, for some water or steps. Only its owner sees it. */
  guest: Guest | null;
}

/** Weeks since the start, by the day that starts a week now. */
function weeksOf(days: readonly Day[], versions: readonly SettingsVersion[], weekStartsOn: number): Week[] {
  const weeks: Week[] = [];
  for (const { date, workout } of days) {
    if (weeks.length === 0 || weekday(date) === weekStartsOn) weeks.push({ start: date, workouts: 0, met: false });
    const week = weeks.at(-1)!;
    if (workout) week.workouts += 1;
    // The last day decides, so changing the target doesn't rescore earlier weeks.
    week.met = week.workouts > 0 && week.workouts >= versionOn(versions, date).weeklyWorkoutTarget;
  }
  return weeks;
}

/** What the app shows beside the tree. Null before the first settings are saved. */
export function computeProgress(settingsVersions: readonly SettingsVersion[], logs: Logs, now: number): Progress | null {
  const days = replay(settingsVersions, logs, now);
  const today = days.at(-1);
  const versions = settingsVersions.toSorted(byDate((v) => v.effectiveFrom));
  const settings = versions.at(-1);
  if (!today || !settings) return null;
  const weeks = weeksOf(days, versions, settings.weekStartsOn);
  const [latest, previous] = days.filter((d) => d.workout).slice(-2).reverse();
  return {
    resting: latest !== undefined && daysBetween(latest.date, today.date) >= CONFIG.restDays,
    welcomeBack: latest?.date === today.date && previous !== undefined && daysBetween(previous.date, latest.date) >= CONFIG.restDays,
    movedToday: today.workout,
    guest: guestOn(today.date, logs.dailies ?? [], targetOf(settings)),
    weeks: weeks.slice(-CONFIG.vineWeeks),
    activeWeeks: weeks.filter((w) => w.workouts > 0).length,
    month: days.filter((d) => d.workout && d.date.slice(0, 7) === today.date.slice(0, 7)).length,
    week: { done: today.weekWorkouts, target: settings.weeklyWorkoutTarget },
    weight: settings.leafGoals.includes("weight") ? weightProgress(logs.weights.toSorted(byDate((w) => w.date)), settings.goalWeightKg, today.date) : null,
    daily: DAILY_KINDS.filter((kind) => settings.leafGoals.includes(kind))
      .map((kind) => ({ kind, today: logs.dailies?.find((d) => d.kind === kind && d.date === today.date)?.amount ?? 0, target: targetOf(settings)[kind] })),
  };
}
