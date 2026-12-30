import { CONFIG, TREE_KINDS } from "@grow/engine";
import { createCanvas } from "@napi-rs/canvas";
import { beforeAll, expect, it } from "vitest";
import { AT, draw, PICTURE_HEALTH, sizeFor, stageName, useCanvas } from "../src/index.ts";

beforeAll(() => useCanvas(createCanvas));

it("has a drawn size for every stage", () => {
  expect(AT).toHaveLength(CONFIG.stages.length);
  CONFIG.stages.forEach((workouts, stage) => expect(sizeFor(workouts)).toBe(AT[stage]));
});

it("grows a little with every workout, then stops when full", () => {
  for (let n = 0; n < 80; n++) expect(sizeFor(n + 1)).toBeGreaterThan(sizeFor(n));
  expect(sizeFor(500)).toBe(1);
});

it("names the last stage after the tree", () => {
  expect(stageName("sequoia", 6)).toBe("General Sherman");
  expect(stageName("oak", 0)).toBe("Seed");
});

it.each(TREE_KINDS)("draws a different %s for every stage and condition", (tree) => {
  const pictures = AT.flatMap((growth) => Object.values(PICTURE_HEALTH).map((health) => {
    const canvas = createCanvas(120, 120);
    draw(canvas, { tree, season: "home", growth, health });
    return canvas.toBuffer("image/png").toString("base64");
  }));
  expect(new Set(pictures).size).toBe(28);
});
