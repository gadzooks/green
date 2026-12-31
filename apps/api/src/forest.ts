import { type Cheer, CONFIG, canPlant, computeTree, dateIn, type Forest, type ForestTree, localDate, replay, SHARING, type Sharing, TREE_KINDS, type TreeKind } from "@grow/engine";
import { Hono } from "hono";
import { type App, canWrite, signedIn } from "./auth.ts";
import { loadMembers, loadPerson, loadVersions, newVersion } from "./store.ts";
import { fail, number, oneOf, readBody, text } from "./validate.ts";

export const forest = new Hono<App>();
for (const path of ["/forest", "/plantings", "/cheers"]) forest.use(path, signedIn, canWrite);

const DAY_S = 86_400;
const seconds = () => Math.floor(Date.now() / 1000);
/** Today for this person, or in UTC before they have settings. */
const todayOf = (versions: Parameters<typeof localDate>[0]) => (versions.length > 0 ? localDate(versions, Date.now()) : dateIn("UTC", Date.now()));

/** Sharing goes both ways: only members see the other members, and only those in their own forest. */
forest.get("/forest", async (c) => {
  const { id } = c.var.person;
  const me = await c.env.DB.prepare("SELECT name, sharing, forest_id FROM people WHERE id = ?").bind(id).first<{ name: string; sharing: Sharing; forest_id: number | null }>();
  const { results: planted } = await c.env.DB.prepare("SELECT tree FROM plantings WHERE person_id = ? ORDER BY through").bind(id).all<{ tree: TreeKind }>();
  const members = me!.sharing === "none" || me!.forest_id === null ? [] : await loadMembers(c.env.DB, me!.forest_id);
  const mine = members.find((member) => member.id === id);
  // Only cheers between current members, so leaving the forest hides them too.
  const [sent, received] = mine ? await c.env.DB.batch([
    c.env.DB.prepare("SELECT person_id FROM cheers WHERE from_id = ? AND date = ?").bind(id, todayOf(mine.versions)),
    c.env.DB.prepare(`SELECT name, date FROM cheers JOIN people ON people.id = from_id
      WHERE person_id = ? AND forest_id = ? AND sharing != 'none' AND sent_at > ? ORDER BY sent_at DESC`).bind(id, me!.forest_id, seconds() - CONFIG.cheers.shownDays * DAY_S),
  ]) : [];
  const cheered = new Set((sent?.results as { person_id: number }[] | undefined)?.map((row) => row.person_id));
  const trees = members.map((member): ForestTree => {
    const { tree, season, stage, growth, health } = computeTree(member.versions, member.logs, Date.now());
    return { id: member.id, name: member.name, you: member.id === id, tree, season, stage, growth, health: member.sharing === "leaves" ? health : null, planted: member.logs.plantings.map((p) => p.tree), cheered: cheered.has(member.id) };
  });
  const reply: Forest = { name: me!.name, sharing: me!.sharing, trees, cheers: (received?.results ?? []) as unknown as Cheer[], planted: planted.map((p) => p.tree) };
  return c.json(reply);
});

forest.put("/forest", async (c) => {
  const body = await readBody(c.req);
  const name = text(body, "name", 40);
  const sharing = oneOf(body, "sharing", SHARING);
  await c.env.DB.prepare("UPDATE people SET name = ?, sharing = ? WHERE id = ?").bind(name, sharing, c.var.person.id).run();
  return c.body(null, 204);
});

/** Cheers for another member. A second one on the same day changes nothing. */
forest.post("/cheers", async (c) => {
  const { id } = c.var.person;
  const to = number(await readBody(c.req), "personId", 1, Number.MAX_SAFE_INTEGER, { whole: true });
  if (to === id) return fail(400, "personId must be someone else");
  const { results } = await c.env.DB.prepare(`SELECT id FROM people WHERE id IN (?1, ?2) AND sharing != 'none'
    AND forest_id = (SELECT forest_id FROM people WHERE id = ?1)`).bind(id, to).all();
  // The same answer for someone outside the forest and someone who doesn't exist.
  if (results.length !== 2) return fail(404, "You can cheer for people in your forest");
  const now = seconds();
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM cheers WHERE sent_at < ?").bind(now - CONFIG.cheers.keptDays * DAY_S),
    c.env.DB.prepare("INSERT INTO cheers (person_id, from_id, date, sent_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING")
      .bind(to, id, todayOf(await loadVersions(c.env.DB, id)), now),
  ]);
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
