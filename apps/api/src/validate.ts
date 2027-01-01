import { DEFAULT_SETTINGS, isDate, isTimezone, type LeafGoal, LEAF_GOALS, SEASONS, type Settings, TREE_KINDS } from "@grow/engine";
import { HTTPException } from "hono/http-exception";

/** The most water (ml) or steps believed for one day. */
export const DAILY_MAX = { water: 20_000, steps: 200_000 } as const;

export const WEIGHT_RANGE_KG = [20, 500] as const;

export type Body = Record<string, unknown>;

export const fail = (status: 400 | 403 | 404 | 429 | 503, error: string): never => {
  throw new HTTPException(status, { res: Response.json({ error }, { status }) });
};

export async function readBody(request: { json(): Promise<unknown> }): Promise<Body> {
  const body = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) return fail(400, "Send a JSON object");
  return body as Body;
}

// `at` prefixes the field name in errors, to point into a list.

/** Accepts numbers sent as text, because iOS Shortcuts often does that. */
export function number(body: Body, field: string, min: number, max: number, { whole = false, at = "" } = {}): number {
  const raw = body[field];
  const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  if (typeof value !== "number" || !(value >= min && value <= max) || (whole && !Number.isInteger(value))) {
    return fail(400, `${at}${field} must be a ${whole ? "whole " : ""}number from ${min} to ${max}`);
  }
  return value;
}

export function text(body: Body, field: string, max: number, at = ""): string {
  const value = body[field];
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    return fail(400, `${at}${field} must be text of 1 to ${max} characters`);
  }
  return value.trim();
}

export function date(value: unknown, field: string): string {
  return isDate(value) ? value : fail(400, `${field} must be a date like 2026-12-26`);
}

/** A date that has started somewhere in the world. The furthest timezone is UTC+14. */
export function loggableDate(value: unknown, now: number, at = ""): string {
  const day = date(value, `${at}date`);
  return Date.parse(day) <= now + 14 * 3_600_000 ? day : fail(400, `${at}date can't be in the future`);
}

export function instant(body: Body, field: string, now: number, at = ""): number {
  const value = body[field];
  const hasZone = typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d.*(Z|[+-]\d\d:?\d\d)$/.test(value);
  const ms = hasZone ? Date.parse(value) : NaN;
  if (Number.isNaN(ms)) return fail(400, `${at}${field} must be a time with a timezone, like 2026-12-26T08:00:00-08:00`);
  return ms <= now + 10 * 60_000 ? ms : fail(400, `${at}${field} can't be in the future`);
}

export function oneOf<T extends string>(body: Body, field: string, choices: readonly T[], fallback?: T): T {
  const value = body[field] ?? fallback;
  return choices.find((c) => c === value) ?? fail(400, `${field} must be one of: ${choices.join(", ")}`);
}

/** Any of the leaf goals, in their usual order and without repeats. */
function leafGoals(body: Body): LeafGoal[] {
  const { leafGoals: list } = body;
  if (list === undefined) return oldLeafGoals(body);
  if (!Array.isArray(list) || !list.every((goal) => LEAF_GOALS.includes(goal))) {
    return fail(400, `leafGoals must be a list of any of: ${LEAF_GOALS.join(", ")}`);
  }
  return LEAF_GOALS.filter((goal) => list.includes(goal));
}

/** Settings from before several goals have one `leafGoal`. Those from before that only have a goal weight, or none. */
function oldLeafGoals(body: Body): LeafGoal[] {
  const goal = oneOf(body, "leafGoal", ["none", ...LEAF_GOALS], body.goalWeightKg == null ? "none" : "weight");
  return goal === "none" ? [] : [goal];
}

/** Checks settings from the app and from the database. */
export function settings(body: Body): Settings {
  const units = body.units;
  if (units !== "lb" && units !== "kg") return fail(400, "units must be lb or kg");
  const timezone = text(body, "timezone", 64);
  if (!isTimezone(timezone)) return fail(400, "timezone must be an IANA name like America/Los_Angeles");
  return {
    tree: oneOf(body, "tree", TREE_KINDS, DEFAULT_SETTINGS.tree),
    season: oneOf(body, "season", SEASONS, DEFAULT_SETTINGS.season),
    calorieTarget: body.calorieTarget == null ? null : number(body, "calorieTarget", 500, 10000, { whole: true }),
    calorieTolerancePct: number(body, "calorieTolerancePct", 0, 50, { whole: true }),
    weeklyWorkoutTarget: number(body, "weeklyWorkoutTarget", 0, 7, { whole: true }),
    minWorkoutMinutes: number(body, "minWorkoutMinutes", 1, 600, { whole: true }),
    // Apps from before leaf goals don't send these.
    leafGoals: leafGoals(body),
    waterTargetMl: body.waterTargetMl === undefined ? DEFAULT_SETTINGS.waterTargetMl : number(body, "waterTargetMl", 200, 10000),
    stepTarget: body.stepTarget === undefined ? DEFAULT_SETTINGS.stepTarget : number(body, "stepTarget", 500, 100000, { whole: true }),
    goalWeightKg: body.goalWeightKg == null ? null : number(body, "goalWeightKg", 20, 500),
    units,
    weekStartsOn: number(body, "weekStartsOn", 0, 6, { whole: true }),
    timezone,
  };
}
