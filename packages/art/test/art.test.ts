import { expect, it } from "vitest";
import { CONDITIONS, renderTree, STAGES } from "../src/index.ts";

const all = STAGES.flatMap((s) => CONDITIONS.map((c) => renderTree(s, c)));

it("draws 24 different images", () => {
  expect(new Set(all).size).toBe(24);
});

it("differs by more than color", () => {
  const colorless = all.map((svg) => svg.replace(/#[0-9a-f]{6}/g, "#"));
  expect(new Set(colorless).size).toBe(24);
});
