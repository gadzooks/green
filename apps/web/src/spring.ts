/** How things move after a finger lets go, from Apple's "Designing Fluid Interfaces" (WWDC 2018). Nothing here bounces. */

/** How quickly something settles when it isn't gliding. Apple uses about 0.4 seconds to move things. */
const SETTLE = (2 * Math.PI) / 0.4;
/** How much speed is left after each millisecond. Lists on an iPhone use 0.998, but a picture this small should stop sooner. */
const SLOWING = 0.996;

/** One number on its way somewhere. `pace` is how eagerly it gets there. */
export interface Motion {
  at: number;
  to: number;
  /** Per second. */
  speed: number;
  pace: number;
  /** Near enough to stop. Without it, the last pixels take so long that the next tap would only catch it. */
  near: number;
}

/** How far something glides on at this speed. */
export const project = (speed: number) => ((speed / 1000) * SLOWING) / (1 - SLOWING);

/** Past a limit, it follows less and less. */
export const rubber = (over: number, size: number) => (over * size * 0.55) / (size + 0.55 * Math.abs(over));

/** Eager enough to arrive without ever speeding up, so a flick and its glide feel like one movement. */
export function pace(distance: number, speed: number): number {
  if (speed === 0 || Math.sign(speed) !== Math.sign(distance)) return SETTLE;
  const eager = speed / distance;
  // Too slow to get there on its own, such as from past an edge.
  return eager < 1 / project(1) - 0.01 ? SETTLE : Math.min(SETTLE, eager);
}

/** Moves each one along, and says whether all have arrived. */
export function settle(all: Motion[], seconds: number): boolean {
  let done = true;
  for (const one of all) {
    const gap = one.at - one.to;
    const push = (one.speed + one.pace * gap) * seconds;
    const fade = Math.exp(-one.pace * seconds);
    one.at = one.to + (gap + push) * fade;
    one.speed = (one.speed - one.pace * push) * fade;
    if (Math.abs(one.at - one.to) > one.near || Math.abs(one.speed) > one.near * 30) done = false;
  }
  if (done) for (const one of all) Object.assign(one, { at: one.to, speed: 0 });
  return done;
}
