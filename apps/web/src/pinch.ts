import { type RefObject, useEffect, useRef } from "react";

/** How far two fingers must spread or close before it counts. */
const OUT = 1.25;
const IN = 0.8;
/** Trackpads send a pinch as wheel events with Ctrl held. */
const WHEEL = 60;
const WHEEL_REST_MS = 400;

interface Pinch {
  /** Fingers spread, at this x on the page. */
  onOut?: (x: number) => void;
  /** Fingers closed. */
  onIn?: () => void;
}

/** Zooms between the forest and one tree. The picture follows the fingers, then the screen changes. */
export function usePinch(box: RefObject<HTMLElement | null>, pinch: Pinch | null) {
  const latest = useRef(pinch ?? {});
  latest.current = pinch ?? {};
  const on = pinch !== null;
  useEffect(() => {
    // A picture that leads nowhere leaves zooming to the browser.
    if (!on) return;
    const element = box.current!;
    let start: { apart: number; x: number } | null = null;
    let ratio = 1;
    const apart = ([a, b]: TouchList) => Math.hypot(a!.clientX - b!.clientX, a!.clientY - b!.clientY);
    const done = (x: number) => {
      if (ratio > OUT) latest.current.onOut?.(x);
      else if (ratio < IN) latest.current.onIn?.();
      ratio = 1;
    };
    const down = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      const x = (event.touches[0]!.clientX + event.touches[1]!.clientX) / 2;
      start = { apart: Math.max(1, apart(event.touches)), x };
      const { left, width } = element.getBoundingClientRect();
      element.style.transformOrigin = `${((x - left) / width) * 100}% 70%`;
    };
    const move = (event: TouchEvent) => {
      if (!start || event.touches.length !== 2) return;
      // Otherwise the browser zooms the whole page.
      event.preventDefault();
      ratio = apart(event.touches) / start.apart;
      const { onIn, onOut } = latest.current;
      element.style.scale = String(Math.min(onOut ? 1.6 : 1.08, Math.max(onIn ? 0.75 : 0.96, ratio)));
    };
    const up = () => {
      if (!start) return;
      const { x } = start;
      start = null;
      element.style.scale = "";
      done(x);
    };
    let turned = 0;
    let rest: ReturnType<typeof setTimeout> | undefined;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      clearTimeout(rest);
      rest = setTimeout(() => (turned = 0), WHEEL_REST_MS);
      if (Math.abs(turned) >= WHEEL) return;
      turned -= event.deltaY;
      if (Math.abs(turned) < WHEEL) return;
      ratio = turned > 0 ? OUT + 1 : 0;
      done(event.clientX);
    };
    element.addEventListener("touchstart", down, { passive: true });
    element.addEventListener("touchmove", move, { passive: false });
    element.addEventListener("touchend", up);
    element.addEventListener("touchcancel", up);
    element.addEventListener("wheel", wheel, { passive: false });
    return () => {
      clearTimeout(rest);
      element.removeEventListener("touchstart", down);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", up);
      element.removeEventListener("touchcancel", up);
      element.removeEventListener("wheel", wheel);
    };
  }, [box, on]);
}
