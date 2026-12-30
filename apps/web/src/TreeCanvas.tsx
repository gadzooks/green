import { draw, sceneOf } from "@grow/art";
import type { Season, TreeKind } from "@grow/engine";
import { useEffect, useRef } from "react";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Look {
  tree: TreeKind;
  season: Season;
  /** Both from 0 to 1. */
  growth: number;
  health: number;
}

interface Props extends Look {
  label: string;
  /** How long to take when growth or health changes. */
  duration: number;
}

/** The living picture. It animates from whatever it showed last to the new growth and health. */
export function TreeCanvas({ tree, season, growth, health, label, duration }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef({ growth, health });
  const look = useRef<Look>({ tree, season, growth, health });
  look.current = { tree, season, growth, health };

  useEffect(() => {
    const element = canvas.current!;
    const box = element.parentElement!;
    const from = { ...shown.current };
    const changed = from.growth !== growth || from.health !== health;
    const ms = changed && !calm() ? duration : 0;
    let frame = 0;

    // Half resolution while moving keeps phones smooth, then full sharpness at rest.
    const paint = (moving: boolean) => {
      const scale = Math.min(devicePixelRatio || 1, 2) * (moving ? 0.5 : 1);
      const [width, height] = [Math.round(box.clientWidth * scale), Math.round(box.clientHeight * scale)];
      if (!width || !height) return;
      if (element.width !== width || element.height !== height) Object.assign(element, { width, height });
      draw(element, { tree, season, ...shown.current });
    };
    let start: number | undefined;
    const step = (now: number) => {
      start ??= now;
      const t = ms ? Math.min(1, (now - start) / ms) : 1;
      const eased = t < 1 ? 1 - (1 - t) ** 3 : 1;
      shown.current = {
        growth: from.growth + (growth - from.growth) * eased,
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
  }, [tree, season, growth, health, duration]);

  return (
    <>
      <canvas ref={canvas} role="img" aria-label={label} />
      <Air tree={tree} season={season} />
    </>
  );
}

const MOTES = Array.from({ length: 32 }, () => ({ x: Math.random(), y: Math.random(), k: Math.random() }));
const wrap = (n: number) => ((n % 1) + 1) % 1;

/** Drifting specks of light, or falling snow. */
function Air({ tree, season }: { tree: TreeKind; season: Season }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (calm()) return;
    const element = canvas.current!;
    const c = element.getContext("2d")!;
    const scene = sceneOf(tree, season);
    let frame = 0;
    const tick = (now: number) => {
      const [w, h] = [element.clientWidth, element.clientHeight];
      if (element.width !== w || element.height !== h) Object.assign(element, { width: w, height: h });
      c.clearRect(0, 0, w, h);
      c.fillStyle = scene.mote;
      const t = now / 1000;
      for (const { x, y, k } of MOTES) {
        const px = wrap(x + Math.sin(t * 0.2 + k * 9) * 0.03 + t * 0.004 * k) * w;
        const py = wrap(scene.snow ? y + t * (0.03 + k * 0.05) : y - t * (0.006 + k * 0.012)) * h;
        const alpha = scene.snow ? 0.85 : 0.35 + 0.5 * Math.sin(t * 1.4 + k * 30);
        if (alpha <= 0) continue;
        const r = h * (0.0018 + 0.003 * k);
        for (const [size, strength] of [[3, 0.22], [1, 1]] as const) {
          c.globalAlpha = alpha * strength;
          c.beginPath();
          c.arc(px, py, r * size, 0, 7);
          c.fill();
        }
      }
      frame = requestAnimationFrame(tick);
    };
    // Rest the battery while the tree is scrolled out of sight.
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry!.isIntersecting) frame = requestAnimationFrame(tick);
    });
    visible.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      visible.disconnect();
    };
  }, [tree, season]);
  return <canvas ref={canvas} aria-hidden="true" />;
}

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
