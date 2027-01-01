import { MAX_STARTED } from "@grow/engine";
import { Hono } from "hono";
import { type App, canWrite, hash, normalizeCode, signedIn } from "./auth.ts";
import { fail, number, readBody, text } from "./validate.ts";

/** Starting, joining and leaving forests. What a forest shows is in `forest.ts`. */
export const forests = new Hono<App>();
for (const path of ["/forests", "/forests/*"]) forests.use(path, signedIn, canWrite);

/** The same answer for a forest you aren't in and one that doesn't exist. */
export const NOT_IN_IT = "You aren't in that forest";
/** Each look at a forest reads everyone's logs, and a phone can't show more. */
const MAX_MEMBERS = 20;
const MAX_FORESTS = 10;
const seconds = () => Math.floor(Date.now() / 1000);
const idIn = (c: { req: { param(): Record<string, string> } }, field: string) => number(c.req.param(), field, 1, Number.MAX_SAFE_INTEGER, { whole: true });

/** SQL that is true when both people are in the same forest. Takes the numbers of their parameters, or columns. */
export const together = (one: string, other: string) => `EXISTS (SELECT 1 FROM members a JOIN members b ON a.forest_id = b.forest_id
  WHERE a.person_id = ${one} AND b.person_id = ${other} AND a.sharing != 'none' AND b.sharing != 'none')`;

/** Fails unless this person has joined that forest. Being invited is not enough. */
export async function isMember(db: D1Database, personId: number, forestId: number): Promise<void> {
  if (!(await db.prepare("SELECT 1 FROM members WHERE person_id = ? AND forest_id = ? AND sharing != 'none'").bind(personId, forestId).first())) fail(404, NOT_IN_IT);
}

export async function checkRoom(db: D1Database, forestId: number): Promise<void> {
  const row = await db.prepare("SELECT count(*) AS n FROM members WHERE forest_id = ?").bind(forestId).first<{ n: number }>();
  if (row!.n >= MAX_MEMBERS) fail(400, `A forest has room for ${MAX_MEMBERS} people`);
}

async function mustOwn(db: D1Database, personId: number, forestId: number): Promise<void> {
  await isMember(db, personId, forestId);
  if (!(await db.prepare("SELECT 1 FROM forests WHERE id = ? AND owner_id = ?").bind(forestId, personId).first())) fail(403, "Only the person who started this forest can do that");
}

/**
 * Run after someone's memberships are deleted. A forest they started passes to whoever has been there longest.
 * One with nobody left in it is deleted, with its invitations. `person` is SQL for their id, using the given values.
 */
export function tidyForests(db: D1Database, person: string, ...values: (number | string | null)[]): D1PreparedStatement[] {
  const empty = "(SELECT id FROM forests WHERE NOT EXISTS (SELECT 1 FROM members WHERE forest_id = forests.id AND sharing != 'none'))";
  return [
    db.prepare(`UPDATE forests SET owner_id = (SELECT person_id FROM members WHERE forest_id = forests.id AND sharing != 'none' ORDER BY since, person_id LIMIT 1)
      WHERE owner_id IN ${person} AND NOT EXISTS (SELECT 1 FROM members WHERE forest_id = forests.id AND person_id = owner_id)`).bind(...values),
    db.prepare(`DELETE FROM members WHERE forest_id IN ${empty}`),
    db.prepare(`DELETE FROM invites WHERE forest_id IN ${empty}`),
    // An old column that still points at a forest.
    db.prepare(`UPDATE people SET forest_id = NULL WHERE forest_id IN ${empty}`),
    db.prepare(`DELETE FROM forests WHERE id IN ${empty}`),
  ];
}

/** Takes someone out, with the codes they sent for that forest, so they can't use one to return. */
async function takeOut(db: D1Database, personId: number, forestId: number, name: string | null = null): Promise<void> {
  const [removed] = await db.batch([
    db.prepare("DELETE FROM members WHERE person_id = ?1 AND forest_id = ?2 AND (?3 IS NULL OR EXISTS (SELECT 1 FROM people WHERE id = ?1 AND name = ?3))").bind(personId, forestId, name),
    db.prepare("DELETE FROM invites WHERE invited_by = ?1 AND forest_id = ?2 AND NOT EXISTS (SELECT 1 FROM members WHERE person_id = ?1 AND forest_id = ?2)").bind(personId, forestId),
    ...tidyForests(db, "(?1)", personId),
  ]);
  if (removed!.meta.changes === 0) fail(404, name === null ? NOT_IN_IT : "That person has changed or already left. Reopen this page");
}

/** Starts a forest with only you in it, and your leaves private. */
forests.post("/forests", async (c) => {
  const name = text(await readBody(c.req), "name", 40);
  const { id } = c.var.person;
  const db = c.env.DB;
  const mine = await db.prepare("SELECT count(*) AS n FROM members WHERE person_id = ? AND sharing != 'none'").bind(id).first<{ n: number }>();
  if (mine!.n >= MAX_FORESTS) fail(400, `You can be in ${MAX_FORESTS} forests`);
  const started = await db.prepare("SELECT count(*) AS n FROM forests WHERE owner_id = ?").bind(id).first<{ n: number }>();
  if (started!.n >= MAX_STARTED) fail(400, `You can start ${MAX_STARTED} forests. Delete one to start another`);
  const [made] = await db.batch<{ id: number }>([
    db.prepare("INSERT INTO forests (created_at, name, owner_id) VALUES (?, ?, ?) RETURNING id").bind(seconds(), name, id),
    db.prepare("INSERT INTO members (person_id, forest_id, sharing, since) VALUES (?, last_insert_rowid(), 'growth', ?)").bind(id, seconds()),
  ]);
  return c.json({ id: made!.results[0]!.id }, 201);
});

forests.put("/forests/:id", async (c) => {
  const forestId = idIn(c, "id");
  const name = text(await readBody(c.req), "name", 40);
  await mustOwn(c.env.DB, c.var.person.id, forestId);
  await c.env.DB.prepare("UPDATE forests SET name = ? WHERE id = ?").bind(name, forestId).run();
  return c.body(null, 204);
});

/** Deletes a forest for everyone in it, with its invitations. Nobody loses their tree or logs. */
forests.delete("/forests/:id", async (c) => {
  const forestId = idIn(c, "id");
  const db = c.env.DB;
  await mustOwn(db, c.var.person.id, forestId);
  await db.batch([
    db.prepare("DELETE FROM members WHERE forest_id = ?").bind(forestId),
    db.prepare("DELETE FROM invites WHERE forest_id = ?").bind(forestId),
    // An old column that still points at a forest.
    db.prepare("UPDATE people SET forest_id = NULL WHERE forest_id = ?").bind(forestId),
    db.prepare("DELETE FROM forests WHERE id = ?").bind(forestId),
  ]);
  return c.body(null, 204);
});

/** Someone who already uses FitGrove opened an invitation link. It becomes an invitation they can accept. */
forests.post("/forests/code", async (c) => {
  const codeHash = await hash(normalizeCode(text(await readBody(c.req), "code", 40)));
  // A code that replaces lost tokens is not for joining. Someone already in the forest doesn't use one up.
  const valid = `code_hash = ?1 AND used_at IS NULL AND expires_at > ?2 AND person_id IS NULL AND forest_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM members WHERE person_id = ?3 AND forest_id = invites.forest_id AND sharing != 'none')`;
  const values = [codeHash, seconds(), c.var.person.id];
  const [, used] = await c.env.DB.batch([
    c.env.DB.prepare(`INSERT INTO members (person_id, forest_id, sharing, invited_by, since)
      SELECT ?3, forest_id, 'none', invited_by, ?2 FROM invites WHERE ${valid} ON CONFLICT DO NOTHING`).bind(...values),
    c.env.DB.prepare(`UPDATE invites SET used_at = ?2 WHERE ${valid}`).bind(...values),
  ]);
  if (used!.meta.changes !== 1) fail(400, "That invitation is wrong, expired or already used, or you are already in that forest");
  return c.body(null, 204);
});

/** Invites someone from another of your forests. They choose whether to join. */
forests.post("/forests/:id/members", async (c) => {
  const forestId = idIn(c, "id");
  const them = number(await readBody(c.req), "personId", 1, Number.MAX_SAFE_INTEGER, { whole: true });
  const { id } = c.var.person;
  await isMember(c.env.DB, id, forestId);
  await checkRoom(c.env.DB, forestId);
  const shared = await c.env.DB.prepare(`SELECT 1 WHERE ${together("?1", "?2")}`).bind(id, them).first();
  if (!shared) fail(404, "You can invite people from your forests");
  await c.env.DB.prepare("INSERT INTO members (person_id, forest_id, sharing, invited_by, since) VALUES (?, ?, 'none', ?, ?) ON CONFLICT DO NOTHING")
    .bind(them, forestId, id, seconds()).run();
  return c.body(null, 204);
});

/** Leaves a forest, or turns down an invitation. */
forests.delete("/forests/:id/me", async (c) => {
  await takeOut(c.env.DB, c.var.person.id, idIn(c, "id"));
  return c.body(null, 204);
});

/** The person who started a forest takes someone out of it. The body repeats their name, because ids can be reused. */
forests.delete("/forests/:id/members/:personId", async (c) => {
  const [forestId, them] = [idIn(c, "id"), idIn(c, "personId")];
  const name = text(await readBody(c.req), "name", 40);
  await mustOwn(c.env.DB, c.var.person.id, forestId);
  if (them === c.var.person.id) fail(400, "To leave a forest, use Leave");
  await takeOut(c.env.DB, them, forestId, name);
  return c.body(null, 204);
});
