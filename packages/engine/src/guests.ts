import { CONFIG, type DailyKind } from "./config.ts";
import type { DailyTotal } from "./daily.ts";
import { dateHash } from "./surprise.ts";

/** Small visitors for a day with some water or steps in it. */
export const GUESTS = ["ladybug", "snail", "dragonfly", "hedgehog"] as const;
export type Guest = (typeof GUESTS)[number];

/**
 * Who drops by today, so a day without a workout has something too. It works for every leaf goal,
 * and a workout doesn't send it away. The date picks who comes, so there is nothing to collect or miss.
 */
export function guestOn(date: string, totals: readonly DailyTotal[], targets: Record<DailyKind, number>): Guest | null {
  const earned = totals.some((t) => t.date === date && t.amount >= targets[t.kind] * CONFIG.guestShare);
  return earned ? GUESTS[(dateHash(date) >>> 8) % GUESTS.length]! : null;
}
