/* A rocky coast like Crete's, where the Mediterranean cypress grows wild. It belongs to the cypress. */
import { clamp, css, ease, lerp, mix, path, ribbon, rng, TAU } from "../brush.js";
import { cloud, crown, land, noise, sky, spread, toner } from "./paint.js";
import { grasses } from "./plants.js";

const palette = {
  name: 'Aegean coast',
  sky: ['#2f86c9', '#9fd6ea', '#fff0d2'], glow: '#fff6d8', far: '#c9c3b4', near: '#8a8f5a',
  ground: ['#c3b368', '#80783c', '#2f2f1a'], tuft: ['#77753a', '#efe09a'], fern: ['#4a5230', '#a3ac62'], flower: ['#f0629a', '#8a6ac8'], mote: '#fff6cf', snow: 0,
};

/** limestone falling to a blue sea, with olives, a white village and wild cypresses */
function landscape(c, P, W, H, gy) {
  const r = rng(8), tone = toner(P), snow = P.snow, line = gy - H * .2, side = x => x < .5 ? Math.min(W * x, H * x * .8) : W - Math.min(W * (1 - x), H * (1 - x) * .8);
  sky(c, P, W, H, gy, [.2, .2]); cloud(c, P, W * .66, H * .3, H * .04, r, .6); for (let i = 0; i < 9; i++) { c.fillStyle = css(mix(P.glow, '#ffffff', .5), .12); c.beginPath(); c.ellipse(W * (.7 + (r() - .5) * .3), H * (.12 + i * .007), H * (.05 + r() * .13), H * .005, -.04, 0, TAU); c.fill(); }
  const isle = noise(14); for (const [k, h, off] of [[.62, .05, 0], [.46, .03, 21]]) land(c, W, line + H * .004, x => line + H * .004 - H * h * Math.max(0, isle(x / H * 1.5 + off) * 2.2), mix(tone('#7d93b8'), P.sky[2], k), mix(tone('#8fa3bd'), P.sky[2], k + .12), H * .06);
  /* the sea, pale where it is shallow */
  let g = c.createLinearGradient(0, line, 0, gy); g.addColorStop(0, css(mix(tone('#2673b8'), P.sky[1], .22))); g.addColorStop(.45, css(tone('#2f9fcb'))); g.addColorStop(.85, css(tone('#7fdcd4'))); c.fillStyle = g; c.fillRect(0, line, W, H - line);
  for (let i = 0; i < 240 * W / H; i++) { const f = Math.pow(r(), 1.3), y = line + f * H * .14, w = H * (.004 + .024 * f) * (.5 + r()), sun = Math.exp(-(((i / (240 * W / H) - .2) * 3) ** 2)); c.fillStyle = `rgba(255,255,255,${.14 + r() * .22 + sun * .3})`; c.beginPath(); c.ellipse(r() * W, y, w, H * .0009 + f * H * .0009, 0, 0, TAU); c.fill(); }
  /* sails */
  for (const [x, y, s] of [[.4, .035, .02], [.6, .012, .011]]) { const X = W / 2 + (x - .5) * H * .8, Y = line + H * y, q = H * s; c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(X, Y - q * 1.7); c.quadraticCurveTo(X + q * .9, Y - q * .7, X + q * .8, Y - q * .22); c.lineTo(X, Y - q * .22); c.fill(); c.fillStyle = '#dfe9f0'; c.beginPath(); c.moveTo(X - q * .1, Y - q * 1.4); c.lineTo(X - q * .1, Y - q * .22); c.lineTo(X - q * .65, Y - q * .22); c.fill(); c.fillStyle = css(tone('#2f5f9a')); c.beginPath(); c.moveTo(X - q * .8, Y - q * .16); c.lineTo(X + q * .95, Y - q * .16); c.quadraticCurveTo(X + q * .6, Y + q * .16, X, Y + q * .16); c.quadraticCurveTo(X - q * .6, Y + q * .14, X - q * .8, Y - q * .16); c.fill(); }
  /* the mountain on the right and a lower headland on the left, both bare pale rock */
  const n = noise(19, 6), shore = x => { const d = (W - x) / H, e = x / H; return Math.max(.36 * (1 - ease(.0, .42, d)) - .012, .17 * (1 - ease(.02, .27, e)) - .012); }, crest = x => gy - H * (.055 + shore(x) + (shore(x) > .01 ? n(x / H * 7) * .05 : -.05));
  const lit = mix(tone('#efe4cc'), P.sky[2], .1), dark = mix(tone('#7d86a0'), P.sky[1], .2);
  c.save(); c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 220; i++) c.lineTo(i / 220 * W, crest(i / 220 * W)); c.lineTo(W, H); c.closePath(); c.fillStyle = css(mix(lit, dark, .35)); c.fill(); c.clip();
  for (let row = 0; row < 46; row++) for (let at = -H * .02; at < W + H * .02; at += H * .009) { const x = at + (r() - .5) * H * .014, y0 = crest(x), y = y0 + (row + r()) / 46 * (gy - y0), q = H * .0085, rib = n(x / H * 13 + row * .06) * .9 + n(x / H * 34 + row * .2) * .5, low = row / 46; c.fillStyle = css(mix(mix(lit, dark, clamp(.42 + rib)), tone('#a7a070', .4), low * .35), .75); c.beginPath(); c.moveTo(x, y - q * 1.8); c.lineTo(x + q * .9, y); c.lineTo(x + q * .3, y + q * 2.4); c.lineTo(x - q * .7, y + q * .5); c.fill();
    if (r() < .05 + low * .16) { const s = H * (.0035 + r() * .005); c.fillStyle = css(mix(snow ? '#eef3ff' : tone(r() < .5 ? '#5e7a48' : '#8b9a58', .4), P.sky[2], .16)); c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); } }
  c.restore();
  const flame = (x, y, h, k = 0) => { for (const [f, col] of [[1, mix(tone('#1c3424'), P.sky[2], k)], [-1, mix(snow ? '#cdd9f2' : tone('#4d6b3a'), P.sky[2], k)]]) { c.fillStyle = css(col); c.beginPath(); c.moveTo(x, y - h); c.bezierCurveTo(x + f * h * .15, y - h * .62, x + f * h * .14, y - h * .1, x, y); c.closePath(); c.fill(); } c.fillStyle = css(mix(tone('#3a2a1c'), P.sky[2], k)); c.fillRect(x - h * .012, y - h * .02, h * .024, h * .05); };
  const olive = (x, y, s, k) => { const w = mix(tone('#7a6a52'), P.sky[2], k); for (const a of [-.3, .25]) ribbon(c, path(x, y + s * .05, s * .8, 6, q => a * Math.sin(q * 3), q => s * .2 * (1 - q * .5 + Math.exp(-q * 8))), -1, 1, css(w)); for (const [a, b, m] of [[-.55, -.85, .55], [.55, -.9, .52], [0, -1.15, .62]]) crown(c, x + a * s, y + b * s, s * m, s * m * .62, mix(tone('#5a6a4c', .3), P.sky[2], k), mix(snow ? '#eef3ff' : tone('#c3cca4', .3), P.sky[2], k), r, 46); };
  /* white houses stacked above the bay */
  const wash = mix(tone('#fffaf0'), P.sky[2], .06), shadow = mix(tone('#a9bbdb'), P.sky[2], .06), blue = tone('#2f6fc0');
  for (const [x, y, w, h, dome] of [[.3, .125, .036, .032, 0], [.245, .148, .034, .036, 1], [.2, .118, .04, .034, 0], [.27, .1, .036, .03, 0], [.17, .152, .036, .034, 0], [.222, .092, .046, .036, 0]]) {
    const X = W - H * x, Y = gy - H * y, a = H * w, b = H * h; c.fillStyle = css(wash); c.fillRect(X, Y - b, a, b); c.fillStyle = css(shadow); c.fillRect(X + a * .7, Y - b, a * .3, b); if (snow) { c.fillStyle = '#ffffff'; c.fillRect(X - a * .04, Y - b * 1.08, a * 1.08, b * .14); }
    if (dome) { c.fillStyle = css(blue); c.beginPath(); c.arc(X + a * .42, Y - b, a * .34, Math.PI, 0); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(X + a * .32, Y - b - a * .14, a * .08, 0, TAU); c.fill(); }
    c.fillStyle = css(blue); c.fillRect(X + a * .16, Y - b * .62, a * .13, b * .26); c.fillRect(X + a * .44, Y - b * .5, a * .15, b * .5);
  }
  for (const [x, y, h] of [[.335, .1, .06], [.145, .128, .075], [.12, .13, .06], [.32, .078, .05]]) flame(W - H * x, gy - H * y, H * h, .1);
  /* dry terraces with olives, down to the clearing */
  for (let l = 0; l < 3; l++) {
    const t = l / 2, k = .2 - t * .18, top = x => gy - H * (lerp(.052, -.004, t) + lerp(.03, .05, t) * Math.pow(Math.abs(x - W * .5) / Math.max(W * .5, H * .38), 1.6)) + Math.sin(x / H * 9 + l * 2) * H * .005, col = mix(snow ? '#e6edfb' : tone(['#b9b47c', '#c6b872', '#b3a65a'][l], .3), P.sky[2], k); land(c, W, H, top, mix(col, P.glow, .3), mix(col, tone('#6b6236'), .28), H * .1);
    spread(W, H * .016, r, x => { const s = H * lerp(.005, .013, t) * (.5 + r()), y = top(x) + H * .003; c.fillStyle = css(mix(tone('#8c887e'), P.sky[2], k)); c.beginPath(); c.ellipse(x, y, s * 1.2, s * .7, 0, 0, TAU); c.fill(); c.fillStyle = css(mix(snow ? '#ffffff' : tone('#e9e0cb'), P.sky[2], k)); c.beginPath(); c.ellipse(x - s * .2, y - s * .18, s * .9, s * .46, 0, 0, TAU); c.fill(); });
    spread(W, H * lerp(.05, .06, t), r, x => { const s = H * lerp(.007, .013, t) * (.7 + r() * .6), y = top(x) + H * lerp(.014, .02, t); crown(c, x, y, s * 1.3, s * .8, mix(tone('#55663c', .3), P.sky[2], k), mix(snow ? '#eef3ff' : r() < .3 ? '#b98ad0' : tone('#a5ab62', .3), P.sky[2], k), r, 16); });
    if (l < 2) spread(W, H * .13, r, x => { if (Math.abs(x - W / 2) < H * .1 || r() < .3) return; olive(x, top(x) + H * .008, H * lerp(.026, .04, l), k); });
  }
  for (const [x, h] of [[.02, .3], [.1, .22], [.165, .15], [.985, .26], [.91, .17]]) flame(side(x), gy + H * .012, H * h, .03);
  olive(side(.24), gy + H * .012, H * .05, .02); olive(side(.8), gy + H * .012, H * .055, .02);
}

/** What leans in from the edges, close to the viewer. */
function front(f) {
  grasses(f, [[-.01, 1], [.07, .8, 1], [.93, .85, 1], [1.01, 1.05], [.15, .5, 1], [.84, .5, 1]]);
}

export default { palette, landscape, front };
