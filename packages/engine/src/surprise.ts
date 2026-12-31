import { CONFIG } from "./config.ts";

export type Surprise = "fox" | "sky";

/**
 * Something rare in the forest on some days. It depends only on the date, so the whole family
 * sees the same one, and nobody can earn it or miss out by resting.
 */
export function surpriseOn(date: string): Surprise | null {
  let hash = 2166136261;
  for (const letter of date) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  hash = (hash ^ (hash >>> 13)) >>> 0;
  if (hash % CONFIG.surpriseEvery !== 0) return null;
  return Math.floor(hash / CONFIG.surpriseEvery) % 2 ? "fox" : "sky";
}
