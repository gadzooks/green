import { lightAt, type Light } from "@grow/art";
import { useEffect, useMemo, useRef, useState } from "react";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Smooth enough for small animals, at half the battery cost of a full frame rate. */
const FRAME_MS = 1000 / 30;

/** `t` is seconds and `dt` the seconds since the last frame. */
export type Paint = (c: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number) => void;

/** A clear layer over a picture for everything that moves. It rests while out of sight. */
export function Living({ paint, detail = 1 }: { paint: Paint; /** Above 1 draws more finely, for a picture that is enlarged. */ detail?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(paint);
  latest.current = paint;
  const fine = useRef(detail);
  fine.current = detail;

  useEffect(() => {
    const element = canvas.current!;
    const c = element.getContext("2d")!;
    let frame = 0;
    let last = 0;
    const show = (now: number) => {
      const scale = Math.min(devicePixelRatio || 1, 2) * fine.current;
      const [w, h] = [element.clientWidth, element.clientHeight];
      const [width, height] = [Math.round(w * scale), Math.round(h * scale)];
      if (element.width !== width || element.height !== height) Object.assign(element, { width, height });
      c.setTransform(scale, 0, 0, scale, 0, 0);
      c.clearRect(0, 0, w, h);
      latest.current(c, w, h, now / 1000, Math.min(0.1, (now - last) / 1000));
      last = now;
    };
    if (calm()) {
      // One still picture, refreshed now and then because the scene behind it can change.
      const still = () => show(4000);
      const timer = setInterval(still, 1000);
      still();
      return () => clearInterval(timer);
    }
    const tick = (now: number) => {
      if (now - last >= FRAME_MS - 2) show(now);
      frame = requestAnimationFrame(tick);
    };
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry!.isIntersecting) frame = requestAnimationFrame(tick);
    });
    visible.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      visible.disconnect();
    };
  }, []);
  return <canvas ref={canvas} className="living" aria-hidden="true" />;
}

/** An hour that admin mode shows instead of the real one. */
let testHour: number | undefined;
const RELIGHT = "grow:light";
export function setTestHour(hour: number | undefined) {
  testHour = hour;
  dispatchEvent(new Event(RELIGHT));
}

const now = (): Light => {
  if (testHour !== undefined) return lightAt(testHour);
  const date = new Date();
  return lightAt(date.getHours() + date.getMinutes() / 60);
};

/** The light outside right now, or at a chosen hour. It keeps its identity until it changes, so pictures aren't redrawn for nothing. */
export function useLight(hour?: number): Light {
  const [light, setLight] = useState(now);
  useEffect(() => {
    const update = () => setLight((old) => {
      const next = now();
      return JSON.stringify(next) === JSON.stringify(old) ? old : next;
    });
    const timer = setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    addEventListener(RELIGHT, update);
    return () => {
      clearInterval(timer);
      removeEventListener(RELIGHT, update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return useMemo(() => (hour === undefined ? light : lightAt(hour)), [hour, light]);
}
