import { type Cheer, CONFIG, canPlant, computeTree, dateIn, type Forest, type ForestTree, localDate, replay, SHARING, type Sharing, TREE_KINDS, type TreeKind } from "@grow/engine";
import { Hono } from "hono";
import { type App, canWrite, signedIn } from "./auth.ts";
import { NOT_IN_IT, together } from "./forests.ts";
import { loadMembers, loadPerson, loadVersions, newVersion } from "./store.ts";
import { fail, number, oneOf, readBody, text } from "./validate.ts";

export const forest = new Hono<App>();
for (const path of ["/forest", "/plantings", "/cheers"]) forest.use(path, signedIn, canWrite);

const DAY_S = 86_400;
const seconds = () => Math.floor(Date.now() / 1000);
/** Today for this person, or in UTC before they have settings. */
const todayOf = (versions: Parameters<typeof localDate>[0]) => (versions.length > 0 ? localDate(versions, Date.now()) : dateIn("UTC", Date.now()));

interface Membership {
  id: number;
  name: string;
  sharing: Sharing;
  owner_id: number | null;
  inviter: string | null;
}
type Named = { id: number; name: string };

/** One of your forests: the one asked for if you are in it, otherwise the first. Only members see members. */
forest.get("/forest", async (c) => {
  const { id } = c.var.person;
  const db = c.env.DB;
  const [me, planted, memberships, waiting, company] = await db.batch([
    db.prepare("SELECT name FROM people WHERE id = ?").bind(id),
    db.prepare("SELECT tree FROM plantings WHERE person_id = ? ORDER BY through").bind(id),
    db.prepare(`SELECT forests.id, forests.name, members.sharing, owner_id, inviter.name AS inviter FROM members
      JOIN forests ON forests.id = members.forest_id LEFT JOIN people inviter ON inviter.id = invited_by
      WHERE person_id = ? ORDER BY members.since, forests.id`).bind(id),
    // Who is already in the forests you are invited to.
    db.prepare(`SELECT theirs.forest_id AS id, people.name FROM members mine JOIN members theirs ON theirs.forest_id = mine.forest_id
      JOIN people ON people.id = theirs.person_id WHERE mine.person_id = ? AND mine.sharing = 'none' AND theirs.sharing != 'none' ORDER BY people.id`).bind(id),
    // Who else is in your own forests, or invited to them.
    db.prepare(`SELECT theirs.forest_id, theirs.person_id AS id, theirs.sharing = 'none' AS invited FROM members mine JOIN members theirs ON theirs.forest_id = mine.forest_id
      WHERE mine.person_id = ?1 AND mine.sharing != 'none' AND theirs.person_id != ?1 ORDER BY theirs.person_id`).bind(id),
  ]);
  const all = memberships!.results as unknown as Membership[];
  const joined = all.filter((one) => one.sharing !== "none");
  const here = joined.find((one) => one.id === Number(c.req.query("id"))) ?? joined[0];
  const members = here ? await loadMembers(db, here.id) : [];
  const mine = members.find((member) => member.id === id);
  // Only cheers between people who still share a forest, so leaving hides them too.
  const [sent, received, known] = here && mine ? await db.batch([
    db.prepare("SELECT person_id FROM cheers WHERE from_id = ? AND date = ?").bind(id, todayOf(mine.versions)),
    db.prepare(`SELECT name, date FROM cheers JOIN people ON people.id = from_id
      WHERE person_id = ?1 AND sent_at > ?2 AND ${together("?1", "from_id")} ORDER BY sent_at DESC`).bind(id, seconds() - CONFIG.cheers.shownDays * DAY_S),
    db.prepare(`SELECT id, name, EXISTS (SELECT 1 FROM members WHERE person_id = people.id AND forest_id = ?2) AS invited FROM people
      WHERE id != ?1 AND ${together("?1", "people.id")}
      AND NOT EXISTS (SELECT 1 FROM members WHERE person_id = people.id AND forest_id = ?2 AND sharing != 'none') ORDER BY name`).bind(id, here.id),
  ]) : [];
  const cheered = new Set((sent?.results as { person_id: number }[] | undefined)?.map((row) => row.person_id));
  const trees = members.map((member): ForestTree => {
    const { tree, season, stage, growth, health } = computeTree(member.versions, member.logs, Date.now());
    return { id: member.id, name: member.name, you: member.id === id, tree, season, stage, growth, health: member.sharing === "leaves" ? health : null, planted: member.logs.plantings.map((p) => p.tree), cheered: cheered.has(member.id) };
  });
  const reply: Forest = {
    id: here?.id ?? null, title: here?.name ?? null, mine: here?.owner_id === id,
    forests: joined.map((one) => ({
      id: one.id, name: one.name, mine: one.owner_id === id,
      people: (company!.results as { forest_id: number; id: number; invited: number }[]).filter((row) => row.forest_id === one.id).map((row) => ({ id: row.id, invited: row.invited === 1 })),
    })),
    invitations: all.filter((one) => one.sharing === "none").map((one) => ({
      id: one.id, name: one.name, from: one.inviter, people: (waiting!.results as unknown as Named[]).filter((row) => row.id === one.id).map((row) => row.name),
    })),
    known: ((known?.results ?? []) as unknown as (Named & { invited: number })[]).map(({ id, name, invited }) => ({ id, name, invited: invited === 1 })),
    name: (me!.results[0] as unknown as Named).name, sharing: here?.sharing ?? "none", trees,
    cheers: (received?.results ?? []) as unknown as Cheer[], planted: (planted!.results as { tree: TreeKind }[]).map((p) => p.tree),
  };
  return c.json(reply);
});

/** What you share in one forest, and your name in all of them. For a forest you are invited to, this accepts. */
forest.put("/forest", async (c) => {
  const body = await readBody(c.req);
  const forestId = number(body, "id", 1, Number.MAX_SAFE_INTEGER, { whole: true });
  const name = text(body, "name", 40);
  const sharing = oneOf(body, "sharing", SHARING.filter((one) => one !== "none"));
  const { id } = c.var.person;
  const { meta } = await c.env.DB.prepare(`UPDATE members SET sharing = ?1, since = CASE sharing WHEN 'none' THEN ?2 ELSE since END
    WHERE person_id = ?3 AND forest_id = ?4`).bind(sharing, seconds(), id, forestId).run();
  if (meta.changes === 0) fail(404, NOT_IN_IT);
  await c.env.DB.prepare("UPDATE people SET name = ? WHERE id = ?").bind(name, id).run();
  return c.body(null, 204);
});

/** Cheers for another member. A second one on the same day changes nothing. */
forest.post("/cheers", async (c) => {
  const { id } = c.var.person;
  const to = number(await readBody(c.req), "personId", 1, Number.MAX_SAFE_INTEGER, { whole: true });
  if (to === id) return fail(400, "personId must be someone else");
  const { results } = await c.env.DB.prepare(`SELECT 1 WHERE ${together("?1", "?2")}`).bind(id, to).all();
  // The same answer for someone outside the forest and someone who doesn't exist.
  if (results.length === 0) return fail(404, "You can cheer for people in your forests");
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
