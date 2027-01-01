import type { Context } from "hono";
import { bearerAuth } from "hono/bearer-auth";
import { createMiddleware } from "hono/factory";
import { fail } from "./validate.ts";

export const OWNER_ID = 1;

interface Person {
  id: number;
  canWrite: boolean;
  /** Which of their devices this is. Null for the owner's tokens that are Worker secrets. */
  device: string | null;
}

export interface App {
  Bindings: Env;
  Variables: { person: Person };
}

/** Tokens and codes are long and random, so a plain fast hash is enough. */
export async function hash(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return new Uint8Array(digest).toHex();
}

const random = (bytes: number) => crypto.getRandomValues(new Uint8Array(bytes));

const newToken = () => random(32).toBase64({ alphabet: "base64url", omitPadding: true });

/** 32 letters and digits with no lookalikes, so each byte maps evenly to one. */
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** 12 characters, or 60 bits: too many to guess while a code lasts. */
export function newCode(): string {
  const letters = Array.from(random(12), (byte) => CODE_LETTERS[byte % 32]).join("");
  return letters.replace(/(.{4})(?=.)/g, "$1-");
}

export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

async function findPerson(env: Env, token: string): Promise<Person | null> {
  // Comparing hashes keeps the timing independent of the secrets.
  const [given, ownerRead, ownerWrite] = await Promise.all([hash(token), hash(env.READ_TOKEN), hash(env.WRITE_TOKEN)]);
  if (given === ownerWrite) return { id: OWNER_ID, canWrite: true, device: null };
  if (given === ownerRead) return { id: OWNER_ID, canWrite: false, device: null };
  const row = await env.DB.prepare("SELECT person_id, can_write, device FROM tokens WHERE hash = ?")
    .bind(given).first<{ person_id: number; can_write: number; device: string }>();
  return row && { id: row.person_id, canWrite: row.can_write === 1, device: row.device };
}

export interface Tokens {
  readToken: string;
  writeToken: string;
}

/** Tokens for one device, with the hashes to store. */
export async function newTokens(): Promise<{ tokens: Tokens; readHash: string; writeHash: string }> {
  const tokens = { readToken: newToken(), writeToken: newToken() };
  const [readHash, writeHash] = await Promise.all([hash(tokens.readToken), hash(tokens.writeToken)]);
  return { tokens, readHash, writeHash };
}

/** Saves a device's two tokens. `person` is SQL that finds at most one id, using parameters from ?4 on. */
export const saveTokens = (db: D1Database, { readHash, writeHash }: { readHash: string; writeHash: string }, now: number, person: string, ...values: (string | number)[]) =>
  db.prepare(`INSERT INTO tokens (hash, person_id, can_write, device, created_at)
    SELECT hash, person.id, can_write, ?2, ?3 FROM (${person}) person, (SELECT ?1 AS hash, 0 AS can_write UNION ALL SELECT ?2, 1)`)
    .bind(readHash, writeHash, now, ...values);

/** Accepts any valid token and records who it belongs to. */
export const signedIn = bearerAuth<App>({
  verifyToken: async (token: string, c: Context<App>) => {
    const person = await findPerson(c.env, token);
    if (person) c.set("person", person);
    return person !== null;
  },
  noAuthenticationHeader: { message: { error: "Missing bearer token" } },
  invalidAuthenticationHeader: { message: { error: "Malformed Authorization header" } },
  invalidToken: { message: { error: "Invalid token" } },
});

export const canWrite = createMiddleware<App>(async (c, next) => {
  if (!c.var.person.canWrite) fail(403, "This needs the write token");
  await next();
});

export const isOwner = createMiddleware<App>(async (c, next) => {
  if (c.var.person.id !== OWNER_ID) fail(403, "Only the owner can do this");
  await next();
});
