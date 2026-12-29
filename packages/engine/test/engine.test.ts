import { describe, expect, it } from "vitest";
import { conditionFor, stageFor, toTreeState } from "../src/index.ts";

describe("stageFor", () => {
  it.each([
    [0, 0], [19, 0], [20, 1], [59, 1], [60, 2], [139, 2],
    [140, 3], [279, 3], [280, 4], [499, 4], [500, 5], [9999, 5],
  ])("growth %i is stage %i", (growth, stage) => {
    expect(stageFor(growth)).toBe(stage);
  });
});

describe("conditionFor", () => {
  it.each([
    [100, "thriving"], [75, "thriving"], [74, "okay"], [50, "okay"],
    [49, "drooping"], [25, "drooping"], [24, "wilted"], [10, "wilted"],
  ])("health %i is %s", (health, cond) => {
    expect(conditionFor(health)).toBe(cond);
  });
});

describe("toTreeState", () => {
  it("matches the example in CLAUDE.md", () => {
    expect(toTreeState(45, 90, 1798351200)).toEqual({
      v: 1, stage: 1, cond: "thriving", health: 90, growth: 45, next: 60, asOf: 1798351200,
    });
  });
  it("has no next threshold at the last stage", () => {
    expect(toTreeState(500, 80, 0).next).toBeNull();
  });
});
