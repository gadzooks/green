import { afterEach, describe, expect, it, vi } from "vitest";
import { age } from "../src/age.ts";
import { fetchTree, isTokenShaped } from "../src/api.ts";

afterEach(() => vi.unstubAllGlobals());

describe("fetchTree", () => {
  const stub = (impl: () => Promise<Response>) => {
    const fetch = vi.fn(impl);
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };

  it("sends the token in a header, not the URL", async () => {
    const tree = { v: 1 };
    const fetch = stub(async () => Response.json(tree));
    expect(await fetchTree("secret")).toEqual({ kind: "ok", tree });
    expect(fetch).toHaveBeenCalledWith("/v1/tree", { headers: { authorization: "Bearer secret" } });
  });

  it.each([
    ["a rejected token", async () => new Response("{}", { status: 401 }), "unauthorized"],
    ["a server error", async () => new Response("{}", { status: 500 }), "failed"],
    ["a reply that isn't JSON", async () => new Response("<html>"), "failed"],
    ["being offline", async () => { throw new TypeError("offline"); }, "failed"],
  ])("handles %s", async (_, impl, kind) => {
    stub(impl);
    expect((await fetchTree("t")).kind).toBe(kind);
  });
});

it.each([["aB3_-x", true], ["two words", false], ["“quoted”", false], ["", false]])(
  "token shape of %j is %s", (value, ok) => {
    expect(isTokenShaped(value)).toBe(ok);
  });

it.each([
  [30_000, "just now"],
  [5 * 60_000, "5 minutes ago"],
  [3 * 3_600_000, "3 hours ago"],
  [50 * 3_600_000, "2 days ago"],
])("describes an age of %i ms", (ms, text) => {
  expect(age(0, ms)).toBe(text);
});
