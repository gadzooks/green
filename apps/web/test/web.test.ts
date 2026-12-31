import { afterEach, describe, expect, it, vi } from "vitest";
import type { TreeState } from "@grow/engine";
import { age } from "../src/age.ts";
import { client, codeFromHash, inviteLink, readCredential } from "../src/api.ts";
import { workoutStart } from "../src/LogButtons.tsx";
import { fromKg, toKg } from "../src/units.ts";
import { leafSummary, newsFrom, nextStep, weightSummary } from "../src/words.ts";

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

const tree = (over: Partial<TreeState> = {}): TreeState =>
  ({ v: 1, tree: "sequoia", season: "home", stage: 0, cond: "thriving", health: 75, growth: 1, next: 2, asOf: 0, ...over });

describe("encouragement", () => {
  it("says what comes next", () => {
    expect(nextStep(tree())).toBe("1 more workout to become a sprout");
    expect(nextStep(tree({ stage: 5, growth: 50, next: 80 }))).toBe("30 more workouts to become General Sherman");
    expect(nextStep(tree({ tree: "oak", stage: 5, growth: 50, next: 80 }))).toBe("30 more workouts to become an ancient oak");
    expect(nextStep(tree({ stage: 6, growth: 90, next: null }))).toMatch(/^Fully grown/);
  });
  it("celebrates only what got better", () => {
    expect(newsFrom(tree(), tree({ stage: 1, growth: 2, next: 6 }))).toBe("Your tree is now a sprout!");
    expect(newsFrom(tree({ stage: 5 }), tree({ stage: 6 }))).toBe("Your tree is now General Sherman!");
    expect(newsFrom(tree(), tree({ growth: 2, next: 6 }))).toBe("Your tree grew. 4 more workouts to become a sprout.");
    expect(newsFrom(tree(), tree({ health: 80 }))).toBe("Your leaves are filling in.");
    expect(newsFrom(tree(), tree({ health: 60 }))).toBeNull();
    expect(newsFrom(tree(), tree())).toBeNull();
  });
});

it.each([
  [{ startKg: 100, trendKg: 96, goalKg: 90 }, "4 of 10 kg", 0.4],
  [{ startKg: 100, trendKg: 100, goalKg: 90 }, "0 of 10 kg", 0],
  [{ startKg: 100, trendKg: 101.5, goalKg: 90 }, "1.5 kg above your start", 0],
  [{ startKg: 100, trendKg: 89, goalKg: 90 }, "Goal reached, 11 kg lost", 1],
  [{ startKg: 60, trendKg: 60, goalKg: 60 }, "At your goal", 1],
  [{ startKg: 60, trendKg: 62, goalKg: 60 }, "2 kg over goal", 0],
])("sums up weight progress %j", (weight, detail, share) => {
  const summary = weightSummary(weight, "kg");
  expect(summary.detail).toBe(detail);
  expect(summary.value / summary.max).toBeCloseTo(share);
});

it.each([[25, "Above starting weight"], [75, "At starting weight"], [80, "20% of the way to goal"], [100, "At goal weight"]])(
  "explains leaf health %i as %s", (health, words) => expect(leafSummary(health)).toBe(words));

it("carries an invite code in a link, where the server never sees it", () => {
  const link = new URL(inviteLink("https://grow.test", "ABCD-EFGH-JK23"));
  expect(codeFromHash(link.hash)).toBe("ABCD-EFGH-JK23");
  expect(link.pathname + link.search).toBe("/");
  expect(codeFromHash("")).toBeNull();
  expect(codeFromHash("#join=no")).toBeNull();
});
