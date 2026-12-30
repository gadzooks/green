import type { Context } from "hono";
import { bearerAuth } from "hono/bearer-auth";
import { createMiddleware } from "hono/factory";
import { fail } from "./validate.ts";

export const OWNER_ID = 1;

interface Person {
  id: number;
  canWrite: boolean;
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

export const newToken = () => random(32).toBase64({ alphabet: "base64url", omitPadding: true });

/** 32 letters and digits with no lookalikes, so each byte maps evenly to one. */
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** 12 characters, or 60 bits: too many to guess in the week a code lasts. */
export function newCode(): string {
  const letters = Array.from(random(12), (byte) => CODE_LETTERS[byte % 32]).join("");
  return letters.replace(/(.{4})(?=.)/g, "$1-");
}

export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

async function findPerson(env: Env, token: string): Promise<Person | null> {
  // Comparing hashes keeps the timing independent of the secrets.
  const [given, ownerRead, ownerWrite] = await Promise.all([hash(token), hash(env.READ_TOKEN), hash(env.WRITE_TOKEN)]);
  if (given === ownerWrite) return { id: OWNER_ID, canWrite: true };
  if (given === ownerRead) return { id: OWNER_ID, canWrite: false };
  const row = await env.DB.prepare("SELECT id, write_hash = ?1 AS can_write FROM people WHERE write_hash = ?1 OR read_hash = ?1")
    .bind(given).first<{ id: number; can_write: number }>();
  return row && { id: row.id, canWrite: row.can_write === 1 };
}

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
