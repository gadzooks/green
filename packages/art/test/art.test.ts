import { CONFIG, SEASONS, TREE_KINDS } from "@grow/engine";
import { createCanvas } from "@napi-rs/canvas";
import { beforeAll, expect, it } from "vitest";
import { AT, DAY_PARTS, draw, drawForest, forestMiddle, forestSpots, lightAt, PICTURE_HEALTH, sizeFor, stageName, useCanvas } from "../src/index.ts";

beforeAll(() => useCanvas(createCanvas));

it("has a drawn size for every stage", () => {
  expect(AT).toHaveLength(CONFIG.stages.length);
  CONFIG.stages.forEach((workouts, stage) => expect(sizeFor(workouts)).toBe(AT[stage]));
});

it("grows a little with every workout, then stops when full", () => {
  for (let n = 0; n < 80; n++) expect(sizeFor(n + 1)).toBeGreaterThan(sizeFor(n));
  expect(sizeFor(500)).toBe(1);
});

it("lets only a banyan spread past its last stage, without an end", () => {
  for (let n = 80; n < 1000; n++) expect(sizeFor(n + 1, "banyan")).toBeGreaterThan(sizeFor(n, "banyan"));
  expect(sizeFor(5000, "banyan")).toBeLessThan(2);
  expect(sizeFor(500, "oak")).toBe(1);
  const picture = (tree: "banyan" | "oak", growth: number) => {
    const canvas = createCanvas(240, 300);
    draw(canvas, { tree, season: "home", growth, health: 1 });
    return canvas.toBuffer("image/png").toString("base64");
  };
  expect(picture("banyan", 1.5)).not.toBe(picture("banyan", 1));
  expect(picture("oak", 1.5)).toBe(picture("oak", 1));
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

it("gives every tree a landscape of its own, in every season", () => {
  const pictures = SEASONS.flatMap((season) => TREE_KINDS.map((tree) => {
    const canvas = createCanvas(160, 200);
    // The upper half without a tree in it.
    drawForest(canvas, { tree, season, trees: [{ tree: "oak", growth: 0, health: 1 }] });
    return Buffer.from(canvas.getContext("2d").getImageData(0, 0, 160, 100).data).toString("base64");
  }));
  expect(new Set(pictures).size).toBe(SEASONS.length * TREE_KINDS.length);
});

it("draws a forest that changes with any one tree", () => {
  const picture = (last: number) => {
    const canvas = createCanvas(300, 200);
    const trees = TREE_KINDS.map((tree, i) => ({ tree, growth: i === 3 ? last : 0.5, health: 1 }));
    drawForest(canvas, { tree: "oak", season: "home", trees });
    return canvas.toBuffer("image/png").toString("base64");
  };
  expect(picture(0.5)).not.toBe(picture(1));
});

it("puts the middle tree of any forest at the center, in front, with the others in order around it", () => {
  for (let count = 1; count <= 12; count++) {
    const spots = forestSpots(count);
    expect(spots).toHaveLength(count);
    expect(spots[forestMiddle(count)]).toEqual({ x: 0.5, y: 0.9, scale: 1 });
    const across = [0, ...spots.map(({ x }) => x), 1];
    expect(across.every((x, i) => i === 0 || x > across[i - 1]!)).toBe(true);
  }
});

it("shows finished trees behind the one that is growing", () => {
  const picture = (planted: ("oak" | "cypress")[]) => {
    const canvas = createCanvas(300, 200);
    const places = drawForest(canvas, { tree: "oak", season: "home", trees: [{ tree: "oak", growth: 0, health: 1, planted }] });
    expect(places).toHaveLength(1);
    return canvas.toBuffer("image/png").toString("base64");
  };
  expect(new Set([picture([]), picture(["oak"]), picture(["cypress"])]).size).toBe(3);
});

it("darkens at night and is untouched by day", () => {
  expect(lightAt(12)).toMatchObject({ tint: [255, 255, 255], night: 0, glow: { strength: 0 } });
  const looks = Object.values(DAY_PARTS).map((hour) => {
    const canvas = createCanvas(120, 120);
    draw(canvas, { tree: "oak", season: "home", growth: 0.5, health: 1, light: lightAt(hour) });
    return canvas.toBuffer("image/png").toString("base64");
  });
  expect(new Set(looks).size).toBe(4);
  // The sun rises on the left and sets on the right.
  expect(lightAt(DAY_PARTS.morning).glow.x).toBeLessThan(0.3);
  expect(lightAt(DAY_PARTS.evening).glow.x).toBeGreaterThan(0.7);
  expect(lightAt(23.99).night).toBe(1);
  for (let h = 0; h < 24; h += 0.1) {
    const { tint, night } = lightAt(h);
    expect(night).toBeGreaterThanOrEqual(0);
    expect(tint.every((c) => c > 0 && c <= 255)).toBe(true);
  }
});
