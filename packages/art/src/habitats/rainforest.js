/* A river valley in the Amazon, where kapoks stand above everything else. It belongs to the rainforest tree. */
import { css, ease, leaf, lerp, mix, path, ribbon, rng, TAU } from "../brush.js";
import { crown, land, mist, noise, palm, rays, sky, spread, toner } from "./paint.js";
import { ferns, tropical } from "./plants.js";

const palette = {
  name: 'Rainforest dawn',
  sky: ['#1d5a58', '#6fae93', '#f3e3ab'], glow: '#fff3c0', far: '#8fbd9c', near: '#0c2f2b',
  ground: ['#5f8a35', '#1d3a1c', '#0a1a12'], tuft: ['#1f4a22', '#a9c955'], leaf: ['#0b2f20', '#1c5a2c', '#4b8f35', '#9cc548', '#e6ec86'], bark: ['#2b1d17', '#6a4a34', '#b98d62'], fern: ['#0a2a20', '#3f7f3a'], mote: '#fff2b0', snow: 0,
};

/** wet green walls, a waterfall in the mist, and vines from a canopy overhead */
function landscape(c, P, W, H, gy) {
  const r = rng(17), tone = toner(P), deep = tone('#0c2f26', .2), snow = P.snow, green = l => tone(['#5d9a78', '#3f8650', '#2f7a37', '#1f5f2c'][l], .8), fog = mix(P.sky[1], P.sky[2], .55);
  sky(c, P, W, H, gy); let g = c.createRadialGradient(W * .4, H * .22, 0, W * .4, H * .22, H * .6); g.addColorStop(0, css(P.glow, .9)); g.addColorStop(1, css(P.glow, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  /* far walls of the valley */
  const n1 = noise(3), wall = x => { const d = (x - W / 2) / Math.max(W, H * .8); return gy - H * (.17 + Math.min(.5, Math.pow(Math.abs(d) * 2, 1.4) * .52)) + n1(x / H * 3) * H * .035; };
  land(c, W, H, wall, mix(green(0), fog, .5), mix(green(0), fog, .82), H * .55);
  for (let i = 0; i < 150 * W / H; i++) { const x = r() * W, y = lerp(wall(x), gy, Math.pow(r(), 1.3)), s = H * (.014 + r() * .016), k = .5 + .3 * (y - wall(x)) / H; crown(c, x, y, s * 1.3, s, mix(tone('#2f6b52', .5), fog, k), mix(snow ? '#f4f8ff' : tone('#8cc08a', .7), fog, k), r, 12); }
  /* the waterfall */
  const fx = W - Math.min(W * .2, H * .2), fy = wall(fx) + H * .015, fall = gy - H * .1;
  for (let i = 0; i < 38; i++) { const q = r(), x = fx + (q - .5) * H * .036; c.strokeStyle = `rgba(250,255,255,${.22 + r() * .4})`; c.lineWidth = H * (.0015 + r() * .003); c.beginPath(); c.moveTo(x, fy + r() * H * .012); c.bezierCurveTo(x, fy + H * .08, x + (q - .5) * H * .02, fall - H * .1, x + (q - .5) * H * .04, fall); c.stroke(); }
  g = c.createRadialGradient(fx, fall, 0, fx, fall, H * .13); g.addColorStop(0, 'rgba(250,255,252,.8)'); g.addColorStop(1, 'rgba(250,255,252,0)'); c.fillStyle = g; c.fillRect(fx - H * .13, fall - H * .13, H * .26, H * .26);
  for (let l = 0; l < 3; l++) {
    const t = l / 2, n = noise(20 + l), top = x => { const d = Math.abs(x - W / 2) / (W / 2); return gy - H * (lerp(.06, .0, t) + Math.pow(d, 2) * lerp(.16, .2, t)) + n(x / H * 2.6) * H * .03 + (l === 2 ? H * .05 * (1 - ease(.08, .2, Math.abs(x - W / 2) / H)) : 0); }, k = lerp(.5, .04, t);
    /* emergent trees on slim pale trunks, then the crowns below them */
    spread(W, H * lerp(.12, .2, t), r, x => { if (Math.abs(x - W / 2) < H * lerp(.05, .24, t) || (l < 2 && Math.abs(x - fx) < H * .045)) return; const h = H * lerp(.2, .34, t) * (.7 + r() * .5), y = top(x), lean = (r() - .5) * .16;
      if (r() < .34) { palm(c, x, y + H * .02, h * .8, lean * 2, mix(tone('#5c5140'), fog, k), mix(deep, fog, k), mix(green(l + 1), fog, k * .8), r); return; }
      const p = path(x, y + H * .03, h, 10, s => lean * Math.sin(s * 4), s => H * lerp(.007, .017, t) * (1 - s * .4 + 1.6 * Math.exp(-s * 12))); ribbon(c, p, -1, 1, css(mix(tone('#7d7565'), fog, k))); ribbon(c, p, 0, 1, css(mix(tone('#3b3830'), fog, k), .6));
      for (const [a, b, s] of [[-.6, .03, .7], [.62, .02, .75], [0, -.02, 1]]) crown(c, p[10].x + a * h * .22, p[10].y + b * h, h * .2 * s, h * .085 * s, mix(deep, fog, k), mix(snow ? '#eaf1ff' : green(l), fog, k * .7), r, l ? 100 : 40); });
    land(c, W, H, top, mix(deep, fog, k), mix(deep, fog, k), H * .2);
    spread(W, H * lerp(.04, .075, t), r, x => { if (l === 2 && Math.abs(x - W / 2) < H * .13) return; const s = H * lerp(.03, .055, t) * (.7 + r() * .6); crown(c, x, top(x), s * 1.25, s, mix(deep, fog, k), mix(snow ? '#eaf1ff' : green(l + 1), fog, k * .7), r, l ? 130 : 40); });
    mist(c, W, gy - H * .3, gy + H * .03, fog, [.62, .42, .1][l]);
    if (l === 1) {
      /* the river that the falls feed, bending toward the clearing */
      const bend = Array.from({ length: 31 }, (_, i) => { const q = i / 30; return { x: lerp(fx, W * .5, ease(0, .55, q)) + Math.sin(q * 6.2) * H * .07 * q - ease(.5, 1, q) * H * .1, y: gy - H * (.085 - .11 * q), w: H * (.008 + .085 * q * q) }; }), g = c.createLinearGradient(0, gy - H * .09, 0, gy + H * .02); g.addColorStop(0, css(mix(fog, '#ffffff', .6))); g.addColorStop(1, css(mix(tone('#4f9a8a'), P.sky[2], .25))); c.fillStyle = g;
      c.beginPath(); bend.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q.x - q.w, q.y)); [...bend].reverse().forEach(q => c.lineTo(q.x + q.w, q.y)); c.fill();
      for (let i = 0; i < 44; i++) { const q = bend[4 + (r() * 26 | 0)]; c.fillStyle = `rgba(255,255,248,${.25 + r() * .35})`; c.beginPath(); c.ellipse(q.x + (r() * 2 - 1) * q.w * .75, q.y, q.w * (.08 + r() * .22), H * .0012, 0, 0, TAU); c.fill(); }
    }
  }
  /* near trunks, and the canopy they hold up */
  for (const [x, w] of [[.015, .085], [.99, .1]]) { const X = W * x, p = path(X, gy + H * .03, gy + H * .1, 16, s => (x < .5 ? .05 : -.05) * Math.sin(s * 4), s => H * w * (1 - s * .4 + 1.5 * Math.exp(-s * 9))), col = tone('#3a3128'); ribbon(c, p, -1, 1, css(col)); ribbon(c, p, -.9, -.1, css(mix(col, green(1), .4))); for (let i = 0; i < 26; i++) { const q = p[r() * 12 | 0], f = r() * 1.7 - .85; crown(c, q.x + q.w * f, q.y - r() * H * .05, H * .013, H * .009, deep, snow ? '#eaf1ff' : green(1), r, 8); } }
  const shade = x => Math.pow(Math.abs(x / W - .46) * 2, 1.5) * H * .19 + H * .018;
  for (let i = 0; i < 15; i++) { const x = (i + r()) / 15 * W, L = H * (.08 + .3 * r()) * (.35 + Math.abs(x / W - .5) * 1.3), p = path(x, shade(x) * .5, -L, 14, s => Math.sin(s * 3 + i) * .13, () => Math.max(.8, H * .0035)); ribbon(c, p, -1, 1, css(mix(deep, green(2), .3))); p.forEach((q, j) => { if (j > 2 && r() < .75) leaf(c, q.x, q.y, Math.PI / 2 + (j % 2 ? .8 : -.8), H * .017, mix(deep, green(1), .4 + r() * .5)); }); }
  for (let i = 0; i < 420 * Math.max(1, W / H); i++) { const x = r() * W, y = Math.pow(r(), .8) * shade(x); leaf(c, x, y, Math.PI / 2 + (r() - .5) * 2.2, H * (.022 + r() * .022), mix(deep, snow && r() < .4 ? '#eaf1ff' : green(1 + (r() * 2 | 0)), .12 + r() * .55 * (y / shade(x)))); }
  rays(c, P, W, gy, Math.max(W, H * 1.1), r, .3);
}

/** What leans in from the edges, close to the viewer. */
function front(f) {
  const { P, cols } = f;
  tropical(f, [[-.03, 1.02, 1.5, .5], [1.03, 1.02, 1.6, -.5]]); ferns(f, [[.015, 1.03, .8, cols, 9], [.99, 1.04, .85, cols, 9]]);
  tropical(f, [[.02, 1.05, 1.15, .95], [.08, 1.07, .9, .15], [.98, 1.05, 1.2, -.95], [.91, 1.08, .95, -.1]]); ferns(f, [[.19, 1.08, .5, P.fern, 7], [.82, 1.08, .5, P.fern, 7]]);
}

export default { palette, landscape, front };
