import { CONFIG, type TreeKind } from "./config.ts";
import { type Gift, untilReward } from "./gifts.ts";

/** Who lives by a tree, and when they arrive. How they look and where they stand is up to the client. */

/** One per stage from the sprout on, for every kind of tree. */
export const SHARED_ANIMALS = ["butterfly", "rabbit", "bird", "squirrel", "fawn", "owl"] as const;
/** Two that live by only one kind of tree. The second is its star. */
export const HABITAT_ANIMALS = {
  sequoia: ["cub", "bigfoot"],
  rainforest: ["capuchin", "jaguar"],
  oak: ["badger", "dragon"],
  cypress: ["goat", "pegasus"],
  banyan: ["langur", "tiger"],
} as const satisfies Record<TreeKind, readonly [string, string]>;

export type SharedAnimal = (typeof SHARED_ANIMALS)[number];
export type HabitatAnimal = (typeof HABITAT_ANIMALS)[TreeKind][number];
export type Animal = SharedAnimal | HabitatAnimal;

/** Who arrives with a stage: a shared animal, and sometimes one of the tree's own. */
export function newAnimals(tree: TreeKind, stage: number): Animal[] {
  const shared = SHARED_ANIMALS[stage - 1];
  return [...(shared ? [shared] : []), ...HABITAT_ANIMALS[tree].filter((_, i) => CONFIG.habitatAnimalStages[i] === stage)];
}

/** Everyone who has arrived by a stage, oldest first. They never leave, whatever happens to the leaves. */
export const animalsAt = (tree: TreeKind, stage: number): Animal[] => Array.from({ length: stage }, (_, i) => newAnimals(tree, i + 1)).flat();

/** What arrives next: a gift, or an animal with the next stage. The tree's own animal comes before a shared one. */
export function nextReward(growth: number, tree: TreeKind): Gift | Animal | null {
  const away = untilReward(growth);
  if (away === null) return null;
  const at = growth + away;
  return newAnimals(tree, CONFIG.stages.findIndex((min) => min === at)).at(-1) ?? CONFIG.gifts.find((gift) => gift.at === at)?.name ?? null;
}
