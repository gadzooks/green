import { expect, it } from "vitest";
import { animalsAt, CONFIG, newAnimals, nextReward, SHARED_ANIMALS, TREE_KINDS } from "../src/index.ts";

const last = CONFIG.stages.length - 1;

it("shares six animals with every tree, and gives each two that no other tree has", () => {
  const all = TREE_KINDS.map((tree) => animalsAt(tree, last));
  for (const animals of all) {
    expect(animals).toHaveLength(SHARED_ANIMALS.length + 2);
    expect(animals).toEqual(expect.arrayContaining([...SHARED_ANIMALS]));
  }
  expect(new Set(all.flat()).size).toBe(SHARED_ANIMALS.length + 2 * TREE_KINDS.length);
});

it("never loses an animal as the tree grows", () => {
  for (const tree of TREE_KINDS) for (let stage = 0; stage < last; stage++) {
    const before = animalsAt(tree, stage);
    expect(animalsAt(tree, stage + 1)).toEqual([...before, ...newAnimals(tree, stage + 1)]);
    expect(newAnimals(tree, stage + 1).length).toBeGreaterThan(0);
  }
});

it("knows the next reward at every size", () => {
  expect([0, 1, 2, 13, 14, 79].map((growth) => nextReward(growth, "sequoia"))).toEqual(["stones", "butterfly", "campfire", "cub", "door", "owl"]);
  const stars = { sequoia: "bigfoot", rainforest: "jaguar", oak: "dragon", cypress: "pegasus", banyan: "tiger" };
  for (const tree of TREE_KINDS) expect(nextReward(27, tree)).toBe(stars[tree]);
  expect(nextReward(CONFIG.stages[last]!, "oak")).toBeNull();
});
