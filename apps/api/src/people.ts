import { Hono } from "hono";
import { type App, canWrite, hash, isOwner, newCode, newToken, normalizeCode, OWNER_ID, signedIn } from "./auth.ts";
import { checkRoom, isMember, tidyForests } from "./forests.ts";
import { fail, number, readBody, text } from "./validate.ts";

const INVITE_DAYS = 2;
/** For each person, so nobody can fill the server with codes. */
const MAX_OPEN_INVITES = 10;
/** Everyone shares one daily database limit. Past this many people, only the owner can invite someone new. */
const MAX_PEOPLE = 50;
const seconds = () => Math.floor(Date.now() / 1000);

export const people = new Hono<App>();

const TABLES = ["settings", "workouts", "calories", "weights", "dailies", "plantings", "cheers", "members"];

/** Deletes everything about a person. A name, if given, must match, because a deleted person's id can be used again. */
async function erase(db: D1Database, id: number, name: string | null = null): Promise<boolean> {
  const person = "(SELECT id FROM people WHERE id = ?1 AND (?2 IS NULL OR name = ?2))";
  // One transaction, so nobody is left half deleted.
  const results = await db.batch([
    ...TABLES.map((table) => db.prepare(`DELETE FROM ${table} WHERE person_id IN ${person}`).bind(id, name)),
    db.prepare(`DELETE FROM cheers WHERE from_id IN ${person}`).bind(id, name),
    // Spent invites aren't linked to the person who used them, but still hold their name.
    db.prepare(`DELETE FROM invites WHERE person_id IN ${person} OR invited_by IN ${person} OR used_at IS NOT NULL OR expires_at <= ?3`).bind(id, name, seconds()),
    db.prepare(`UPDATE members SET invited_by = NULL WHERE invited_by IN ${person}`).bind(id, name),
    ...tidyForests(db, person, id, name),
    db.prepare(`DELETE FROM people WHERE id IN ${person}`).bind(id, name),
  ]);
  return results.at(-1)!.meta.changes === 1;
}

people.get("/me", signedIn, async (c) => {
  const { id } = c.var.person;
  const row = await c.env.DB.prepare("SELECT name FROM people WHERE id = ?").bind(id).first<{ name: string }>();
  return c.json({ name: row?.name ?? "", owner: id === OWNER_ID });
});

people.get("/people", signedIn, canWrite, isOwner, async (c) => {
  const { results } = await c.env.DB.prepare("SELECT id, name FROM people WHERE id != ? ORDER BY name").bind(OWNER_ID).all();
  return c.json({ people: results });
});

/** Deletes the account this token belongs to. The owner's tokens are Worker secrets, so theirs can't be deleted here. */
people.delete("/me", signedIn, canWrite, async (c) => {
  const { id } = c.var.person;
  if (id === OWNER_ID) fail(403, "The owner can't be deleted");
  await erase(c.env.DB, id);
  return c.body(null, 204);
});

people.delete("/people/:id", signedIn, canWrite, isOwner, async (c) => {
  const id = number(c.req.param(), "id", OWNER_ID + 1, Number.MAX_SAFE_INTEGER, { whole: true });
  const name = text(await readBody(c.req), "name", 40);
  if (!(await erase(c.env.DB, id, name))) fail(404, "That person has changed or is already gone. Reopen this page");
  return c.body(null, 204);
});

/** Anyone can send a name to invite someone new to a forest they are in. The owner can send a personId to replace that person's lost tokens. */
people.post("/invites", signedIn, canWrite, async (c) => {
  const body = await readBody(c.req);
  const { id } = c.var.person;
  let forestId: number | null = null;
  let name: string;
  let personId: number | null = null;
  if (body.personId === undefined) {
    name = text(body, "name", 40);
    forestId = number(body, "forestId", 1, Number.MAX_SAFE_INTEGER, { whole: true });
    await isMember(c.env.DB, id, forestId);
    await checkRoom(c.env.DB, forestId);
    const counts = await c.env.DB.prepare(`SELECT (SELECT count(*) FROM invites WHERE invited_by = ? AND used_at IS NULL AND expires_at > ?) AS open,
      (SELECT count(*) FROM people) AS people`).bind(id, seconds()).first<{ open: number; people: number }>();
    if (counts!.open >= MAX_OPEN_INVITES) fail(400, "You have many invitations waiting. Each one ends after 2 days");
    if (id !== OWNER_ID && counts!.people >= MAX_PEOPLE) fail(400, "FitGrove is full for now. You can still invite people who already use it");
  } else {
    if (id !== OWNER_ID) fail(403, "Only the owner can do this");
    personId = number(body, "personId", OWNER_ID + 1, Number.MAX_SAFE_INTEGER, { whole: true });
    const person = await c.env.DB.prepare("SELECT name FROM people WHERE id = ?").bind(personId).first<{ name: string }>();
    name = person?.name ?? fail(404, "No such person");
  }
  const code = newCode();
  const expiresAt = seconds() + INVITE_DAYS * 86_400;
  await c.env.DB.prepare("INSERT INTO invites (code_hash, name, person_id, expires_at, invited_by, forest_id) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(await hash(normalizeCode(code)), name, personId, expiresAt, id, forestId).run();
  return c.json({ code, name, expiresAt }, 201);
});

people.post("/join", async (c) => {
  const code = normalizeCode(text(await readBody(c.req), "code", 40));
  const readToken = newToken();
  const writeToken = newToken();
  const [codeHash, readHash, writeHash] = await Promise.all([hash(code), hash(readToken), hash(writeToken)]);
  const now = seconds();
  // One transaction, so a code can't be used twice or spent without issuing tokens.
  const valid = "code_hash = ?1 AND used_at IS NULL AND expires_at > ?2";
  const results = await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE people SET read_hash = ?3, write_hash = ?4 WHERE id = (SELECT person_id FROM invites WHERE ${valid})`)
      .bind(codeHash, now, readHash, writeHash),
    // New people start in the forest they were invited to, with their leaves private.
    c.env.DB.prepare(`INSERT INTO people (name, read_hash, write_hash, created_at)
      SELECT name, ?3, ?4, ?2 FROM invites WHERE ${valid} AND person_id IS NULL`).bind(codeHash, now, readHash, writeHash),
    c.env.DB.prepare(`INSERT INTO members (person_id, forest_id, sharing, invited_by, since)
      SELECT people.id, invites.forest_id, 'growth', invited_by, ?2 FROM invites JOIN people ON write_hash = ?3
      WHERE ${valid} AND person_id IS NULL AND invites.forest_id IS NOT NULL`).bind(codeHash, now, writeHash),
    c.env.DB.prepare(`UPDATE invites SET used_at = ?2 WHERE ${valid}`).bind(codeHash, now),
  ]);
  if (results[3]!.meta.changes !== 1) fail(400, "That code is wrong, expired or already used");
  return c.json({ readToken, writeToken }, 201);
});
