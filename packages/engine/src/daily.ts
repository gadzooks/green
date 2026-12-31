import { CONFIG, type DailyKind } from "./config.ts";
import { addDays } from "./dates.ts";

/** One day's total of water (ml) or steps. */
export interface DailyTotal {
  kind: DailyKind;
  date: string;
  amount: number;
}

export interface DailyProgress {
  kind: DailyKind;
  today: number;
  target: number;
}

/** Leaf health from 75 to 100. Part of a day earns part of the credit, and missed days take nothing away. */
export function dailyHealth(totals: readonly DailyTotal[], kind: DailyKind, target: number, date: string): number {
  const { startHealth, goalHealth } = CONFIG.weight;
  const after = addDays(date, -CONFIG.daily.days);
  const full = totals
    .filter((t) => t.kind === kind && t.date > after && t.date <= date)
    .reduce((sum, t) => sum + Math.min(1, t.amount / target), 0);
  return Math.round(startHealth + (goalHealth - startHealth) * Math.min(1, full / CONFIG.daily.fullDays));
}
