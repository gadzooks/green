import { applyD1Migrations, reset } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

const get = (path: string, authorization?: string) =>
  exports.default.fetch(`http://grow.test${path}`, { headers: authorization ? { authorization } : {} });

beforeEach(async () => {
  await reset();
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
});

describe("GET /v1/tree", () => {
  it.each([
    ["no token", undefined, 401],
    ["a wrong token", "Bearer nope", 401],
    ["an empty token", "Bearer ", 400],
    ["the wrong scheme", "Basic test-read", 400],
  ])("rejects %s", async (_, authorization, status) => {
    const res = await get("/v1/tree", authorization);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });

  it.each(["test-read", "test-write"])("accepts %s", async (token) => {
    const res = await get("/v1/tree", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({
      v: 1, stage: 1, cond: "thriving", health: 90, growth: 45, next: 60, asOf: expect.any(Number),
    });
  });

  it("follows a changed row", async () => {
    await env.DB.exec("UPDATE tree_state SET growth = 500, health = 20, as_of = 1798351200");
    const res = await get("/v1/tree", "Bearer test-read");
    expect(await res.json()).toEqual({
      v: 1, stage: 5, cond: "wilted", health: 20, growth: 500, next: null, asOf: 1798351200,
    });
  });

  it("returns 404 when no state is stored", async () => {
    await env.DB.exec("DELETE FROM tree_state");
    expect((await get("/v1/tree", "Bearer test-read")).status).toBe(404);
  });

  it("hides internal errors", async () => {
    await env.DB.exec("DROP TABLE tree_state");
    const res = await get("/v1/tree", "Bearer test-read");
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Internal error" });
  });
});

it("returns JSON 404 for unknown API routes", async () => {
  const res = await get("/v1/nope", "Bearer test-read");
  expect(res.status).toBe(404);
  expect(await res.json()).toEqual({ error: "Not found" });
});
