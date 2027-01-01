import { type RefObject, useEffect, useRef } from "react";

/** How far two fingers must close before it counts. */
const IN = 0.8;
/** Trackpads send a pinch as wheel events with Ctrl held. */
const WHEEL = 60;
const WHEEL_REST_MS = 400;

interface Pinch {
  /** Fingers closed. */
  onIn?: () => void;
}

/** Closing two fingers goes from one tree back to the forest. The picture follows the fingers, then the screen changes. */
export function usePinch(box: RefObject<HTMLElement | null>, pinch: Pinch | null) {
  const latest = useRef(pinch ?? {});
  latest.current = pinch ?? {};
  const on = pinch !== null;
  useEffect(() => {
    // A picture that leads nowhere leaves zooming to the browser.
    if (!on) return;
    const element = box.current!;
    let start: number | null = null;
    let ratio = 1;
    const apart = ([a, b]: TouchList) => Math.hypot(a!.clientX - b!.clientX, a!.clientY - b!.clientY);
    const done = () => {
      if (ratio < IN) latest.current.onIn?.();
      ratio = 1;
    };
    const down = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      const x = (event.touches[0]!.clientX + event.touches[1]!.clientX) / 2;
      start = Math.max(1, apart(event.touches));
      const { left, width } = element.getBoundingClientRect();
      element.style.transformOrigin = `${((x - left) / width) * 100}% 70%`;
    };
    const move = (event: TouchEvent) => {
      if (start === null || event.touches.length !== 2) return;
      // Otherwise the browser zooms the whole page.
      event.preventDefault();
      ratio = apart(event.touches) / start;
      element.style.scale = String(Math.min(1.08, Math.max(latest.current.onIn ? 0.75 : 0.96, ratio)));
    };
    const up = () => {
      if (start === null) return;
      start = null;
      element.style.scale = "";
      done();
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
      ratio = turned > 0 ? 1 : 0;
      done();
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
