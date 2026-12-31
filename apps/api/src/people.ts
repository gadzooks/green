import { Hono } from "hono";
import { type App, canWrite, hash, isOwner, newCode, newToken, normalizeCode, OWNER_ID, signedIn } from "./auth.ts";
import { fail, number, readBody, text } from "./validate.ts";

const INVITE_DAYS = 2;
const seconds = () => Math.floor(Date.now() / 1000);

export const people = new Hono<App>();

people.get("/me", signedIn, async (c) => {
  const { id } = c.var.person;
  const row = await c.env.DB.prepare("SELECT name FROM people WHERE id = ?").bind(id).first<{ name: string }>();
  return c.json({ name: row?.name ?? "", owner: id === OWNER_ID });
});

people.get("/people", signedIn, canWrite, isOwner, async (c) => {
  const { results } = await c.env.DB.prepare("SELECT id, name FROM people WHERE id != ? ORDER BY name").bind(OWNER_ID).all();
  return c.json({ people: results });
});

/** Send a name to invite someone, or a personId to replace that person's lost tokens. */
people.post("/invites", signedIn, canWrite, isOwner, async (c) => {
  const body = await readBody(c.req);
  let name: string;
  let personId: number | null = null;
  if (body.personId === undefined) {
    name = text(body, "name", 40);
  } else {
    personId = number(body, "personId", OWNER_ID + 1, Number.MAX_SAFE_INTEGER, { whole: true });
    const person = await c.env.DB.prepare("SELECT name FROM people WHERE id = ?").bind(personId).first<{ name: string }>();
    name = person?.name ?? fail(404, "No such person");
  }
  const code = newCode();
  const expiresAt = seconds() + INVITE_DAYS * 86_400;
  await c.env.DB.prepare("INSERT INTO invites (code_hash, name, person_id, expires_at) VALUES (?, ?, ?, ?)")
    .bind(await hash(normalizeCode(code)), name, personId, expiresAt).run();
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
    // New people start in the family forest, with their leaves private.
    c.env.DB.prepare(`INSERT INTO people (name, read_hash, write_hash, created_at, sharing)
      SELECT name, ?3, ?4, ?2, 'growth' FROM invites WHERE ${valid} AND person_id IS NULL`).bind(codeHash, now, readHash, writeHash),
    c.env.DB.prepare(`UPDATE invites SET used_at = ?2 WHERE ${valid}`).bind(codeHash, now),
  ]);
  if (results[2]!.meta.changes !== 1) fail(400, "That code is wrong, expired or already used");
  return c.json({ readToken, writeToken }, 201);
});
