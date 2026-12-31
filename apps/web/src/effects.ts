import type { Light, Scene } from "@grow/art";
import type { Surprise } from "@grow/engine";
import { put } from "./wildlife.ts";

type Ctx = CanvasRenderingContext2D;
export interface Point {
  x: number;
  y: number;
}

const TAU = Math.PI * 2;
const wrap = (n: number) => ((n % 1) + 1) % 1;
const MOTES = Array.from({ length: 32 }, () => ({ x: Math.random(), y: Math.random(), k: Math.random() }));

function dot(c: Ctx, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0) return;
  for (const [size, strength] of [[3, 0.22], [1, 1]] as const) {
    c.globalAlpha = alpha * strength;
    c.beginPath();
    c.arc(x, y, r * size, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
}

/** Drifting specks of light or falling snow, and fireflies after dark. */
export function air(c: Ctx, w: number, h: number, t: number, scene: Scene, { night }: Light) {
  c.fillStyle = scene.mote;
  for (const { x, y, k } of MOTES) {
    const px = wrap(x + Math.sin(t * 0.2 + k * 9) * 0.03 + t * 0.004 * k) * w;
    const py = wrap(scene.snow ? y + t * (0.03 + k * 0.05) : y - t * (0.006 + k * 0.012)) * h;
    dot(c, px, py, h * (0.0018 + 0.003 * k), scene.snow ? 0.85 : (0.35 + 0.5 * Math.sin(t * 1.4 + k * 30)) * (1 - night * 0.6));
  }
  if (night < 0.3) return;
  c.fillStyle = "#ffe98a";
  for (const { x, y, k } of MOTES.slice(0, 18)) {
    const px = wrap(x + Math.sin(t * 0.3 + k * 20) * 0.06) * w;
    const py = (0.55 + y * 0.38 + Math.sin(t * 0.5 + k * 12) * 0.03) * h;
    dot(c, px, py, h * (0.003 + 0.002 * k), night * Math.max(0, Math.sin(t * (0.9 + k) + k * 40)));
  }
}

/** Darkens whatever is already on the layer, so animals and gifts belong to the night. Draw lights after it. */
export function dusk(c: Ctx, w: number, h: number, { night }: Light) {
  if (night <= 0) return;
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = `rgba(28,38,92,${0.46 * night})`;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "source-over";
}

/** A fox passing through, or something in the sky: a rainbow by day, shooting stars by night. */
export function surprise(c: Ctx, w: number, h: number, t: number, kind: Surprise, { night }: Light) {
  if (kind === "fox") {
    const s = h * 0.13;
    const trip = (t % 26) / 26;
    // It trots halfway, sits for a look around, then trots on.
    const x = trip < 0.35 ? (trip / 0.35) * 0.5 : trip < 0.6 ? 0.5 : 0.5 + ((trip - 0.6) / 0.4) * 0.7;
    put(c, "fox", (x * 1.1 - 0.1) * w, h * 0.868, s, false, 1, t, trip < 0.35 || trip >= 0.6 ? 1 : 0);
  } else if (night > 0.5) {
    const k = (t % 7) / 0.9;
    if (k > 1) return;
    const n = Math.floor(t / 7);
    const [x, y] = [w * (0.35 + 0.5 * wrap(n * 0.618) - k * 0.35), h * (0.06 + 0.16 * wrap(n * 0.37) + k * 0.16)];
    const tail = c.createLinearGradient(x, y, x + w * 0.22, y - h * 0.1);
    tail.addColorStop(0, "rgba(255,255,255,.95)");
    tail.addColorStop(1, "rgba(255,255,255,0)");
    c.globalAlpha = Math.sin(Math.PI * k);
    c.strokeStyle = tail;
    c.lineWidth = 2.5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w * 0.22, y - h * 0.1);
    c.stroke();
    c.globalAlpha = 1;
  } else {
    const r = Math.max(w * 0.62, h * 0.55);
    c.lineWidth = r * 0.028;
    ["#ff6b5e", "#ffa94d", "#ffe066", "#8ce08a", "#6cb8ff", "#a58bff"].forEach((color, i) => {
      c.globalAlpha = 0.34 + 0.06 * Math.sin(t * 0.6);
      c.strokeStyle = color;
      c.beginPath();
      c.arc(w * 0.62, h * 0.8, r - i * c.lineWidth, Math.PI, TAU);
      c.stroke();
    });
    c.globalAlpha = 1;
  }
}

/** A thank-you for logging something: sunlight for a workout, rain for a weigh-in. Hearts are a cheer. */
export interface Burst {
  kind: "sun" | "rain" | "cheer";
  /** Whose tree in the forest it is for. Yours, if left out. */
  to?: number;
  /** `performance.now()` when it was earned. */
  at: number;
}
export const BURST_MS = 2600;
const SPARKS = Array.from({ length: 46 }, () => ({ a: Math.random(), b: Math.random(), delay: Math.random() }));

/** `to` is the tree it belongs to, and `size` is about as wide as that tree. */
export function burst(c: Ctx, now: number, { kind, at }: Burst, to: Point, size: number) {
  for (const { a, b, delay } of SPARKS) {
    const k = (now - at - delay * 900) / 1500;
    if (k <= 0 || k >= 1) continue;
    c.globalAlpha = Math.sin(Math.PI * k);
    if (kind === "rain") {
      c.fillStyle = "#a9dcff";
      c.beginPath();
      c.ellipse(to.x + (a - 0.5) * size * 1.5, to.y - size * 1.5 + k * size * 1.5, 1.5, 7 + b * 5, 0, 0, TAU);
      c.fill();
      continue;
    }
    if (kind === "cheer") {
      const r = 5 + b * 6;
      c.save();
      c.translate(to.x + (a - 0.5) * size * 1.1 + Math.sin(k * 7 + a * 9) * 7, to.y - size * (0.1 + k * (0.6 + b * 0.8)));
      c.rotate(Math.sin(k * 5 + b * 8) * 0.25);
      c.fillStyle = ["#ff8fb3", "#ffb3c9", "#ffd35c"][Math.floor(b * 3)]!;
      c.beginPath();
      c.moveTo(0, r * 0.9);
      c.bezierCurveTo(-r * 1.5, -r * 0.2, -r * 0.8, -r * 1.2, 0, -r * 0.4);
      c.bezierCurveTo(r * 0.8, -r * 1.2, r * 1.5, -r * 0.2, 0, r * 0.9);
      c.fill();
      c.restore();
      continue;
    }
    const angle = a * TAU;
    const reach = size * (0.15 + b * 0.85) * (1 - (1 - k) ** 2);
    const r = 2.5 + b * 4;
    c.save();
    c.translate(to.x + Math.cos(angle) * reach, to.y - size * 0.45 + Math.sin(angle) * reach * 0.8);
    c.rotate(k * 2 + a * 6);
    c.fillStyle = b > 0.5 ? "#ffd35c" : "#fff3b8";
    c.beginPath();
    for (let i = 0; i < 8; i++) c.lineTo(Math.cos(i * TAU / 8) * (i % 2 ? r * 0.35 : r * 1.4), Math.sin(i * TAU / 8) * (i % 2 ? r * 0.35 : r * 1.4));
    c.fill();
    c.restore();
  }
  c.globalAlpha = 1;
}

/** A paper lantern on a branch, holding one week of memories. */
export function lantern(c: Ctx, { x, y }: Point, t: number, i: number, { night }: Light) {
  const glow = c.createRadialGradient(x, y + 17, 0, x, y + 17, 34);
  glow.addColorStop(0, `rgba(255,205,96,${0.35 + 0.4 * night})`);
  glow.addColorStop(1, "rgba(255,205,96,0)");
  c.fillStyle = glow;
  c.fillRect(x - 34, y - 17, 68, 68);
  c.save();
  c.translate(x, y);
  c.rotate(Math.sin(t * 1.1 + i * 1.7) * 0.09);
  c.strokeStyle = "#4a3222";
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, 8);
  c.stroke();
  const paper = c.createLinearGradient(-9, 0, 9, 0);
  paper.addColorStop(0, "#ffe9a8");
  paper.addColorStop(0.5, "#ffd35c");
  paper.addColorStop(1, "#ee9a35");
  c.fillStyle = paper;
  c.beginPath();
  c.ellipse(0, 18, 9, 10, 0, 0, TAU);
  c.fill();
  c.strokeStyle = "rgba(140,70,20,.4)";
  c.lineWidth = 0.8;
  for (const rx of [3, 6.5]) {
    c.beginPath();
    c.ellipse(0, 18, rx, 10, 0, 0, TAU);
    c.stroke();
  }
  c.fillStyle = "#74492b";
  c.fillRect(-4.5, 7, 9, 2.5);
  c.fillRect(-4.5, 26.5, 9, 2.5);
  c.restore();
}
