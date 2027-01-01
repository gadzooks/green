import { type RefObject, useEffect, useRef } from "react";
import type { Step } from "./slide.ts";

/** How far a finger must travel before it counts, in pixels. */
const FAR = 56;
/** How far before it is clear which way it is going. */
const SURE = 10;
/** Phones use swipes from the very edge for themselves. */
const EDGE = 20;
/** How much of the finger's movement the picture follows. */
const PULL = 0.3;

interface Swipe {
  /** `pulled` is how far the picture has already followed the finger. */
  onSideways?: (step: Step, pulled: number) => void;
  onUpDown?: (step: Step) => void;
}

/** The one after or before, going around at the ends. Undefined when there is no other. */
export function beside<T>(all: readonly T[], at: number, step: Step): T | undefined {
  return all.length > 1 && at >= 0 ? all[(at + step + all.length) % all.length] : undefined;
}

/** Moves to the next picture with one finger. A direction without a handler is left to the browser, such as scrolling a wide forest. */
export function useSwipe(box: RefObject<HTMLElement | null>, swipe: Swipe) {
  const latest = useRef(swipe);
  latest.current = swipe;
  useEffect(() => {
    const element = box.current!;
    let start: { x: number; y: number } | null = null;
    let axis: "x" | "y" | null = null;
    let moved = 0;
    const stop = () => {
      start = axis = null;
      moved = 0;
      element.style.translate = "";
    };
    const down = (event: TouchEvent) => {
      stop();
      const { clientX: x, clientY: y } = event.touches[0]!;
      // Two fingers are a pinch.
      if (event.touches.length === 1 && x >= EDGE && x <= innerWidth - EDGE) start = { x, y };
    };
    const move = (event: TouchEvent) => {
      if (!start) return;
      if (event.touches.length > 1) return stop();
      const [x, y] = [event.touches[0]!.clientX - start.x, event.touches[0]!.clientY - start.y];
      if (!axis) {
        if (Math.hypot(x, y) < SURE) return;
        axis = Math.abs(x) > Math.abs(y) ? "x" : "y";
        // With very large text the page scrolls, and that matters more.
        const scrolls = document.documentElement.scrollHeight > innerHeight + 1;
        if (!(axis === "x" ? latest.current.onSideways : !scrolls && latest.current.onUpDown)) return stop();
      }
      event.preventDefault();
      moved = axis === "x" ? x : y;
      element.style.translate = axis === "x" ? `${moved * PULL}px` : `0 ${moved * PULL}px`;
    };
    const up = () => {
      const [way, far] = [axis, moved];
      stop();
      if (Math.abs(far) < FAR) return;
      const step = far < 0 ? 1 : -1;
      if (way === "x") latest.current.onSideways?.(step, far * PULL);
      else latest.current.onUpDown?.(step);
    };
    element.addEventListener("touchstart", down, { passive: true });
    element.addEventListener("touchmove", move, { passive: false });
    element.addEventListener("touchend", up);
    element.addEventListener("touchcancel", stop);
    return () => {
      element.removeEventListener("touchstart", down);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", up);
      element.removeEventListener("touchcancel", stop);
    };
  }, [box]);
}
