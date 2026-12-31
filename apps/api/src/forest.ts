import { canPlant, computeTree, type Forest, type ForestTree, replay, SHARING, type Sharing, TREE_KINDS, type TreeKind } from "@grow/engine";
import { Hono } from "hono";
import { type App, canWrite, signedIn } from "./auth.ts";
import { loadMembers, loadPerson, newVersion } from "./store.ts";
import { fail, oneOf, readBody, text } from "./validate.ts";

export const forest = new Hono<App>();
for (const path of ["/forest", "/plantings"]) forest.use(path, signedIn, canWrite);

/** Sharing goes both ways: only members see the other members. */
forest.get("/forest", async (c) => {
  const { id } = c.var.person;
  const me = await c.env.DB.prepare("SELECT name, sharing FROM people WHERE id = ?").bind(id).first<{ name: string; sharing: Sharing }>();
  const { results: planted } = await c.env.DB.prepare("SELECT tree FROM plantings WHERE person_id = ? ORDER BY through").bind(id).all<{ tree: TreeKind }>();
  const members = me!.sharing === "none" ? [] : await loadMembers(c.env.DB);
  const trees = members.map((member): ForestTree => {
    const { tree, season, stage, growth, health } = computeTree(member.versions, member.logs, Date.now());
    return { id: member.id, name: member.name, you: member.id === id, tree, season, stage, growth, health: member.sharing === "leaves" ? health : null, planted: member.logs.plantings.map((p) => p.tree) };
  });
  const reply: Forest = { name: me!.name, sharing: me!.sharing, trees, planted: planted.map((p) => p.tree) };
  return c.json(reply);
});

forest.put("/forest", async (c) => {
  const body = await readBody(c.req);
  const name = text(body, "name", 40);
  const sharing = oneOf(body, "sharing", SHARING);
  await c.env.DB.prepare("UPDATE people SET name = ?, sharing = ? WHERE id = ?").bind(name, sharing, c.var.person.id).run();
  return c.body(null, 204);
});

/** Plants a fully grown tree for good, and starts a new seed of the chosen kind. */
forest.post("/plantings", async (c) => {
  const { id } = c.var.person;
  const tree = oneOf(await readBody(c.req), "tree", TREE_KINDS);
  const { versions, logs } = await loadPerson(c.env.DB, id);
  const latest = versions.at(-1);
  const days = replay(versions, logs, Date.now());
  const lastWorkout = days.findLast((day) => day.workoutScored);
  if (!latest || !lastWorkout || !canPlant(days.at(-1)!.growth)) return fail(400, "Only a fully grown tree can be planted");
  const { effectiveFrom: _, ...settings } = latest;
  // One transaction, so a tree is never planted without its successor.
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO plantings (person_id, through, tree) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(id, lastWorkout.date, latest.tree),
    newVersion(c.env.DB, id, { ...settings, tree }, latest).save,
  ]);
  return c.body(null, 204);
});
