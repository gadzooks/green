import { expect, it } from "vitest";
import { canPlant, CONFIG, conditionFor, isTimezone, stageFor } from "../src/index.ts";

it.each([[0, 0], [1, 0], [2, 1], [5, 1], [6, 2], [13, 2], [14, 3], [27, 3], [28, 4], [49, 4], [50, 5], [79, 5], [80, 6], [999, 6]])(
  "%i workouts is stage %i", (growth, stage) => expect(stageFor(growth)).toBe(stage));

it.each([[100, "flourishing"], [90, "flourishing"], [89, "thriving"], [70, "thriving"], [69, "thirsty"], [45, "thirsty"], [44, "wilting"], [25, "wilting"]])(
  "leaf health %i is %s", (health, cond) => expect(conditionFor(health)).toBe(cond));

it("starts as a thriving tree", () => expect(conditionFor(CONFIG.weight.startHealth)).toBe("thriving"));

it("knows a real timezone from a made-up one", () => {
  expect(["America/Los_Angeles", "UTC"].map(isTimezone)).toEqual([true, true]);
  expect(["Mars/Olympus", ""].map(isTimezone)).toEqual([false, false]);
});

it("lets only a fully grown tree be planted", () => {
  const full = CONFIG.stages.at(-1)!;
  expect([0, full - 1, full, full + 40].map(canPlant)).toEqual([false, false, true, true]);
});
