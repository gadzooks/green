import { type RefObject, useEffect, useRef, useState } from "react";

const MOST = 2.5;
/** Spreading this far, well past the most, steps up to the tree there. */
const THROUGH = 3.4;
/** Less than this springs back to the whole picture. */
const LEAST = 1.1;
/** A finger that moves less is a tap. */
const SURE = 8;
const WHEEL_REST_MS = 200;

interface Zoom {
  /** Fingers spread as far as they go, at this x on the page. */
  onThrough: (x: number) => void;
}

/**
 * Pinching zooms into a picture, and one finger then moves around in it. Returns how far it is zoomed at rest.
 * `box` may scroll sideways, and `picture` is what it holds. A new `subject` starts at the whole picture again.
 */
export function useZoom(box: RefObject<HTMLElement | null>, picture: RefObject<HTMLElement | null>, zoom: Zoom | null, subject: string): number {
  const latest = useRef(zoom);
  latest.current = zoom;
  const [rest, setRest] = useState(1);
  const on = zoom !== null;
  useEffect(() => {
    if (!on) return;
    const [frame, inner] = [box.current!, picture.current!];
    let now = { zoom: 1, x: 0, y: 0 };
    let from: { zoom: number; x: number; y: number; midX: number; midY: number; apart: number } | null = null;
    let wanted = 1;
    /** Where the fingers last were, until the picture is at rest. */
    let lastX: number | null = null;
    let sure = false;
    const middle = (touches: TouchList) => {
      const [a, b = a] = [touches[0]!, touches[1]];
      return { midX: (a.clientX + b.clientX) / 2, midY: (a.clientY + b.clientY) / 2, apart: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
    };
    /** Keeps the picture's edges outside the frame's. */
    const show = (zoom: number, x: number, y: number) => {
      const { scrollLeft, clientWidth, clientHeight } = frame;
      const inside = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));
      now = {
        zoom,
        x: inside(x, clientWidth + scrollLeft - inner.offsetWidth * zoom, scrollLeft),
        y: inside(y, clientHeight - inner.offsetHeight * zoom, 0),
      };
      inner.style.transform = zoom === 1 ? "" : `translate(${now.x}px, ${now.y}px) scale(${zoom})`;
      inner.style.setProperty("--zoom", String(zoom));
    };
    /** Zooms so that what was under the fingers stays under them. */
    const around = (start: NonNullable<typeof from>, zoom: number, midX: number, midY: number) => {
      const { left, top } = frame.getBoundingClientRect();
      const grow = zoom / start.zoom;
      const [x, y] = [start.midX - left + frame.scrollLeft, start.midY - top];
      show(zoom, x - (x - start.x) * grow + midX - start.midX, y - (y - start.y) * grow + midY - start.midY);
    };
    const settle = () => {
      if (now.zoom < LEAST) {
        // Stay where the fingers left a wide picture.
        const { x } = now;
        show(1, 0, 0);
        frame.scrollLeft -= x;
      }
      setRest(now.zoom);
    };
    const begin = (touches: TouchList) => {
      from = touches.length > 0 && (touches.length === 2 || now.zoom > 1) ? { ...now, ...middle(touches) } : null;
    };
    const down = (event: TouchEvent) => {
      wanted = now.zoom;
      sure = event.touches.length > 1;
      begin(event.touches);
    };
    const move = (event: TouchEvent) => {
      if (!from) return;
      const { midX, midY, apart } = middle(event.touches);
      sure ||= Math.hypot(midX - from.midX, midY - from.midY) > SURE;
      if (!sure) return;
      event.preventDefault();
      lastX = midX;
      if (event.touches.length === 2) wanted = from.zoom * (apart / Math.max(1, from.apart));
      around(from, event.touches.length === 2 ? Math.min(MOST, Math.max(1, wanted)) : now.zoom, midX, midY);
    };
    const up = (event: TouchEvent) => {
      // One finger can stay and move around.
      begin(event.touches);
      if (event.touches.length > 0 || lastX === null) return;
      if (wanted > THROUGH) latest.current!.onThrough(lastX);
      lastX = null;
      settle();
    };
    let resting: ReturnType<typeof setTimeout> | undefined;
    /** Trackpads send a pinch as wheel events with Ctrl held, and two fingers moving as plain ones. */
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && now.zoom === 1) return;
      event.preventDefault();
      if (event.ctrlKey) around({ ...now, midX: event.clientX, midY: event.clientY, apart: 1 }, Math.min(MOST, Math.max(1, now.zoom * Math.exp(-event.deltaY * 0.01))), event.clientX, event.clientY);
      else show(now.zoom, now.x - event.deltaX, now.y - event.deltaY);
      clearTimeout(resting);
      resting = setTimeout(settle, WHEEL_REST_MS);
    };
    frame.addEventListener("touchstart", down, { passive: true });
    frame.addEventListener("touchmove", move, { passive: false });
    frame.addEventListener("touchend", up);
    frame.addEventListener("touchcancel", up);
    frame.addEventListener("wheel", wheel, { passive: false });
    return () => {
      clearTimeout(resting);
      show(1, 0, 0);
      setRest(1);
      frame.removeEventListener("touchstart", down);
      frame.removeEventListener("touchmove", move);
      frame.removeEventListener("touchend", up);
      frame.removeEventListener("touchcancel", up);
      frame.removeEventListener("wheel", wheel);
    };
  }, [box, picture, on, subject]);
  return rest;
}
