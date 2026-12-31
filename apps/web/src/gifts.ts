/** The gifts around a tree. Each is drawn about 1 unit tall, standing on 0,0. */
import type { Drawn, Light, Place } from "@grow/art";
import { type Gift, giftsAt } from "@grow/engine";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export const GIFT_NAMES: Record<Gift, string> = {
  stones: "a stepping-stone path", birdhouse: "a birdhouse", sunflowers: "sunflowers", birdbath: "a birdbath", bench: "a bench", pond: "a lily pond",
  campfire: "a campfire", picnic: "a picnic", beehive: "a beehive", tent: "a tent", lights: "fairy lights",
  wateringCan: "a watering can", door: "a tiny door in the trunk", kite: "a kite", mushrooms: "a ring of mushrooms", window: "a lit window in the trunk",
  balloon: "a hot-air balloon", boat: "a paper boat on the pond", bunting: "bunting", cat: "a cat asleep on the bench", windmill: "a windmill on the hill", whale: "a cloud shaped like a whale",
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
  wateringCan(c, t) {
    line(c, "#3f7f8f", 0.09, "M-.3 -.62C-.78 -.72 -.78 -.1 -.32 -.16");
    fill(c, "#4f9fb0", "M.26 -.34L.72 -.82L.8 -.74L.32 -.12Z");
    fill(c, "#3f7f8f", "M.62 -.9L.92 -.68L.84 -.6L.58 -.8Z");
    fill(c, "#5fb4c4", "M-.36 0L-.3 -.72H.3L.36 0Z");
    fill(c, "#8ad2dd", "M-.28 0L-.23 -.72H-.08L-.1 0Z");
    oval(c, "#2f6673", 0, -0.72, 0.3, 0.06);
    line(c, "#3f7f8f", 0.07, "M-.2 -.74C-.16 -1.08 .16 -1.08 .2 -.74");
    const k = (t * 0.6) % 1;
    if (k < 0.8) oval(c, `rgba(170,222,255,${1 - k})`, 0.92, -0.62 + k * 0.7, 0.035, 0.055);
  },
  door(c, _t, night) {
    fill(c, "#8f9490", "M-.46 .04Q0 -.06 .46 .04L.4 .12H-.4Z");
    fill(c, "#4a2c1a", "M-.4 .02V-.6C-.4 -1.12 .4 -1.12 .4 -.6V.02Z");
    fill(c, "#c4453a", "M-.31 .01V-.58C-.31 -.98 .31 -.98 .31 -.58V.01Z");
    line(c, "#9c3029", 0.03, "M-.1 .01V-.85M.11 .01V-.85");
    oval(c, night > 0.4 ? "#ffe08a" : "#bfe3ea", 0, -0.62, 0.12, 0.12);
    line(c, "#4a2c1a", 0.03, "M0 -.74V-.5M-.12 -.62H.12");
    oval(c, "#ffd35c", 0.2, -0.36, 0.045, 0.045);
  },
  kite(c, t) {
    c.rotate(Math.sin(t * 0.8) * 0.12 + 0.35);
    fill(c, "#ef6a4c", "M0 -.62L-.4 -.12L0 .1Z");
    fill(c, "#ffc94d", "M0 -.62L.4 -.12L0 .1Z");
    fill(c, "#5fb4c4", "M-.4 -.12L0 .62L0 -.12Z");
    fill(c, "#7ec96b", "M.4 -.12L0 .62L0 -.12Z");
    line(c, "#5c3c27", 0.025, "M0 -.62V.62M-.4 -.12H.4");
    const wave = (k: number) => Math.sin(t * 3 + k) * 0.09;
    line(c, "#f4ead2", 0.025, `M0 .62C${wave(0)} .85 ${wave(1.5)} 1.05 ${wave(3)} 1.35`);
    for (const [y, k, color] of [[0.88, 0.9, "#ef6a4c"], [1.1, 2, "#ffc94d"], [1.33, 3, "#5fb4c4"]] as const) fill(c, color, `M${wave(k)} ${y}l-.12 -.07v.14ZM${wave(k)} ${y}l.12 -.07v.14Z`);
  },
  mushrooms(c) {
    for (const [x, y, s] of [[-0.75, -0.16, 0.6], [0.7, -0.2, 0.65], [-0.05, -0.28, 0.5], [-0.42, 0.1, 0.85], [0.42, 0.12, 0.95]] as const) {
      oval(c, "rgba(8,20,12,.35)", x, y + 0.01, 0.2 * s, 0.05 * s);
      fill(c, "#f3e8d0", `M${x - 0.1 * s} ${y}L${x - 0.07 * s} ${y - 0.5 * s}H${x + 0.07 * s}L${x + 0.1 * s} ${y}Z`);
      fill(c, "#d2483c", `M${x - 0.36 * s} ${y - 0.42 * s}C${x - 0.34 * s} ${y - 1.02 * s} ${x + 0.34 * s} ${y - 1.02 * s} ${x + 0.36 * s} ${y - 0.42 * s}Q${x} ${y - 0.32 * s} ${x - 0.36 * s} ${y - 0.42 * s}Z`);
      for (const [a, b, r] of [[-0.16, 0.6, 0.055], [0.06, 0.74, 0.065], [0.2, 0.54, 0.045]] as const) oval(c, "#fff3df", x + a * s, y - b * s, r * s, r * s);
    }
  },
  window(c, t, night) {
    glow(c, 0, -0.5, 0.9 + night * 0.9, "255,205,110", 0.2 + night * 0.5);
    oval(c, "#4a2c1a", 0, -0.5, 0.5, 0.5);
    oval(c, "#ffe29a", 0, -0.5, 0.39, 0.39);
    // Now and then someone looks out.
    const peek = Math.max(0, Math.sin(t * 0.35)) ** 3;
    if (peek > 0.02) {
      c.save();
      c.beginPath();
      c.ellipse(0, -0.5, 0.39, 0.39, 0, 0, TAU);
      c.clip();
      const y = -0.02 - peek * 0.36;
      for (const s of [-1, 1]) oval(c, "#8a6a4c", s * 0.15, y - 0.17, 0.09, 0.1);
      oval(c, "#a5825f", 0, y, 0.21, 0.2);
      for (const s of [-1, 1]) oval(c, "#1d1210", s * 0.08, y - 0.03, 0.028, 0.034);
      oval(c, "#5a2f1c", 0, y + 0.05, 0.03, 0.022);
      c.restore();
    }
    line(c, "#4a2c1a", 0.05, "M0 -.9V-.1M-.4 -.5H.4");
    fill(c, "#7a4a2a", "M-.5 -.08H.5V.02H-.5Z");
  },
  balloon(c, _t, night) {
    if (night > 0.4) glow(c, 0, -0.62, 0.7, "255,190,90", 0.45 * night);
    line(c, "#5c3c27", 0.015, "M-.2 -.36L-.09 -.14M.2 -.36L.09 -.14M0 -.3V-.14");
    fill(c, "#ef6a4c", "M0 -1C-.5 -1 -.52 -.55 -.2 -.32H.2C.52 -.55 .5 -1 0 -1Z");
    fill(c, "#ffd35c", "M0 -1C-.28 -1 -.3 -.55 -.12 -.32H.12C.3 -.55 .28 -1 0 -1Z");
    fill(c, "#5fb4c4", "M0 -1C-.1 -1 -.11 -.55 -.04 -.32H.04C.11 -.55 .1 -1 0 -1Z");
    fill(c, "#a86c3a", "M-.1 -.14H.1L.08 0H-.08Z");
    line(c, "#6b4022", 0.02, "M-.1 -.13H.1M-.09 -.07H.09");
  },
  boat(c, t) {
    c.translate(Math.sin(t * 0.35) * 0.34 - 0.1, -0.1 + Math.sin(t * 1.2) * 0.02);
    c.rotate(Math.sin(t * 1.2) * 0.05);
    fill(c, "#ffffff", "M0 -.62L-.24 -.16H.24Z");
    fill(c, "#d5dce2", "M0 -.62L.24 -.16H0Z");
    fill(c, "#f4f7fa", "M-.52 -.26Q-.3 -.12 0 -.16Q.3 -.12 .52 -.26L.3 .06H-.3Z");
    fill(c, "#d5dce2", "M0 -.16Q.3 -.12 .52 -.26L.3 .06H0Z");
  },
  bunting(c, t) {
    for (const s of [-1, 1]) {
      line(c, "#5c3c27", 0.022, `M${s * 1.12} 0V-.6`);
      const sway = Math.sin(t * 0.9 + s) * 0.012;
      line(c, "#f4ead2", 0.01, `M${s * 1.12} -.59Q${s * 0.6} ${-0.42 + sway} 0 -.8`);
      for (let i = 1; i < 9; i++) {
        const u = i / 9;
        const x = s * ((1 - u) ** 2 * 1.12 + 2 * u * (1 - u) * 0.6);
        const y = curve(u, -0.59, -0.42 + sway, -0.8);
        fill(c, ["#ef6a4c", "#ffd35c", "#5fb4c4", "#f4ead2", "#7ec96b"][i % 5]!, `M${x - 0.04} ${y - 0.004}H${x + 0.04}L${x + Math.sin(t * 2 + i) * 0.008} ${y + 0.09}Z`);
      }
    }
  },
  cat(c, t) {
    c.translate(-0.25, -0.5);
    const breath = Math.sin(t * 1.6) * 0.012;
    line(c, "#c9772f", 0.09, "M.34 -.05C.52 0 .4 .12 .1 .06");
    fill(c, "#e0913f", `M-.4 0C-.46 ${-0.34 - breath} .3 ${-0.46 - breath} .4 -.02Z`);
    line(c, "#b9662a", 0.035, `M-.02 ${-0.3 - breath}L.02 -.2M.12 ${-0.28 - breath}L.15 -.18M.24 ${-0.22 - breath}L.25 -.13`);
    fill(c, "#e0913f", "M-.52 -.18L-.5 -.38L-.38 -.27H-.32L-.2 -.38L-.19 -.18Z");
    oval(c, "#e0913f", -0.35, -0.13, 0.18, 0.14);
    line(c, "#5a2f1c", 0.02, "M-.46 -.14q.04 .035 .08 0M-.32 -.14q.04 .035 .08 0");
    oval(c, "#c9736a", -0.35, -0.085, 0.022, 0.016);
  },
  windmill(c, t, night) {
    fill(c, "#e9dfc8", "M-.17 0L-.1 -.62H.1L.17 0Z");
    fill(c, "#cfc3a8", "M.03 0L.02 -.62H.1L.17 0Z");
    fill(c, "#a34a34", "M-.13 -.6Q0 -.86 .13 -.6Z");
    fill(c, "#5a3a24", "M-.05 0V-.13Q0 -.18 .05 -.13V0Z");
    oval(c, night > 0.4 ? "#ffd98a" : "#6d8790", 0, -0.36, 0.035, 0.045);
    c.save();
    c.translate(0, -0.64);
    c.rotate(t * 0.5);
    for (let i = 0; i < 4; i++) {
      c.rotate(TAU / 4);
      line(c, "#5a3a24", 0.02, "M0 0V-.44");
      fill(c, "#fbf6e8", "M.012 -.1H.11V-.43H.012Z");
    }
    oval(c, "#5a3a24", 0, 0, 0.03, 0.03);
    c.restore();
  },
  whale(c, t) {
    c.globalAlpha = 0.86;
    const flip = Math.sin(t * 0.7) * 0.03;
    fill(c, "#ffffff", `M-.95 -.3C-.95 -.72 -.3 -.86 .2 -.66C.5 -.54 .66 -.42 .86 -.46C.8 -.6 ${0.8 + flip} -.76 ${0.96 + flip} -.84C1 -.72 1.06 -.68 1.2 -.72C1.18 -.52 1.06 -.4 .98 -.34C.8 -.06 .3 0 -.2 0C-.66 0 -.95 -.06 -.95 -.3Z`);
    for (const [x, y, r] of [[-0.6, -0.52, 0.24], [-0.24, -0.64, 0.24], [0.12, -0.56, 0.22]] as const) oval(c, "#ffffff", x, y, r, r * 0.85);
    fill(c, "rgba(160,184,214,.45)", "M-.93 -.2C-.6 -.08 0 -.1 .5 -.2C.3 0 -.1 0 -.2 0C-.66 0 -.9 -.04 -.93 -.2Z");
    oval(c, "#6d86a8", -0.66, -0.34, 0.03, 0.035);
    line(c, "#8ba2c2", 0.02, "M-.86 -.2Q-.74 -.14 -.62 -.19");
    for (const s of [-1, 1]) oval(c, "#ffffff", -0.42 + s * 0.09, -0.98 - Math.sin(t) * 0.02, 0.085, 0.06);
  },
};
const curve = (u: number, a: number, b: number, d: number) => (1 - u) ** 2 * a + 2 * u * (1 - u) * b + u ** 2 * d;

/** Gifts that hang in the tree or float in the sky, instead of standing in the clearing. */
type Aloft = "door" | "window" | "kite" | "balloon" | "whale";
/** Where they go in a picture `w` by `h`, as x, y and size. `k` turns drawn pixels into these. */
const ALOFT: Record<Aloft, (w: number, h: number, info: Drawn, k: number, t: number) => [number, number, number]> = {
  door: (w, h, { trunk, gy, B }, k) => [trunk[0]!.x * k, gy * k + h * 0.012, between(trunk[1]!.w * k * 1.5, B * k * 0.09, B * k * 0.2)],
  window: (_w, _h, { trunk, B }, k) => [trunk[5]!.x * k, trunk[5]!.y * k + B * k * 0.08, between(trunk[5]!.w * k * 1.25, B * k * 0.09, B * k * 0.17)],
  kite: (w, h, { B }, k, t) => [w * 0.86 + Math.sin(t * 0.5) * w * 0.02, h * 0.34 + Math.sin(t * 0.9) * h * 0.012, B * k * 0.16],
  balloon: (w, h, { B }, k, t) => [w * (0.15 + 0.05 * Math.sin(t * 0.06)), h * 0.36 + Math.sin(t * 0.3) * h * 0.015, B * k * 0.36],
  whale: (w, h, { B }, k, t) => [w * (0.3 + 0.08 * Math.sin(t * 0.05)), h * 0.13, B * k * 0.2],
};
const between = (x: number, least: number, most: number) => Math.min(most, Math.max(least, x));

/** Where the others go: sideways from the tree and its size in tree units, and how far down the hill as a share of the height. */
const SPOTS: Record<Exclude<Gift, Aloft>, { x: number; down: number; size: number }> = {
  windmill: { x: 0.92, down: -0.016, size: 0.56 },
  bunting: { x: 0, down: 0.003, size: 1 },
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
  mushrooms: { x: -0.2, down: 0.034, size: 0.12 },
  wateringCan: { x: 0.18, down: 0.06, size: 0.17 },
  // These two sit on the pond and the bench, so they are drawn just after them.
  boat: { x: 0.34, down: 0.1181, size: 0.2 },
  cat: { x: 0.37, down: 0.0281, size: 0.19 },
};
/** Farthest first, so nearer ones overlap them. */
const ORDER = (Object.keys(SPOTS) as (keyof typeof SPOTS)[]).sort((a, b) => SPOTS[a].down - SPOTS[b].down);
const SKY = ["whale", "balloon", "kite", "door", "window"] as const;
const GLOWING: ReadonlySet<Gift> = new Set(["campfire", "lights", "window"]);
/** Gifts that make sense on their own, beside a small tree in the forest. */
const ALONE: ReadonlySet<Gift> = new Set(ORDER.filter((name) => !["bunting", "boat", "cat"].includes(name)));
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

/** Fewer workouts than a seed has, so even the welcome gift is still wrapped. */
export const NOTHING_YET = -1;

export type Unwrapped = Partial<Record<Gift, number>>;
export const unwrapped = (workouts: number): Unwrapped => Object.fromEntries(giftsAt(workouts).map((name) => [name, 1]));

/** Everything in the clearing, with new gifts popping up. Gifts that glow are drawn apart, after dark has fallen on the rest. */
export function clearing(c: Ctx, w: number, h: number, info: Drawn, workouts: number, open: Unwrapped, t: number, dt: number, { night }: Light, glowing: boolean) {
  const k = w / info.W;
  const [gy, B] = [info.gy * k, info.B * k];
  const earned = new Set(giftsAt(workouts));
  // The clearing steps back a little as the tree becomes a giant.
  const shrink = 1 - 0.3 * Math.min(1, workouts / 80);
  const show = (name: Gift, x: number, y: number, size: number) => {
    if (GLOWING.has(name) !== glowing) return;
    if (!earned.has(name)) return void delete open[name];
    open[name] = Math.min(1, (open[name] ?? 0) + dt / POP_S);
    drawGift(c, name, x, y, size * pop(open[name]!), t, night);
  };
  for (const name of SKY) show(name, ...ALOFT[name](w, h, info, k, t));
  for (const name of ORDER) {
    const { x, down, size } = SPOTS[name];
    // Bunting reaches from the tree to its poles, so it keeps its size.
    show(name, w / 2 + x * B, gy + down * h, size * B * (name === "bunting" ? 1 : shrink));
  }
}

/** Most flowers in the meadow. After that, each new one takes the place of the oldest. */
const MOST_FLOWERS = 90;
const PETALS = [["#ff8fb3", "#ffd35c"], ["#ffffff", "#ffc52e"], ["#b79bff", "#ffe89a"], ["#ff7a59", "#5a2f1c"], ["#7cc7ff", "#fff3b8"], ["#ffd84d", "#a8541f"]] as const;
/** Where they grow, as fractions of the width and height below the horizon. Scattered, but clear of the gifts. */
const MEADOW = (() => {
  const wide = (gift: keyof typeof SPOTS) => 0.5 + SPOTS[gift].x * 0.4;
  const taken = ORDER.filter((name) => name !== "bunting" && name !== "windmill" && name !== "lights").map((name) => ({ x: wide(name), y: SPOTS[name].down }));
  const spots: { x: number; y: number }[] = [];
  for (let i = 1; spots.length < MOST_FLOWERS && i < 2000; i++) {
    const spot = { x: 0.03 + 0.94 * ((i * 0.618034) % 1), y: 0.024 + 0.13 * ((i * 0.754878) % 1) };
    const near = (other: { x: number; y: number }, gap: number) => Math.hypot(other.x - spot.x, (other.y - spot.y) * 2.4) < gap;
    if (!taken.some((other) => near(other, 0.05)) && !spots.some((other) => near(other, 0.028))) spots.push(spot);
  }
  return spots;
})();

function flower(c: Ctx, x: number, y: number, size: number, which: number, t: number) {
  const [petal, heart] = PETALS[which % PETALS.length]!;
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.rotate(Math.sin(t * 1.1 + which * 1.9) * 0.06);
  line(c, "#3f7a35", 0.09, "M0 0Q.05 -.3 0 -.66");
  fill(c, "#57984a", "M.01 -.2q.24 -.2 .34 -.04q-.18 .12 -.34 .04Z");
  for (let i = 0; i < 5; i++) oval(c, petal, Math.cos((i / 5) * TAU) * 0.18, -0.72 + Math.sin((i / 5) * TAU) * 0.17, 0.155, 0.145);
  oval(c, heart, 0, -0.72, 0.1, 0.095);
  c.restore();
}

/** A ring of light that marks what is newest. */
function sparkle(c: Ctx, x: number, y: number, r: number, t: number) {
  glow(c, x, y, r, "255,225,130", 0.4 + 0.15 * Math.sin(t * 2.2));
  for (let i = 0; i < 3; i++) {
    const a = t * 0.9 + (i / 3) * TAU;
    oval(c, "#fff6cf", x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.42, r * 0.045, r * 0.045);
  }
}

/** One flower for every workout, so even a workout without a gift leaves something. `opened` remembers how many have bloomed. */
export function meadow(c: Ctx, w: number, h: number, info: Drawn, workouts: number, opened: { count: number }, t: number, dt: number) {
  const k = w / info.W;
  const size = info.B * k * 0.105;
  opened.count = workouts < opened.count ? workouts : Math.min(workouts, opened.count + dt / POP_S);
  const at = (n: number) => MEADOW[n % MEADOW.length]!;
  const first = Math.max(0, Math.ceil(opened.count) - MEADOW.length);
  const shown = Array.from({ length: Math.max(0, Math.ceil(opened.count) - first) }, (_, i) => first + i).sort((a, b) => at(a).y - at(b).y);
  for (const n of shown) {
    const [x, y] = [at(n).x * w, info.gy * k + at(n).y * h];
    if (n === workouts - 1) sparkle(c, x, y - size * 0.7, size * 1.5, t);
    flower(c, x, y, size * (1 + at(n).y) * pop(Math.min(1, opened.count - n)), n, t);
  }
}

/** The latest few flowers, at the foot of your own tree in the forest. */
export function posy(c: Ctx, place: Place, workouts: number, k: number, t: number) {
  const B = place.B * k;
  const count = Math.min(workouts, 5);
  for (let i = 0; i < count; i++) {
    const n = workouts - count + i;
    const [x, y] = [place.x * k + (((n * 0.618034) % 1) - 0.5) * B * 1.5, place.y * k + B * (0.1 + 0.1 * ((n * 0.754878) % 1))];
    if (n === workouts - 1) sparkle(c, x, y - B * 0.08, B * 0.17, t);
    flower(c, x, y, B * 0.12, n, t);
  }
}

/** Your newest gift that stands on the ground, beside your tree in the forest. */
export function newestGift(c: Ctx, place: Place, workouts: number, k: number, t: number, { night }: Light) {
  const name = giftsAt(workouts).findLast((gift): gift is keyof typeof SPOTS => ALONE.has(gift));
  if (!name) return;
  const B = place.B * k;
  const size = name === "lights" ? 0.62 : SPOTS[name].size * 1.15;
  drawGift(c, name, place.x * k - (name === "lights" ? 0 : 0.56 * B), place.y * k + B * 0.03, size * B, t, night);
}
