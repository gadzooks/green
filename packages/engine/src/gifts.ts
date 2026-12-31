import { CONFIG } from "./config.ts";

/** Something for the clearing around a young tree. They stay as long as that tree is growing. */
export type Gift = (typeof CONFIG.gifts)[number]["name"];

/** Every gift earned so far, oldest first. */
export const giftsAt = (growth: number): Gift[] => CONFIG.gifts.filter((gift) => growth >= gift.at).map((gift) => gift.name);

/** Workouts until something new arrives: a gift, or an animal with the next stage. Null when fully grown. */
export function untilReward(growth: number): number | null {
  const next = [...CONFIG.gifts.map((gift) => gift.at), ...CONFIG.stages].filter((at) => at > growth);
  return next.length > 0 ? Math.min(...next) - growth : null;
}
