import { applyD1Migrations, reset } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { sign } from "hono/utils/jwt/jwt";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const OWNER = "test-write";
const NONCE = "a-random-nonce";
const RSA = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };

type Key = JsonWebKey & { kid: string; alg: "RS256" };
let apples: { publicKey: Key; privateKey: Key };
let impostors: typeof apples;
const makeKeys = async (kid: string) => {
  const pair = (await crypto.subtle.generateKey(RSA, true, ["sign", "verify"])) as CryptoKeyPair;
  const jwk = async (key: CryptoKey) => ({ ...((await crypto.subtle.exportKey("jwk", key)) as JsonWebKey), kid, alg: "RS256" as const });
  return { publicKey: await jwk(pair.publicKey), privateKey: await jwk(pair.privateKey) };
};
const hash = async (value: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))).toHex();
const now = () => Math.floor(Date.now() / 1000);

/** A token like the ones Apple makes, unless told otherwise. */
const token = async (sub: string, changes: Record<string, unknown> = {}, key = apples.privateKey) =>
  sign({ iss: "https://appleid.apple.com", aud: "com.karwande.grow", sub, iat: now(), exp: now() + 600, nonce: await hash(NONCE), ...changes }, key as never, "RS256");

async function call(method: string, path: string, body?: unknown, auth?: string, headers: Record<string, string> = {}) {
  const res = await exports.default.fetch(`http://grow.test/v1${path}`, {
    method, headers: { ...headers, ...(auth ? { authorization: `Bearer ${auth}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const reply = await res.text();
  return { status: res.status, body: reply ? JSON.parse(reply) : null };
}
const apple = async (sub: string, name?: string) => call("POST", "/apple", { token: await token(sub), nonce: NONCE, name });
const count = async (table: string) => (await env.DB.prepare(`SELECT count(*) AS n FROM ${table}`).first<{ n: number }>())!.n;
async function invited(name: string) {
  await env.DB.exec("UPDATE members SET sharing = 'growth' WHERE person_id = 1");
  const { code } = (await call("POST", "/invites", { name, forestId: 1 }, OWNER)).body;
  return (await call("POST", "/join", { code })).body as { writeToken: string; readToken: string };
}

beforeAll(async () => {
  apples = await makeKeys("apple-1");
  impostors = await makeKeys("apple-1");
});
beforeEach(async () => {
  await reset();
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  vi.stubGlobal("fetch", async (url: string) => {
    expect(url).toBe("https://appleid.apple.com/auth/keys");
    return Response.json({ keys: [apples.publicKey] });
  });
});
afterEach(() => void vi.unstubAllGlobals());

describe("signing in with Apple", () => {
  it("asks someone new for a name, then starts their tree in a forest of their own", async () => {
    expect(await apple("sam")).toEqual({ status: 200, body: { new: true } });
    expect(await count("people")).toBe(1);
    const { status, body } = await apple("sam", " Sam ");
    expect(status).toBe(201);
    expect((await call("GET", "/me", undefined, body.writeToken)).body).toEqual({ name: "Sam", owner: false, apple: true });
    const forest = (await call("GET", "/forest", undefined, body.writeToken)).body;
    expect(forest).toMatchObject({ title: "Sam's forest", mine: true, sharing: "growth", trees: [{ name: "Sam", you: true }], invitations: [], known: [] });
    expect((await call("GET", "/tree", undefined, body.readToken)).status).toBe(200);
    expect((await call("GET", "/settings", undefined, body.readToken)).status).toBe(403);
  });

  it("keeps people who start alone apart, and lets them invite others", async () => {
    const sam = (await apple("sam", "Sam")).body;
    const kim = (await apple("kim", "Kim")).body;
    const forest = (await call("GET", "/forest", undefined, sam.writeToken)).body;
    expect(JSON.stringify(forest)).not.toContain("Kim");
    const { code } = (await call("POST", "/invites", { name: "Lee", forestId: forest.id }, sam.writeToken)).body;
    expect((await call("POST", "/join", { code })).status).toBe(201);
    const names = async (auth: string) => (await call("GET", "/forest", undefined, auth)).body.trees.map((t: { name: string }) => t.name);
    expect(await names(sam.writeToken)).toEqual(["Sam", "Lee"]);
    expect(await names(kim.writeToken)).toEqual(["Kim"]);
  });

  it("brings someone back on another device, and leaves the first connected", async () => {
    const phone = (await apple("sam", "Sam")).body;
    const { status, body: tablet } = await apple("sam");
    expect(status).toBe(200);
    expect((await call("DELETE", "/session", undefined, phone.writeToken)).status).toBe(204);
    expect((await call("GET", "/me", undefined, phone.writeToken)).status).toBe(401);
    expect((await call("GET", "/me", undefined, tablet.writeToken)).body.name).toBe("Sam");
    expect(await count("people")).toBe(2);
  });

  it("makes one person when tapped twice at once", async () => {
    const tries = await Promise.all([apple("sam", "Sam"), apple("sam", "Sam"), apple("sam", "Sam")]);
    for (const { body } of tries) expect((await call("GET", "/me", undefined, body.writeToken)).body.name).toBe("Sam");
    expect(await count("people")).toBe(2);
    expect(await count("forests")).toBe(2);
  });

  it("gives a forest a short name when theirs is long", async () => {
    const { body } = await apple("sam", "S".repeat(40));
    expect((await call("GET", "/forest", undefined, body.writeToken)).body.title).toBe("My forest");
    expect((await apple("kim", "K".repeat(41))).status).toBe(400);
  });

  it("stops new people when full, but not those already here", async () => {
    await apple("sam", "Sam");
    await env.DB.exec("INSERT INTO people (name, created_at) WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 48) SELECT 'x', 1 FROM n");
    for (const name of [undefined, "Kim"]) {
      const { status, body } = await apple("kim", name);
      expect(status).toBe(400);
      expect(body.error).toMatch(/full/);
    }
    expect(await count("people")).toBe(50);
    expect((await apple("sam")).status).toBe(200);
  });

  it("refuses anything Apple didn't make for this app and this attempt", async () => {
    const bad: [string, string, string?][] = [
      ["another key", await token("sam", {}, impostors.privateKey)],
      ["another app", await token("sam", { aud: "com.example.other" })],
      ["another issuer", await token("sam", { iss: "https://example.com" })],
      ["an old token", await token("sam", { exp: now() - 1 })],
      ["a token that never ends", await token("sam", { exp: undefined })],
      ["a token without a nonce", await token("sam", { nonce: undefined })],
      ["a nonce that wasn't hashed", await token("sam", { nonce: NONCE })],
      ["another attempt", await token("sam"), "other"],
      ["nobody", await token("")],
      ["a shared secret", await sign({ iss: "https://appleid.apple.com", aud: "com.karwande.grow", sub: "sam", exp: now() + 600, nonce: await hash(NONCE) }, "secret", "HS256")],
      ["nonsense", "a.b.c"],
    ];
    for (const [what, made, nonce = NONCE] of bad) {
      expect((await call("POST", "/apple", { token: made, nonce, name: "Sam" })).status, what).toBe(400);
    }
    expect((await call("POST", "/apple", { nonce: NONCE })).status).toBe(400);
    expect(await count("people")).toBe(1);
  });

  it("says so when Apple can't be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const answer of [async () => new Response("no", { status: 500 }), async () => Promise.reject(new Error("offline"))]) {
      vi.stubGlobal("fetch", answer);
      const { status, body } = await apple("sam", "Sam");
      expect(status).toBe(503);
      expect(body.error).toMatch(/Apple/);
    }
  });

  it("stores only a hash of Apple's id, and nothing once someone is deleted", async () => {
    const { body } = await apple("sam-apple-id", "Sam");
    const people = async () => JSON.stringify((await env.DB.prepare("SELECT * FROM people").all()).results);
    expect(await people()).not.toContain("sam-apple-id");
    expect(await people()).toContain(await hash("sam-apple-id"));
    expect((await call("DELETE", "/me", undefined, body.writeToken)).status).toBe(204);
    expect(await people()).not.toContain(await hash("sam-apple-id"));
    expect(await count("tokens")).toBe(0);
    expect(await apple("sam-apple-id")).toEqual({ status: 200, body: { new: true } });
  });
});

describe("adding Apple to a tree", () => {
  const link = async (sub: string, auth?: string) => call("PUT", "/me/apple", { token: await token(sub), nonce: NONCE }, auth);

  it("lets an invited person, and the owner, get back in by themselves", async () => {
    const sam = await invited("Sam");
    expect((await call("GET", "/me", undefined, sam.writeToken)).body.apple).toBe(false);
    expect((await link("sam", sam.writeToken)).status).toBe(204);
    expect((await link("sam", sam.writeToken)).status).toBe(204);
    expect((await call("GET", "/me", undefined, (await apple("sam")).body.writeToken)).body).toEqual({ name: "Sam", owner: false, apple: true });
    expect((await link("owner", OWNER)).status).toBe(204);
    const owner = (await apple("owner")).body;
    expect((await call("GET", "/people", undefined, owner.writeToken)).body.people).toHaveLength(1);
    expect((await call("GET", "/people", undefined, owner.readToken)).status).toBe(403);
  });

  it("never moves an Apple Account from one tree to another", async () => {
    const sam = await invited("Sam");
    await apple("kim", "Kim");
    expect((await link("kim", sam.writeToken)).status).toBe(400);
    expect((await call("GET", "/me", undefined, (await apple("kim")).body.writeToken)).body.name).toBe("Kim");
  });

  it("needs the write token and a real Apple token", async () => {
    const sam = await invited("Sam");
    expect((await link("sam")).status).toBe(401);
    expect((await link("sam", sam.readToken)).status).toBe(403);
    expect((await call("PUT", "/me/apple", { token: "a.b.c", nonce: NONCE }, sam.writeToken)).status).toBe(400);
  });
});

describe("trying too often", () => {
  it("slows down one address, and nobody else", async () => {
    const attempt = (address: string) => call("POST", "/join", { code: "AAAA-AAAA-AAAA" }, undefined, { "cf-connecting-ip": address });
    for (let i = 0; i < 20; i++) expect((await attempt("192.0.2.1")).status).toBe(400);
    expect((await attempt("192.0.2.1")).status).toBe(429);
    expect((await attempt("192.0.2.2")).status).toBe(400);
  });
});
