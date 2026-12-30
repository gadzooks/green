import { afterEach, describe, expect, it, vi } from "vitest";
import { age } from "../src/age.ts";
import { client, readCredential } from "../src/api.ts";
import { workoutStart } from "../src/LogButtons.tsx";
import { fromKg, toKg } from "../src/units.ts";

afterEach(() => vi.unstubAllGlobals());

describe("the API client", () => {
  const stub = (impl: () => Promise<Response>) => {
    const fetch = vi.fn(impl);
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };

  it("sends the token in a header, not the URL", async () => {
    const fetch = stub(async () => Response.json({ v: 1 }));
    expect(await client("secret").tree()).toEqual({ kind: "ok", data: { v: 1 } });
    expect(fetch).toHaveBeenCalledWith("/v1/tree", { method: "GET", headers: { authorization: "Bearer secret" } });
  });

  it.each([
    ["a rejected token", async () => new Response("{}", { status: 401 }), { kind: "unauthorized" }],
    ["a read token", async () => new Response("{}", { status: 403 }), { kind: "forbidden" }],
    ["an explained error", async () => Response.json({ error: "kcal is wrong" }, { status: 400 }), { kind: "failed", message: "kcal is wrong" }],
    ["a reply that isn't JSON", async () => new Response("<html>"), { kind: "failed" }],
    ["an empty success", async () => new Response(null, { status: 204 }), { kind: "ok" }],
    ["being offline", async () => { throw new TypeError("offline"); }, { kind: "failed" }],
  ])("handles %s", async (_, impl, expected) => {
    stub(impl);
    expect(await client("t").tree()).toMatchObject(expected);
  });
});

it.each([
  ["ABCD-EFGH-JK23", { code: "ABCDEFGHJK23" }],
  [" abcd efgh jk23 ", { code: "abcdefghjk23" }],
  ["aB3_-x0123456789", { token: "aB3_-x0123456789" }],
  ["two words", null], ["“quoted”", null], ["", null],
])("reads %j as a code or token", (typed, expected) => {
  expect(readCredential(typed)).toEqual(expected);
});

it("converts weights without drift", () => {
  expect(fromKg(toKg(180.5, "lb"), "lb")).toBe(180.5);
  expect(fromKg(toKg(80, "kg"), "kg")).toBe(80);
  expect(fromKg(100, "lb")).toBe(220.5);
});

it("starts today's workout now and a past one around noon", () => {
  const now = new Date("2026-06-05T09:08:07.006");
  expect(workoutStart("2026-06-05", "2026-06-05", now)).toBe(now.toISOString());
  expect(new Date(workoutStart("2026-06-03", "2026-06-05", now))).toEqual(new Date("2026-06-03T12:00:07.006"));
});

it.each([
  [30_000, "just now"],
  [5 * 60_000, "5 minutes ago"],
  [3 * 3_600_000, "3 hours ago"],
  [50 * 3_600_000, "2 days ago"],
])("describes an age of %i ms", (ms, text) => {
  expect(age(0, ms)).toBe(text);
});
