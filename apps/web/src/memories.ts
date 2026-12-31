import { addDays, weekday } from "@grow/engine";
import type { History } from "./api.ts";
import type { Point } from "./effects.ts";

export interface Memory {
  /** First day of the week. */
  week: string;
  workouts: History["workouts"];
}

/** This tree's workouts by week, oldest first. A tree begins after the last day with no growth. */
export function memoriesOf({ days, workouts }: Pick<History, "days" | "workouts">, weekStartsOn: number): Memory[] {
  const before = days.findLast((day) => day.growth === 0)?.date ?? "";
  const weeks = new Map<string, Memory>();
  for (const workout of workouts.toSorted((a, b) => (a.date < b.date ? -1 : 1))) {
    if (workout.date <= before) continue;
    const week = addDays(workout.date, -((weekday(workout.date) - weekStartsOn + 7) % 7));
    const memory = weeks.get(week) ?? { week, workouts: [] };
    memory.workouts.push(workout);
    weeks.set(week, memory);
  }
  return [...weeks.values()];
}

/** A fingertip, so two lanterns can't be tapped at once. */
const APART_PX = 46;
export const MOST_LANTERNS = 8;

/** Picks spots far enough apart to tap. `spots` are fractions of a picture `w` by `h`. */
export function hang(spots: readonly Point[], count: number, w: number, h: number): Point[] {
  const chosen: Point[] = [];
  for (const spot of spots) {
    if (chosen.length === Math.min(count, MOST_LANTERNS)) break;
    // Clear of the edges, and of the settings sign at the top right.
    if (spot.x < 0.08 || spot.x > 0.92 || spot.y < 0.12 || (spot.x > 0.6 && spot.y < 0.25)) continue;
    if (chosen.every((other) => Math.hypot((other.x - spot.x) * w, (other.y - spot.y) * h) >= APART_PX)) chosen.push(spot);
  }
  return chosen;
}
