import { type RefObject, useEffect, useRef } from "react";
import { calm } from "./Living.tsx";
import { sm } from "./sketch.ts";

/** Out quickly, a moment's wait, then back at leisure. */
const RUN_S = 2.4;
/** Small animals still need something a finger can hit. */
const REACH = 22;

/** Where a startled animal is right now, compared with its usual place. */
export interface Dash {
  /** Pixels to the side. */
  x: number;
  /** 0 at home, 1 at the far end. */
  away: number;
  /** Facing left. */
  left: boolean;
  /** How high it bounces, in its own heights. */
  hop: number;
}

/** Remembers where each animal was last drawn, and which ones are running from a finger. Nothing here is saved. */
export class Shy {
  /** The width of the picture on the page, and how many canvas pixels make one of its own. */
  private width = 1;
  private scale = 1;
  /** Seconds, as of the last frame. */
  private now = 0;
  private seen = new Map<string, { x: number; y: number; tall: number }>();
  private runs = new Map<string, { at: number; far: number }>();

  /** Call before drawing each frame. */
  frame(c: CanvasRenderingContext2D, width: number, now: number) {
    this.now = now;
    this.width = width;
    this.scale = c.canvas.width / width;
    this.seen.clear();
  }
  /** Call once the brush is where the animal is drawn, 1 unit tall with its feet at 0,0. */
  mark(name: string, c: CanvasRenderingContext2D) {
    const m = c.getTransform();
    this.seen.set(name, { x: (m.e - m.c / 2) / this.scale, y: (m.f - m.d / 2) / this.scale, tall: Math.hypot(m.c, m.d) / this.scale });
  }
  /** Startles the animal under a finger. Both are shares of the picture's width. False when nobody is there, or it is already running. */
  touch(x: number, y: number): boolean {
    const [px, py] = [x * this.width, y * this.width];
    let [found, near] = ["", Infinity];
    for (const [name, { x, y, tall }] of this.seen) {
      const gap = Math.hypot(px - x, py - y);
      if (gap < Math.max(REACH, tall * 0.55) && gap < near) [found, near] = [name, gap];
    }
    if (!found || this.dash(found)) return false;
    const { x: home, tall } = this.seen.get(found)!;
    const reach = Math.min(110, Math.max(45, tall * 1.6));
    const way = home >= px ? 1 : -1;
    // Away from the finger, unless that is off the picture.
    const fits = home + way * reach > 0 && home + way * reach < this.width;
    this.runs.set(found, { at: this.now, far: (fits ? way : -way) * reach });
    return true;
  }
  dash(name: string): Dash | null {
    const run = this.runs.get(name);
    if (!run) return null;
    const share = (this.now - run.at) / RUN_S;
    if (share >= 1) {
      this.runs.delete(name);
      return null;
    }
    const away = sm(0, 0.28, share) * (1 - sm(0.5, 1, share));
    const back = share > 0.42;
    const still = share > 0.3 && share < 0.5;
    return { x: run.far * away, away, left: run.far < 0 !== back, hop: still ? 0 : Math.abs(Math.sin(this.now * (back ? 10 : 16))) * 0.14 };
  }
}

/** Startles animals where the picture is touched. That tap does nothing else, and the next one works as usual. */
export function useShy(canvas: RefObject<HTMLCanvasElement | null>, on = true): Shy {
  const shy = useRef<Shy>(undefined);
  shy.current ??= new Shy();
  useEffect(() => {
    if (!on) return;
    const box = canvas.current!.parentElement!;
    let caught = false;
    const down = (event: PointerEvent) => {
      const { left, top, width } = canvas.current!.getBoundingClientRect();
      caught = event.isPrimary && !calm() && shy.current!.touch((event.clientX - left) / width, (event.clientY - top) / width);
    };
    const click = (event: MouseEvent) => {
      // A keyboard press has no place on the picture.
      if (!caught || event.detail === 0) return;
      caught = false;
      event.stopPropagation();
    };
    box.addEventListener("pointerdown", down);
    box.addEventListener("click", click, true);
    return () => {
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("click", click, true);
    };
  }, [canvas, on]);
  return shy.current;
}
