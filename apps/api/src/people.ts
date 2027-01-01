import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { type App, canWrite, hash, isOwner, newCode, newTokens, normalizeCode, OWNER_ID, saveTokens, signedIn } from "./auth.ts";
import { checkRoom, isMember, tidyForests } from "./forests.ts";
import { fail, number, readBody, text } from "./validate.ts";

const INVITE_DAYS = 2;
/** For each person, so nobody can fill the server with codes. */
const MAX_OPEN_INVITES = 10;
/** Everyone shares one daily database limit. Past this many people, only the owner can invite someone new. */
export const MAX_PEOPLE = 50;
export const FULL = "FitGrove is full for now. You can still join with an invitation";
const seconds = () => Math.floor(Date.now() / 1000);

export const people = new Hono<App>();

/** Slows down anyone guessing codes or flooding sign-ups. Cloudflare counts for each location, and nothing is stored. Local servers have no address to count. */
export const limitSignIns = createMiddleware<App>(async (c, next) => {
  const address = c.req.header("cf-connecting-ip");
  if (address && !(await c.env.SIGN_INS.limit({ key: address })).success) fail(429, "Too many tries. Wait a minute, then try again");
  await next();
});

const TABLES = ["settings", "workouts", "calories", "weights", "dailies", "plantings", "cheers", "members", "tokens"];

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
  const row = await c.env.DB.prepare("SELECT name, apple_hash IS NOT NULL AS apple FROM people WHERE id = ?").bind(id).first<{ name: string; apple: number }>();
  return c.json({ name: row?.name ?? "", owner: id === OWNER_ID, apple: row?.apple === 1 });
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

/** Signs in the device that sends a code: as someone new, or as the person whose lost access it replaces. */
people.post("/join", limitSignIns, async (c) => {
  const code = normalizeCode(text(await readBody(c.req), "code", 40));
  const made = await newTokens();
  const { readHash, writeHash } = made;
  const codeHash = await hash(code);
  const now = seconds();
  const db = c.env.DB;
  // One transaction, so a code can't be used twice or spent without issuing tokens.
  const valid = "code_hash = ?1 AND used_at IS NULL AND expires_at > ?2";
  const replaced = `(SELECT person_id FROM invites WHERE ${valid})`;
  const results = await db.batch([
    // Whoever has the lost tokens loses access, on every device. The old columns are cleared too, or undoing this release would bring them back.
    db.prepare(`DELETE FROM tokens WHERE person_id = ${replaced}`).bind(codeHash, now),
    db.prepare(`UPDATE people SET read_hash = NULL, write_hash = NULL WHERE id = ${replaced}`).bind(codeHash, now),
    saveTokens(db, made, now, "SELECT person_id AS id FROM invites WHERE code_hash = ?4 AND used_at IS NULL AND expires_at > ?3 AND person_id IS NOT NULL", codeHash),
    // New people start in the forest they were invited to, with their leaves private.
    db.prepare(`INSERT INTO people (name, read_hash, write_hash, created_at)
      SELECT name, ?3, ?4, ?2 FROM invites WHERE ${valid} AND person_id IS NULL`).bind(codeHash, now, readHash, writeHash),
    db.prepare(`INSERT INTO members (person_id, forest_id, sharing, invited_by, since)
      SELECT people.id, invites.forest_id, 'growth', invited_by, ?2 FROM invites JOIN people ON write_hash = ?3
      WHERE ${valid} AND person_id IS NULL AND invites.forest_id IS NOT NULL`).bind(codeHash, now, writeHash),
    saveTokens(db, made, now, "SELECT id FROM people WHERE write_hash = ?2"),
    db.prepare(`UPDATE invites SET used_at = ?2 WHERE ${valid}`).bind(codeHash, now),
  ]);
  if (results.at(-1)!.meta.changes !== 1) fail(400, "That code is wrong, expired or already used");
  return c.json(made.tokens, 201);
});

/** Signs out this device and anything using its tokens, such as a watch. The owner's secrets can't be removed here, so nothing happens to those. */
people.delete("/session", signedIn, canWrite, async (c) => {
  const { device } = c.var.person;
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM tokens WHERE device = ?").bind(device),
    c.env.DB.prepare("UPDATE people SET read_hash = NULL, write_hash = NULL WHERE write_hash = ?").bind(device),
  ]);
  return c.body(null, 204);
});
