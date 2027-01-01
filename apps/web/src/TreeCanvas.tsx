import { AT, draw, type Drawn, sceneOf } from "@grow/art";
import { type Animal, animalsAt, type Guest, type Season, stageFor, type Surprise, type TreeKind } from "@grow/engine";
import { useEffect, useRef } from "react";
import { clearing, meadow, unwrapped } from "./gifts.ts";
import { calm, Living, useLight } from "./Living.tsx";
import { air, BURST_MS, burst as drawBurst, type Burst, dusk, lantern, type Point, surprise as drawSurprise } from "./effects.ts";
import { useShy } from "./shy.ts";
import { type Arrivals, guest as drawGuest, startled, visitors } from "./wildlife.ts";

interface Look {
  tree: TreeKind;
  season: Season;
  /** Both from 0 to 1, though a banyan grows on toward 2. */
  growth: number;
  health: number;
}

interface Props extends Look {
  label: string;
  /** How long to take when growth or health changes. */
  duration: number;
  /** Workouts that decide which animals, flowers and gifts show. A preview passes the real number, to keep the rest a surprise. */
  workouts: number;
  /** Workouts that decide which gifts show, if not all of those. On a friend's tree, yours do. */
  gifts?: number;
  /** An hour to show instead of the real one. */
  hour?: number;
  burst?: Burst | null;
  surprise?: Surprise | null;
  /** Today's small visitor. */
  guest?: Guest | null;
  /** Everyone walks up again, to greet someone who has been away. */
  welcome?: boolean;
  /** Fractions of the picture. */
  lanterns?: Point[];
  /** Called at rest, with places to hang lanterns as fractions of the picture. */
  onSpots?: (spots: Point[]) => void;
}

/** How far a tree swells before it settles at its new size. Without it, one workout on a big tree is too small to see. */
export const SWELL = 0.035;
/** Longer than this is a whole life being played, which needs no swelling. */
const SLOW_MS = 4000;

const stageAt = (growth: number) => Math.max(0, AT.findLastIndex((min) => growth >= min - 1e-6));

/** The living picture. It animates from whatever it showed last to the new growth and health. */
export function TreeCanvas({ tree, season, growth, health, label, duration, workouts, gifts: earned = workouts, hour, burst, surprise, guest, welcome, lanterns, onSpots }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef({ growth, health });
  const look = useRef<Look>({ tree, season, growth, health });
  look.current = { tree, season, growth, health };
  const light = useLight(hour);
  const drawn = useRef<Drawn | null>(null);
  const arrivals = useRef<Arrivals>(settled(tree, stageFor(workouts)));
  const guestIn = useArrival(guest);
  const shy = useShy(canvas);
  const open = useRef(unwrapped(earned));
  const flowers = useRef({ count: Math.max(0, workouts) });
  const report = useRef(onSpots);
  report.current = onSpots;
  useEffect(() => {
    const info = drawn.current;
    if (info) onSpots?.(info.spots.map(({ x, y }) => ({ x: x / info.W, y: y / info.H })));
  }, [onSpots]);
  useEffect(() => {
    if (welcome) arrivals.current = {};
  }, [welcome]);

  useEffect(() => {
    const element = canvas.current!;
    const box = element.parentElement!;
    const from = { ...shown.current };
    const changed = from.growth !== growth || from.health !== health;
    const ms = changed && !calm() ? duration : 0;
    const swell = growth > from.growth && duration < SLOW_MS ? SWELL : 0;
    let frame = 0;

    // Half resolution while moving keeps phones smooth, then full sharpness at rest.
    const paint = (moving: boolean) => {
      const scale = Math.min(devicePixelRatio || 1, 2) * (moving ? 0.5 : 1);
      const [width, height] = [Math.round(box.clientWidth * scale), Math.round(box.clientHeight * scale)];
      if (!width || !height) return;
      if (element.width !== width || element.height !== height) Object.assign(element, { width, height });
      drawn.current = draw(element, { tree, season, light, ...shown.current });
      if (!moving) report.current?.(drawn.current.spots.map(({ x, y }) => ({ x: x / width, y: y / height })));
    };
    let start: number | undefined;
    const step = (now: number) => {
      start ??= now;
      const t = ms ? Math.min(1, (now - start) / ms) : 1;
      const eased = t < 1 ? 1 - (1 - t) ** 3 : 1;
      shown.current = {
        growth: from.growth + (growth - from.growth) * eased + (t < 1 ? swell * Math.sin(Math.PI * t) : 0),
        health: from.health + (health - from.health) * eased,
      };
      paint(t < 1);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);

    // It also reports once at the start, when the step above already paints.
    let started = false;
    const resized = new ResizeObserver(() => {
      if (started) paint(false);
      started = true;
    });
    resized.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
    };
  }, [tree, season, growth, health, duration, light]);

  return (
    <>
      <canvas ref={canvas} role="img" aria-label={label} />
      <Living paint={(c, w, h, t, dt) => {
        const info = drawn.current;
        if (!info) return;
        const base = { x: w / 2, y: info.gy * (w / info.W) };
        if (surprise) drawSurprise(c, w, h, t, surprise, light);
        const gifts = (glowing: boolean) => clearing(c, w, h, info, earned, open.current, t, calm() ? 1 : dt, light, glowing);
        meadow(c, w, h, info, Math.max(0, workouts), flowers.current, t, calm() ? 100 : dt);
        gifts(false);
        arrive(arrivals.current, tree, Math.min(stageAt(shown.current.growth), stageFor(workouts)), dt);
        shy.frame(c, w, t);
        startled(shy, "", () => {
          visitors(c, w, h, info, arrivals.current, t);
          if (guest) drawGuest(c, w, h, info, guest, guestIn(dt), t);
        });
        dusk(c, w, h, light);
        gifts(true);
        lanterns?.forEach((at, i) => lantern(c, { x: at.x * w, y: at.y * h }, t, i, light));
        air(c, w, h, t, sceneOf(tree, season), light);
        if (burst && performance.now() - burst.at < BURST_MS && !calm()) drawBurst(c, performance.now(), burst, base, w * 0.38);
      }} />
    </>
  );
}

/** How long an animal takes to walk in. */
const ARRIVE_S = 1.6;

/** Moves each animal toward the tree, and drops those that belong to a later stage or another kind of tree. */
export function arrive(on: Arrivals, tree: TreeKind, stage: number, dt: number) {
  const here = animalsAt(tree, stage);
  for (const name of here) on[name] = Math.min(1, (on[name] ?? 0) + (calm() ? 1 : dt / ARRIVE_S));
  for (const name of Object.keys(on) as Animal[]) if (!here.includes(name)) delete on[name];
}
/** How far today's guest has come. One who was here before the picture opened is already in place. */
export function useArrival(guest: Guest | null | undefined): (dt: number) => number {
  const arrival = useRef({ guest, share: 1 });
  return (dt) => {
    if (arrival.current.guest !== guest) arrival.current = { guest, share: 0 };
    return (arrival.current.share = Math.min(1, arrival.current.share + (calm() ? 1 : dt / ARRIVE_S)));
  };
}
export const settled = (tree: TreeKind, stage: number): Arrivals => Object.fromEntries(animalsAt(tree, stage).map((name) => [name, 1]));

// Small pictures are drawn one at a time, so a row of them never freezes the page.
const queue: (() => void)[] = [];
let draining = false;
/** Wait for a slider to rest, so small pictures don't slow the big one. */
const SETTLE_MS = 120;
function drain() {
  const job = queue.shift();
  draining = job !== undefined;
  if (!job) return;
  job();
  setTimeout(drain, 16);
}

export function Thumbnail({ tree, season, growth, health }: Look) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let wanted = true;
    const timer = setTimeout(() => {
      queue.push(() => {
        if (wanted && canvas.current) draw(canvas.current, { tree, season, growth, health });
      });
      if (!draining) drain();
    }, SETTLE_MS);
    return () => {
      wanted = false;
      clearTimeout(timer);
    };
  }, [tree, season, growth, health]);
  return <canvas ref={canvas} width="240" height="300" className="thumb" aria-hidden="true" />;
}
