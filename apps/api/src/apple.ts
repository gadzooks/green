import { Hono } from "hono";
import { verifyWithJwks } from "hono/utils/jwt/jwt";
import type { HonoJsonWebKey } from "hono/utils/jwt/jws";
import { type App, canWrite, hash, newTokens, saveTokens, signedIn } from "./auth.ts";
import { FULL, limitSignIns, MAX_PEOPLE } from "./people.ts";
import { type Body, fail, readBody, text } from "./validate.ts";

const APPLE = "https://appleid.apple.com";
/** The iPhone app's bundle ID. Apple names the app that asked, so a sign-in to another app is no use here. */
const APP_ID = "com.karwande.grow";
const seconds = () => Math.floor(Date.now() / 1000);

/** Signing in with Apple. Everything else about people is in `people.ts`. */
export const apple = new Hono<App>();

async function appleKeys(): Promise<HonoJsonWebKey[]> {
  try {
    const res = await fetch(`${APPLE}/auth/keys`, { cf: { cacheTtl: 3600, cacheEverything: true } });
    if (!res.ok) throw new Error(`Apple answered ${res.status}`);
    return (await res.json<{ keys: HonoJsonWebKey[] }>()).keys;
  } catch (error) {
    console.error(error);
    return fail(503, "Can't check with Apple right now. Try again in a moment");
  }
}

/**
 * Checks that Apple made this token for this app and this attempt, and returns a hash of Apple's id for the person.
 * The app gives Apple only the hash of the nonce, so someone who finds a token alone can't use it.
 */
async function appleHash(body: Body): Promise<string> {
  const token = text(body, "token", 4000);
  const nonce = text(body, "nonce", 100);
  const keys = await appleKeys();
  // The phone's clock plays no part, but Apple's can be a little ahead, so `iat` isn't checked.
  const claims = await verifyWithJwks(token, { keys, allowedAlgorithms: ["RS256"], verification: { iss: APPLE, aud: APP_ID, iat: false } }).catch(() => null);
  if (!claims || typeof claims.exp !== "number" || typeof claims.sub !== "string" || !claims.sub || claims.nonce !== await hash(nonce)) {
    return fail(400, "Apple's sign-in didn't work. Try again");
  }
  return hash(claims.sub);
}

const forestName = (name: string) => (name.length <= 31 ? `${name}'s forest` : "My forest");

/**
 * Signs in the person this Apple Account belongs to. For one it doesn't know, it answers `{"new": true}`, and
 * the app asks for a name and sends it with the same token. That starts a tree, in a forest of their own.
 */
apple.post("/apple", limitSignIns, async (c) => {
  const body = await readBody(c.req);
  const who = await appleHash(body);
  const db = c.env.DB;
  const made = await newTokens();
  const now = seconds();
  const known = "SELECT id FROM people WHERE apple_hash = ?4";
  const signIn = await saveTokens(db, made, now, known, who).run();
  if (signIn.meta.changes > 0) return c.json(made.tokens);

  if (body.name === undefined) {
    const { n } = (await db.prepare("SELECT count(*) AS n FROM people").first<{ n: number }>())!;
    return n < MAX_PEOPLE ? c.json({ new: true }) : fail(400, FULL);
  }
  const name = text(body, "name", 40);
  const { readHash, writeHash } = made;
  // One transaction. If someone else takes the last place, or a second tap got here first, every later step finds nobody.
  const [person] = await db.batch([
    db.prepare(`INSERT INTO people (name, read_hash, write_hash, apple_hash, created_at)
      SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT count(*) FROM people) < ?6 ON CONFLICT DO NOTHING`).bind(name, readHash, writeHash, who, now, MAX_PEOPLE),
    db.prepare("INSERT INTO forests (created_at, name, owner_id) SELECT ?1, ?2, id FROM people WHERE write_hash = ?3").bind(now, forestName(name), writeHash),
    db.prepare(`INSERT INTO members (person_id, forest_id, sharing, since)
      SELECT people.id, forests.id, 'growth', ?1 FROM people JOIN forests ON owner_id = people.id WHERE write_hash = ?2`).bind(now, writeHash),
    // Also signs in the second of two taps, as the person the first one made.
    saveTokens(db, made, now, known, who),
  ]);
  if (person!.meta.changes === 0 && !(await db.prepare(known.replace("?4", "?1")).bind(who).first())) fail(400, FULL);
  return c.json(made.tokens, 201);
});

/** Lets someone who joined by invitation get back in with Apple. */
apple.put("/me/apple", signedIn, canWrite, limitSignIns, async (c) => {
  const who = await appleHash(await readBody(c.req));
  const { meta } = await c.env.DB.prepare("UPDATE people SET apple_hash = ?1 WHERE id = ?2 AND NOT EXISTS (SELECT 1 FROM people WHERE apple_hash = ?1 AND id != ?2)")
    .bind(who, c.var.person.id).run();
  if (meta.changes === 0) fail(400, "That Apple Account already has a tree of its own");
  return c.body(null, 204);
});
