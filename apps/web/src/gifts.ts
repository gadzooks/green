/** The gifts in a young tree's clearing. Each is drawn about 1 unit tall, standing on 0,0. */
import type { Drawn, Light, Place } from "@grow/art";
import { type Gift, giftsAt } from "@grow/engine";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export const GIFT_NAMES: Record<Gift, string> = {
  stones: "a stepping-stone path", birdhouse: "a birdhouse", sunflowers: "sunflowers", birdbath: "a birdbath", bench: "a bench", pond: "a lily pond",
  campfire: "a campfire", picnic: "a picnic", beehive: "a beehive", tent: "a tent", lights: "fairy lights",
};

const fill = (c: Ctx, color: string, d: string) => {
  c.fillStyle = color;
  c.fill(new Path2D(d));
};
const line = (c: Ctx, color: string, width: number, d: string) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = "round";
  c.stroke(new Path2D(d));
};
const oval = (c: Ctx, color: string, x: number, y: number, a: number, b: number) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, a, b, 0, 0, TAU);
  c.fill();
};
function glow(c: Ctx, x: number, y: number, r: number, color: string, alpha: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(1, `rgba(${color},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

const ART: Record<Gift, (c: Ctx, t: number, night: number) => void> = {
  stones(c) {
    for (const [x, y, r] of [[0, 0, 0.13], [0.11, 0.16, 0.15], [0.02, 0.34, 0.17], [-0.14, 0.54, 0.19]] as const) {
      oval(c, "rgba(8,20,12,.35)", x + 0.015, y + 0.03, r, r * 0.42);
      oval(c, "#8f9490", x, y, r, r * 0.4);
      oval(c, "#c3c7bf", x - r * 0.12, y - r * 0.07, r * 0.76, r * 0.25);
    }
  },
  birdhouse(c) {
    line(c, "#5c3c27", 0.06, "M0 0V-.62");
    fill(c, "#d8574a", "M-.17 -.56V-.82L0 -.98L.17 -.82V-.56Z");
    fill(c, "#b53f38", "M.05 -.56V-.93L.17 -.82V-.56Z");
    line(c, "#f4ead2", 0.055, "M-.24 -.79L0 -1.01L.24 -.79");
    oval(c, "#2a1714", -0.02, -0.75, 0.055, 0.055);
    line(c, "#f4ead2", 0.025, "M-.02 -.65V-.62");
  },
  sunflowers(c, t) {
    for (const [x, h, r, k] of [[-0.24, 0.72, 0.12, 0], [0.22, 0.8, 0.13, 2], [0, 1, 0.15, 1]] as const) {
      const sway = Math.sin(t * 0.9 + k) * 0.02;
      line(c, "#3f7a35", 0.035, `M${x} 0Q${x + 0.03} ${-h / 2} ${x + sway} ${-h + r}`);
      fill(c, "#57984a", `M${x} ${-h * 0.42}q.13 -.1 .2 -.01q-.1 .07 -.2 .01ZM${x} ${-h * 0.3}q-.13 -.1 -.2 -.01q.1 .07 .2 .01Z`);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        oval(c, i % 2 ? "#ffd23e" : "#f7b325", x + sway + Math.cos(a) * r * 0.72, -h + r + Math.sin(a) * r * 0.72, r * 0.33, r * 0.33);
      }
      oval(c, "#5a3218", x + sway, -h + r, r * 0.52, r * 0.52);
      oval(c, "#7d4a24", x + sway - r * 0.1, -h + r * 0.88, r * 0.28, r * 0.28);
    }
  },
  birdbath(c, t) {
    fill(c, "#8c918f", "M-.24 0Q-.22 -.1 -.09 -.13L-.07 -.62H.07L.09 -.13Q.22 -.1 .24 0Z");
    fill(c, "#b9beb8", "M-.24 0Q-.22 -.1 -.09 -.13L-.07 -.62H-.02L-.03 -.1Q-.1 -.04 -.12 0Z");
    fill(c, "#8c918f", "M-.5 -.86Q-.42 -.6 0 -.58Q.42 -.6 .5 -.86Z");
    oval(c, "#d3d7cf", 0, -0.86, 0.5, 0.13);
    oval(c, "#5fb2d8", 0, -0.855, 0.42, 0.095);
    const k = (t * 0.5) % 1;
    c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`;
    c.lineWidth = 0.018;
    c.beginPath();
    c.ellipse(-0.08, -0.855, 0.05 + 0.25 * k, 0.012 + 0.055 * k, 0, 0, TAU);
    c.stroke();
  },
  bench(c) {
    line(c, "#3d2a20", 0.08, "M-.7 0V-.45M.7 0V-.45M-.62 -.45V-.98M.62 -.45V-.98");
    for (const [y, color] of [[-0.95, "#c98b52"], [-0.74, "#b97b45"], [-0.44, "#d39a60"]] as const) line(c, color, 0.13, `M-.82 ${y}H.82`);
  },
  pond(c, t) {
    oval(c, "#7f8a7c", 0, 0, 1.1, 0.4);
    oval(c, "#2f7f9c", 0, -0.02, 1, 0.34);
    oval(c, "#58abc4", -0.2, -0.08, 0.66, 0.18);
    for (const [x, y, s] of [[-0.5, 0.06, 0.2], [0.42, -0.1, 0.17], [0.3, 0.14, 0.22]] as const) {
      c.fillStyle = "#4f9a49";
      c.beginPath();
      c.ellipse(x, y + Math.sin(t + x * 9) * 0.008, s, s * 0.36, 0, 0.35, TAU - 0.1);
      c.lineTo(x, y);
      c.fill();
    }
    for (const a of [-0.9, -0.3, 0.3, 0.9]) oval(c, "#f7a9c4", 0.3 + a * 0.09, 0.05 - Math.cos(a) * 0.05, 0.06, 0.085);
    oval(c, "#ffd95e", 0.3, 0.05, 0.05, 0.035);
  },
  campfire(c, t, night) {
    glow(c, 0, -0.3, 1.2 + night * 1.6, "255,160,60", 0.28 + night * 0.4);
    for (let i = 0; i < 9; i++) oval(c, i % 2 ? "#8a8f8b" : "#a9aea7", Math.cos((i / 9) * TAU) * 0.46, Math.sin((i / 9) * TAU) * 0.15, 0.11, 0.08);
    line(c, "#5c3a24", 0.11, "M-.28 .02L.26 -.14M.28 .02L-.26 -.14");
    const f = (k: number) => Math.sin(t * 9 + k) * 0.05;
    fill(c, "#f0672c", `M-.27 -.06C-.36 -.4 ${-0.12 + f(0)} -.5 ${f(1)} -1C${0.1 + f(2)} -.62 .38 -.44 .27 -.06Q0 .06 -.27 -.06Z`);
    fill(c, "#ffab35", `M-.18 -.05C-.22 -.3 ${-0.06 + f(3)} -.4 ${0.02 + f(4)} -.74C.1 -.44 .24 -.3 .18 -.05Q0 .03 -.18 -.05Z`);
    fill(c, "#ffe88a", `M-.09 -.04C-.1 -.2 0 -.24 ${0.02 + f(5)} -.44C.08 -.26 .13 -.16 .09 -.04Q0 .01 -.09 -.04Z`);
  },
  picnic(c) {
    fill(c, "#f7efe0", "M-1 .24L-.62 -.3H.72L1.05 .24Z");
    for (const [a, b] of [[-0.62, -0.42], [-0.08, -0.05], [0.3, 0.45]] as const) line(c, "rgba(214,72,62,.85)", 0.09, `M${a * 0.68} -.28L${b * 1.2} .22`);
    line(c, "rgba(214,72,62,.55)", 0.08, "M-.72 -.12H.82M-.88 .1H.96");
    fill(c, "#b9793f", "M-.36 -.42H.2L.14 -.06H-.3Z");
    line(c, "#8a5429", 0.035, "M-.34 -.31H.18M-.32 -.19H.16");
    line(c, "#8a5429", 0.06, "M-.3 -.44C-.26 -.86 .1 -.86 .14 -.44");
    oval(c, "#d8362f", 0.44, -0.14, 0.12, 0.11);
    line(c, "#4d7a33", 0.03, "M.44 -.24L.48 -.32");
  },
  beehive(c, t) {
    fill(c, "#6b4a31", "M-.36 0L-.32 -.24H.32L.36 0Z");
    for (const [y, r] of [[-0.3, 0.36], [-0.45, 0.37], [-0.6, 0.33], [-0.74, 0.26], [-0.86, 0.15]] as const) {
      oval(c, "#cf9335", 0, y, r, 0.1);
      oval(c, "#edb958", -0.05, y - 0.02, r * 0.78, 0.06);
    }
    oval(c, "#3a2113", 0.02, -0.33, 0.075, 0.065);
    for (let i = 0; i < 3; i++) {
      const [x, y] = [Math.cos(t * 1.7 + i * 2.1) * 0.62, -0.6 + Math.sin(t * 2.3 + i * 1.4) * 0.3];
      oval(c, "rgba(255,255,255,.8)", x, y - 0.045, 0.04, 0.03);
      oval(c, "#ffc935", x, y, 0.052, 0.035);
      line(c, "#2a1b12", 0.018, `M${x} ${y - 0.03}V${y + 0.03}`);
    }
  },
  tent(c, _t, night) {
    fill(c, "#d97b3c", "M-.86 0L-.08 -.98L.72 0Z");
    fill(c, "#ef9a55", "M-.86 0L-.08 -.98L.12 0Z");
    fill(c, night > 0.4 ? "#ffd98a" : "#5a2f1c", "M-.42 0L-.1 -.72L.02 0Z");
    fill(c, "#f7b67c", "M-.42 0L-.1 -.72L-.3 -.2L-.52 0Z");
    line(c, "#f4ead2", 0.02, "M-.08 -.98L-1.05 .03M-.08 -.98L.95 .03");
    if (night > 0.4) glow(c, -0.16, -0.25, 0.7, "255,210,120", 0.4 * night);
  },
  lights(c, t, night) {
    line(c, "#5c3c27", 0.03, "M-.72 0V-.8M.72 0V-.74");
    line(c, "#3b2c22", 0.012, "M-.72 -.79Q-.36 -.5 0 -.72Q.36 -.46 .72 -.73");
    const at = (u: number) => (u < 0.5
      ? [-0.72 + 1.44 * u, curve(u * 2, -0.79, -0.5, -0.72)] as const
      : [-0.72 + 1.44 * u, curve(u * 2 - 1, -0.72, -0.46, -0.73)] as const);
    for (let i = 1; i < 13; i++) {
      const [x, y] = at(i / 13);
      const color = ["255,214,92", "255,140,120", "150,220,255"][i % 3]!;
      const twinkle = 0.65 + 0.35 * Math.sin(t * 2.4 + i * 1.9);
      glow(c, x, y + 0.035, 0.09 + night * 0.07, color, (0.4 + night * 0.5) * twinkle);
      oval(c, `rgb(${color})`, x, y + 0.035, 0.02, 0.026);
    }
  },
};
const curve = (u: number, a: number, b: number, d: number) => (1 - u) ** 2 * a + 2 * u * (1 - u) * b + u ** 2 * d;

/** Where each one goes: sideways from the tree and its size in tree units, and how far down the hill as a share of the height. */
const SPOTS: Record<Gift, { x: number; down: number; size: number }> = {
  tent: { x: -0.98, down: 0.004, size: 0.42 },
  lights: { x: 0.06, down: 0.012, size: 1 },
  beehive: { x: 1.06, down: 0.012, size: 0.27 },
  birdhouse: { x: -0.56, down: 0.02, size: 0.52 },
  sunflowers: { x: 0.74, down: 0.014, size: 0.42 },
  bench: { x: 0.37, down: 0.028, size: 0.19 },
  birdbath: { x: -0.8, down: 0.05, size: 0.27 },
  stones: { x: 0, down: 0.045, size: 0.36 },
  campfire: { x: -0.36, down: 0.1, size: 0.21 },
  pond: { x: 0.34, down: 0.118, size: 0.2 },
  picnic: { x: -0.02, down: 0.148, size: 0.17 },
};
/** Farthest first, so nearer ones overlap them. */
const ORDER = (Object.keys(SPOTS) as Gift[]).sort((a, b) => SPOTS[a].down - SPOTS[b].down);
const GLOWING: ReadonlySet<Gift> = new Set(["campfire", "lights"]);
const POP_S = 0.9;
/** A little too big, then just right. */
const pop = (k: number) => (k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);

export function drawGift(c: Ctx, name: Gift, x: number, y: number, size: number, t: number, night: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  ART[name](c, t, night);
  c.restore();
}

const ghosts = new Map<string, HTMLCanvasElement>();
/** A pale outline of what is coming next. */
export function drawGhost(c: Ctx, x: number, y: number, size: number, key: string, paint: (c: Ctx) => void, alpha: number) {
  const [w, h] = [Math.ceil(size * 3.2), Math.ceil(size * 2.4)];
  const id = `${key} ${w}`;
  let ghost = ghosts.get(id);
  if (!ghost) {
    ghost = Object.assign(document.createElement("canvas"), { width: w * 2, height: h * 2 });
    const g = ghost.getContext("2d")!;
    g.scale(2, 2);
    g.translate(w / 2, h * 0.7);
    g.scale(size, size);
    paint(g);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#fffbe6";
    g.fillRect(0, 0, w * 2, h * 2);
    if (ghosts.size > 30) ghosts.clear();
    ghosts.set(id, ghost);
  }
  c.globalAlpha = alpha;
  c.drawImage(ghost, x - w / 2, y - h * 0.7, w, h);
  c.globalAlpha = 1;
}
export const ghostGift = (c: Ctx, name: Gift, x: number, y: number, size: number, alpha: number) =>
  drawGhost(c, x, y, size, name, (g) => ART[name](g, 1, 0), alpha);

export type Unwrapped = Partial<Record<Gift, number>>;
export const unwrapped = (workouts: number): Unwrapped => Object.fromEntries(giftsAt(workouts).map((name) => [name, 1]));

/** Everything in the clearing, with new gifts popping up and the next one showing faintly. Gifts that glow are drawn apart, after dark has fallen on the rest. */
export function clearing(c: Ctx, w: number, h: number, info: Drawn, workouts: number, open: Unwrapped, next: Gift | null, t: number, dt: number, { night }: Light, glowing: boolean) {
  const k = w / info.W;
  const [gy, B] = [info.gy * k, info.B * k];
  const earned = new Set(giftsAt(workouts));
  // The clearing steps back a little as the tree becomes a giant.
  const shrink = 1 - 0.3 * Math.min(1, workouts / 80);
  for (const name of ORDER) {
    if (GLOWING.has(name) !== glowing) continue;
    const { x, down, size } = SPOTS[name];
    const [px, py] = [w / 2 + x * B, gy + down * h];
    if (earned.has(name)) {
      open[name] = Math.min(1, (open[name] ?? 0) + dt / POP_S);
      drawGift(c, name, px, py, size * B * shrink * pop(open[name]!), t, night);
    } else {
      delete open[name];
      if (name === next) ghostGift(c, name, px, py, size * B * shrink, 0.34 + 0.12 * Math.sin(t * 1.8));
    }
  }
}

/** Your newest gift, beside your tree in the forest. */
export function newestGift(c: Ctx, place: Place, workouts: number, k: number, t: number, { night }: Light) {
  const name = giftsAt(workouts).at(-1);
  if (!name) return;
  const B = place.B * k;
  const size = name === "lights" ? 0.62 : SPOTS[name].size * 1.15;
  drawGift(c, name, place.x * k - (name === "lights" ? 0 : 0.56 * B), place.y * k + B * 0.03, size * B, t, night);
}
