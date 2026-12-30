import { CONFIG } from "./config.ts";
import { daysBetween } from "./dates.ts";

export interface WeighIn {
  date: string;
  kg: number;
}

export interface WeightProgress {
  /** The first weigh-in. */
  startKg: number;
  /** The average over the week up to the latest weigh-in. */
  trendKg: number;
  goalKg: number;
}

/** Progress as of a date. Null without a goal or a weigh-in. `weighIns` are sorted by date. */
export function weightProgress(weighIns: readonly WeighIn[], goalKg: number | null, date: string): WeightProgress | null {
  const known = weighIns.filter((w) => w.date <= date);
  const [first, latest] = [known[0], known.at(-1)];
  if (!first || !latest || goalKg === null) return null;
  const recent = known.filter((w) => daysBetween(w.date, latest.date) < CONFIG.weight.trendDays);
  return { startKg: first.kg, trendKg: recent.reduce((sum, w) => sum + w.kg, 0) / recent.length, goalKg };
}

/** Leaf health from 25 to 100. It depends only on where the weight is now, so it always recovers. */
export function leafHealth(weighIns: readonly WeighIn[], goalKg: number | null, date: string): number {
  const { startHealth, goalHealth, minHealth, maxLossPctPerWeek, healthPerPctGained } = CONFIG.weight;
  const progress = weightProgress(weighIns, goalKg, date);
  if (!progress) return startHealth;

  const { startKg, trendKg } = progress;
  const toLose = startKg - progress.goalKg;
  // Someone already at their goal starts with full leaves and keeps them by staying there.
  const base = toLose > 0 ? startHealth : goalHealth;
  const ceiling = Math.max(startKg, progress.goalKg);
  if (trendKg > ceiling) {
    const pctOver = ((trendKg - ceiling) / ceiling) * 100;
    return Math.max(minHealth, Math.round(base - pctOver * healthPerPctGained));
  }
  if (toLose <= 0) return goalHealth;

  const weeks = daysBetween(weighIns[0]!.date, date) / 7;
  const credited = Math.min(startKg - trendKg, (startKg * maxLossPctPerWeek * weeks) / 100);
  return Math.round(startHealth + (goalHealth - startHealth) * Math.min(1, credited / toLose));
}
