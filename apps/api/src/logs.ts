import { computeProgress, DAILY_KINDS, localDate, replay } from "@grow/engine";
import { Hono } from "hono";
import { type App, canWrite, signedIn } from "./auth.ts";
import { loadPerson, loadVersions, newVersion } from "./store.ts";
import { date, fail, instant, loggableDate, number, oneOf, DAILY_MAX, readBody, settings, text, WEIGHT_RANGE_KG } from "./validate.ts";

export const logs = new Hono<App>();
for (const path of ["/settings", "/progress", "/history", "/workouts", "/workouts/*", "/calories/*", "/weight/*", "/daily/*"]) {
  logs.use(path, signedIn, canWrite);
}

logs.get("/settings", async (c) => {
  const versions = await loadVersions(c.env.DB, c.var.person.id);
  return c.json({ settings: versions.at(-1) ?? null });
});

logs.put("/settings", async (c) => {
  const { id } = c.var.person;
  const next = settings(await readBody(c.req));
  const { saved, save } = newVersion(c.env.DB, id, next, (await loadVersions(c.env.DB, id)).at(-1));
  await save.run();
  return c.json({ settings: saved });
});

/** Separate from /tree, so a read token never reveals someone's weight. */
logs.get("/progress", async (c) => {
  const { versions, logs } = await loadPerson(c.env.DB, c.var.person.id);
  return c.json({ progress: computeProgress(versions, logs, Date.now()) });
});

logs.get("/history", async (c) => {
  const from = date(c.req.query("from"), "from");
  const to = date(c.req.query("to"), "to");
  const { versions, logs } = await loadPerson(c.env.DB, c.var.person.id);
  const inRange = (day: { date: string }) => day.date >= from && day.date <= to;
  return c.json({
    days: replay(versions, logs, Date.now()).filter(inRange),
    workouts: versions.length === 0 ? [] : logs.workouts.map((w) => ({ ...w, date: localDate(versions, w.start) })).filter(inRange),
    weights: logs.weights.filter(inRange),
  });
});

logs.post("/workouts", async (c) => {
  const body = await readBody(c.req);
  const start = instant(body, "start", Date.now());
  const minutes = number(body, "minutes", 1, 1440);
  const type = body.type === undefined ? "Workout" : text(body, "type", 40);
  const row = await c.env.DB.prepare(`INSERT INTO workouts (person_id, source, start, minutes, type) VALUES (?, 'manual', ?, ?, ?)
    ON CONFLICT DO UPDATE SET minutes = excluded.minutes, type = excluded.type RETURNING id`)
    .bind(c.var.person.id, start, minutes, type).first<{ id: number }>();
  return c.json({ id: row!.id }, 201);
});

logs.delete("/workouts/:id", async (c) => {
  const { meta } = await c.env.DB.prepare("DELETE FROM workouts WHERE id = ? AND person_id = ?")
    .bind(c.req.param("id"), c.var.person.id).run();
  if (meta.changes === 0) fail(404, "No such workout");
  return c.body(null, 204);
});

/** Zero or null clears the manual total. */
logs.put("/calories/:date", async (c) => {
  const day = loggableDate(c.req.param("date"), Date.now());
  const body = await readBody(c.req);
  const kcal = body.kcal === null ? 0 : number(body, "kcal", 0, 20000);
  const { id } = c.var.person;
  await (kcal === 0
    ? c.env.DB.prepare("DELETE FROM calories WHERE person_id = ? AND date = ? AND source = 'manual'").bind(id, day)
    : c.env.DB.prepare(`INSERT INTO calories (person_id, date, source, kcal) VALUES (?, ?, 'manual', ?)
        ON CONFLICT DO UPDATE SET kcal = excluded.kcal`).bind(id, day, kcal)
  ).run();
  return c.body(null, 204);
});

logs.put("/weight/:date", async (c) => {
  const day = loggableDate(c.req.param("date"), Date.now());
  const kg = number(await readBody(c.req), "kg", ...WEIGHT_RANGE_KG);
  await c.env.DB.prepare(`INSERT INTO weights (person_id, date, kg, source) VALUES (?, ?, ?, 'manual')
    ON CONFLICT DO UPDATE SET kg = excluded.kg, source = excluded.source`).bind(c.var.person.id, day, kg).run();
  return c.body(null, 204);
});

/** Water in ml, or steps. Always the full total for the day. Zero clears the manual one. */
logs.put("/daily/:kind/:date", async (c) => {
  const kind = oneOf({ kind: c.req.param("kind") }, "kind", DAILY_KINDS);
  const day = loggableDate(c.req.param("date"), Date.now());
  const amount = number(await readBody(c.req), "amount", 0, DAILY_MAX[kind]);
  const { id } = c.var.person;
  await (amount === 0
    ? c.env.DB.prepare("DELETE FROM dailies WHERE person_id = ? AND kind = ? AND date = ? AND source = 'manual'").bind(id, kind, day)
    : c.env.DB.prepare(`INSERT INTO dailies (person_id, kind, date, source, amount) VALUES (?, ?, ?, 'manual', ?)
        ON CONFLICT DO UPDATE SET amount = excluded.amount`).bind(id, kind, day, amount)
  ).run();
  return c.body(null, 204);
});
