import { type RefObject, useEffect, useRef, useState } from "react";
import { calm } from "./Living.tsx";
import { settle, type Motion, pace, project, rubber } from "./spring.ts";

const MOST = 3;
/** Less than this settles back to the whole picture. */
const LEAST = 1.15;
/** A finger that moves less is a tap. */
const SURE = 8;
const WHEEL_REST_MS = 200;
/** Only the last moment before letting go says how fast a finger was going. */
const RECENT_MS = 90;
/** Slower than this, in pixels a second, is letting go and not a flick. */
const FLICK = 80;

/**
 * Pinching zooms into a picture, and one finger then moves around in it. It follows the fingers exactly, gives a
 * little past its limits, glides on after a flick, and can be caught at any moment. It never opens anything.
 * `box` may scroll sideways, and `picture` is what it holds. A new `subject` starts at the whole picture again.
 * Returns how far it is zoomed at rest. While it isn't at the whole picture, `box` has `data-zoomed`.
 */
export function useZoom(box: RefObject<HTMLElement | null>, picture: RefObject<HTMLElement | null>, on: boolean, subject: string): number {
  const [rest, setRest] = useState(1);
  useEffect(() => {
    if (!on) return;
    const [frame, inner] = [box.current!, picture.current!];
    let now = { zoom: 1, x: 0, y: 0 };
    let from: { zoom: number; x: number; y: number; midX: number; midY: number; apart: number } | null = null;
    let sure = false;
    let moving = 0;
    /** Where it is heading, while it moves by itself. */
    let glide: Motion[] = [];
    let trail: { at: number; x: number; y: number }[] = [];

    const middle = (touches: TouchList) => {
      const [a, b = a] = [touches[0]!, touches[1]];
      return { midX: (a.clientX + b.clientX) / 2, midY: (a.clientY + b.clientY) / 2, apart: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
    };
    /** How far the picture may go, so its edges stay outside the frame's. */
    const limits = (zoom: number) => {
      const { scrollLeft, clientWidth, clientHeight } = frame;
      return { x: [clientWidth + scrollLeft - inner.offsetWidth * zoom, scrollLeft], y: [clientHeight - inner.offsetHeight * zoom, 0] } as const;
    };
    /** The nearest allowed place. A picture smaller than its frame goes in the middle. */
    const inside = (value: number, [least, most]: readonly [number, number]) => (least > most ? (least + most) / 2 : Math.min(most, Math.max(least, value)));
    const show = (zoom: number, x: number, y: number) => {
      now = { zoom, x, y };
      const whole = zoom === 1 && x === 0 && y === 0;
      inner.style.transform = whole ? "" : `translate(${x}px, ${y}px) scale(${zoom})`;
      inner.style.setProperty("--zoom", String(zoom));
      frame.toggleAttribute("data-zoomed", !whole);
    };
    /** Where the picture goes when zoomed so that what was under the fingers stays under them. */
    const around = (start: NonNullable<typeof from>, zoom: number, midX: number, midY: number) => {
      const { left, top } = frame.getBoundingClientRect();
      const grow = zoom / start.zoom;
      const [x, y] = [start.midX - left + frame.scrollLeft, start.midY - top];
      return { x: x - (x - start.x) * grow + midX - start.midX, y: y - (y - start.y) * grow + midY - start.midY };
    };
    const atRest = () => {
      moving = 0;
      if (now.zoom === 1) {
        // A wide picture scrolls to where the fingers left it.
        const { x } = now;
        show(1, 0, 0);
        frame.scrollLeft -= x;
      }
      setRest(now.zoom);
    };
    /** Settles within the limits, or glides on first. `speed` is in pixels a second. */
    const release = (midX: number, midY: number, speed = { x: 0, y: 0 }) => {
      const zoom = now.zoom < LEAST ? 1 : Math.min(MOST, now.zoom);
      const goal = around({ ...now, midX, midY, apart: 1 }, zoom, midX, midY);
      const allowed = limits(zoom);
      const axis = (name: "x" | "y"): Motion => {
        const to = inside(goal[name] + project(speed[name]), allowed[name]);
        return { at: now[name], to, speed: speed[name], pace: pace(to - now[name], speed[name]), near: 0.7 };
      };
      const all: [Motion, Motion, Motion] = [{ at: now.zoom, to: zoom, speed: 0, pace: pace(0, 0), near: 0.002 }, axis("x"), axis("y")];
      if (calm()) {
        show(zoom, all[1].to, all[2].to);
        return atRest();
      }
      glide = all;
      let last = performance.now();
      const step = (time: number) => {
        const done = settle(all, Math.min(0.05, Math.max(0, time - last) / 1000));
        last = time;
        show(all[0].at, all[1].at, all[2].at);
        if (done) atRest();
        else moving = requestAnimationFrame(step);
      };
      moving = requestAnimationFrame(step);
    };
    /** Catches it where it is, even in the middle of a glide. Nearly at rest, it isn't worth calling a catch, so a tap is still a tap. */
    const grab = () => {
      const [scale, ...sides] = glide;
      const caught = moving !== 0 && (Math.abs(scale!.at - scale!.to) > 0.02 || sides.some((side) => Math.abs(side.speed) > FLICK));
      cancelAnimationFrame(moving);
      moving = 0;
      return caught;
    };

    const begin = (touches: TouchList) => {
      trail = [];
      from = touches.length > 0 && (touches.length === 2 || frame.hasAttribute("data-zoomed")) ? { ...now, ...middle(touches) } : null;
    };
    const down = (event: TouchEvent) => {
      // Catching a glide is no tap.
      sure = grab() || event.touches.length > 1 || (sure && event.touches.length > 0 && from !== null);
      begin(event.touches);
    };
    const move = (event: TouchEvent) => {
      if (!from) return;
      const { midX, midY, apart } = middle(event.touches);
      if (!sure) {
        sure = Math.hypot(midX - from.midX, midY - from.midY) > SURE;
        // From here, so it doesn't jump by the distance it took to be sure.
        if (sure) from = { ...now, midX, midY, apart };
        return;
      }
      event.preventDefault();
      trail.push({ at: event.timeStamp, x: midX, y: midY });
      let { zoom } = now;
      if (event.touches.length === 2) {
        const wanted = from.zoom * (apart / Math.max(1, from.apart));
        zoom = wanted < 1 ? 1 - rubber(1 - wanted, 1) : wanted > MOST ? MOST + rubber(wanted - MOST, MOST) / 2 : wanted;
      }
      const goal = around(from, zoom, midX, midY);
      const allowed = limits(zoom);
      const give = (value: number, span: readonly [number, number], size: number) => {
        const edge = inside(value, span);
        return edge + rubber(value - edge, size);
      };
      show(zoom, give(goal.x, allowed.x, frame.clientWidth), give(goal.y, allowed.y, frame.clientHeight));
    };
    const up = (event: TouchEvent) => {
      const held = from;
      const recent = trail.filter((one) => event.timeStamp - one.at < RECENT_MS);
      // One finger can stay and move around.
      begin(event.touches);
      if (event.touches.length > 0) return;
      if (!held && !frame.hasAttribute("data-zoomed")) return;
      // Otherwise it would also count as a tap on the tree below.
      if (sure && event.cancelable) event.preventDefault();
      const [first, last] = [recent[0], recent.at(-1)];
      const seconds = first && last ? (last.at - first.at) / 1000 : 0;
      const fast = (distance: number) => (seconds > 0.01 && Math.abs(distance / seconds) > FLICK ? distance / seconds : 0);
      // Two fingers never leave at once, so a pinch ends without a flick.
      const speed = held && held.apart === 0 ? { x: fast((last?.x ?? 0) - (first?.x ?? 0)), y: fast((last?.y ?? 0) - (first?.y ?? 0)) } : undefined;
      sure = false;
      release(last?.x ?? held?.midX ?? frame.clientWidth / 2, last?.y ?? held?.midY ?? frame.clientHeight / 2, speed);
    };
    let resting: ReturnType<typeof setTimeout> | undefined;
    /** Trackpads send a pinch as wheel events with Ctrl held, and two fingers moving as plain ones. They bring their own glide. */
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !frame.hasAttribute("data-zoomed")) return;
      event.preventDefault();
      grab();
      const { clientX: midX, clientY: midY } = event;
      const zoom = event.ctrlKey ? Math.min(MOST, Math.max(1, now.zoom * Math.exp(-event.deltaY * 0.01))) : now.zoom;
      const goal = event.ctrlKey ? around({ ...now, midX, midY, apart: 1 }, zoom, midX, midY) : { x: now.x - event.deltaX, y: now.y - event.deltaY };
      const allowed = limits(zoom);
      show(zoom, inside(goal.x, allowed.x), inside(goal.y, allowed.y));
      clearTimeout(resting);
      resting = setTimeout(() => release(midX, midY), WHEEL_REST_MS);
    };
    frame.addEventListener("touchstart", down, { passive: true });
    frame.addEventListener("touchmove", move, { passive: false });
    frame.addEventListener("touchend", up);
    frame.addEventListener("touchcancel", up);
    frame.addEventListener("wheel", wheel, { passive: false });
    return () => {
      clearTimeout(resting);
      grab();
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
