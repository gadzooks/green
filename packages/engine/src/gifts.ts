import { CONFIG } from "./config.ts";

/** Something for the clearing around a young tree. They stay as long as that tree is growing. */
export type Gift = (typeof CONFIG.gifts)[number]["name"];

/** Every gift earned so far, oldest first. */
export const giftsAt = (growth: number): Gift[] => CONFIG.gifts.filter((gift) => growth >= gift.at).map((gift) => gift.name);

export type Reward = { workouts: number } & ({ gift: Gift } | { stage: number });

/** What the next workouts bring: a gift or a new stage, whichever is closer. Null when fully grown. */
export function nextReward(growth: number): Reward | null {
  const gift = CONFIG.gifts.find(({ at }) => at > growth);
  const stage = CONFIG.stages.findIndex((at) => at > growth);
  if (stage === -1) return null;
  const at = CONFIG.stages[stage]!;
  return gift && gift.at < at ? { gift: gift.name, workouts: gift.at - growth } : { stage, workouts: at - growth };
}
