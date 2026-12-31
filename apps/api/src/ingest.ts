import { DAILY_KINDS } from "@grow/engine";
import { Hono } from "hono";
import { type App, canWrite, signedIn } from "./auth.ts";
import { type Body, DAILY_MAX, fail, instant, loggableDate, number, readBody, text, WEIGHT_RANGE_KG } from "./validate.ts";

/** Far more than the 7 days a Shortcut sends, but keeps one request within the free CPU limit. */
const MAX_ITEMS = 100;

/** Validates each item, adding its position to any error so the bad field is easy to find. */
function each<T>(body: Body, field: string, read: (item: Body, at: string) => T | null): T[] {
  const list = body[field] ?? [];
  if (!Array.isArray(list)) return fail(400, `${field} must be a list`);
  if (list.length > MAX_ITEMS) return fail(400, `${field} can have at most ${MAX_ITEMS} items`);
  return list.flatMap((item, i) => {
    if (typeof item !== "object" || item === null) return fail(400, `${field}[${i}] must be an object`);
    return read(item as Body, `${field}[${i}].`) ?? [];
  });
}

const isBlank = (value: unknown) => value == null || (typeof value === "string" && value.trim() === "") || Number(value) === 0;

export const ingest = new Hono<App>();

/**
 * Safe to repeat: a calorie total replaces the last one for its date, and a workout is
 * recognized by its start time. Nothing is saved unless the whole request is valid.
 */
ingest.post("/ingest/health", signedIn, canWrite, async (c) => {
  const body = await readBody(c.req);
  const now = Date.now();
  // Health reports days without food entries as missing or zero, which means not logged.
  const calories = each(body, "calories", (item, at) =>
    isBlank(item.kcal) ? null : { date: loggableDate(item.date, now, at), kcal: number(item, "kcal", 0, 20000, { at }) });
  const workouts = each(body, "workouts", (item, at) => ({
    start: instant(item, "start", now, at),
    minutes: number(item, "minutes", 0, 1440, { at }),
    type: isBlank(item.type) ? "Workout" : text(item, "type", 80, at),
  }));

  const weights = each(body, "weights", (item, at) =>
    isBlank(item.kg) ? null : { date: loggableDate(item.date, now, at), kg: number(item, "kg", ...WEIGHT_RANGE_KG, { at }) });
  const dailies = DAILY_KINDS.flatMap((kind) => each(body, kind, (item, at) =>
    isBlank(item.amount) ? null : { kind, date: loggableDate(item.date, now, at), amount: number(item, "amount", 0, DAILY_MAX[kind], { at }) }));

  const { id } = c.var.person;
  // Unchanged rows are skipped, because each resend would otherwise use up the daily write limit.
  const statements = [
    ...calories.map(({ date, kcal }) => c.env.DB.prepare(`INSERT INTO calories (person_id, date, source, kcal) VALUES (?, ?, 'health', ?)
      ON CONFLICT DO UPDATE SET kcal = excluded.kcal WHERE kcal != excluded.kcal`).bind(id, date, kcal)),
    ...workouts.map(({ start, minutes, type }) => c.env.DB.prepare(`INSERT INTO workouts (person_id, source, start, minutes, type) VALUES (?, 'health', ?, ?, ?)
      ON CONFLICT DO UPDATE SET minutes = excluded.minutes, type = excluded.type
      WHERE minutes != excluded.minutes OR type != excluded.type`).bind(id, start, minutes, type)),
    ...weights.map(({ date, kg }) => c.env.DB.prepare(`INSERT INTO weights (person_id, date, kg, source) VALUES (?, ?, ?, 'health')
      ON CONFLICT DO UPDATE SET kg = excluded.kg WHERE source = 'health' AND kg != excluded.kg`).bind(id, date, kg)),
  ];
  for (const { kind, date, amount } of dailies) {
    statements.push(c.env.DB.prepare(`INSERT INTO dailies (person_id, kind, date, source, amount) VALUES (?, ?, ?, 'health', ?)
      ON CONFLICT DO UPDATE SET amount = excluded.amount WHERE amount != excluded.amount`).bind(id, kind, date, amount));
  }
  if (statements.length > 0) await c.env.DB.batch(statements);
  return c.json({ calories: calories.length, workouts: workouts.length, weights: weights.length, ...Object.fromEntries(DAILY_KINDS.map((kind) => [kind, dailies.filter((d) => d.kind === kind).length])) });
});
