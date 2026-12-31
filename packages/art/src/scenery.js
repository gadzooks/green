/* The landscape behind each kind of tree. Every place has its own drawing, not just its own colors,
   so two trees never seem to stand in the same spot. Autumn and winter recolor it. */
import { clamp, css, ease, leaf, lerp, mix, path, ribbon, rng, TAU } from "./brush.js";

/** Recolors a natural color for the season. `plant` marks what turns gold in autumn. */
const toner = P => (c, plant = 0) => P.id === 'winter' ? mix(mix(c, '#33477c', .5), '#dfe7fa', plant * .22) : P.id === 'golden' ? mix(c, '#e09a35', .08 + plant * .3) : c;

/** A wavy line with ever smaller waves, from about -1 to 1. */
function noise(seed, octaves = 5) {
  const r = rng(seed), at = Array.from({ length: 64 }, () => r() * 2 - 1);
  const one = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), v = n => at[((n % 64) + 64) % 64]; return lerp(v(i), v(i + 1), u); };
  return x => { let sum = 0, size = .55; for (let o = 0; o < octaves; o++) { sum += one(x * 2 ** o + o * 17) * size; size *= .5; } return sum; };
}
function sky(c, P, W, H, gy, sun) {
  let g = c.createLinearGradient(0, 0, 0, gy); P.sky.forEach((k, i) => g.addColorStop([0, .55, .97][i], css(k))); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (!sun) return;
  const [x, y, size] = [W * sun[0], H * sun[1], Math.max(W, H) * .5];
  g = c.createRadialGradient(x, y, 0, x, y, size); g.addColorStop(0, css(P.glow, .95)); g.addColorStop(.12, css(P.glow, .5)); g.addColorStop(1, css(P.glow, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = css(mix(P.glow, '#ffffff', .6)); c.beginPath(); c.arc(x, y, H * .032, 0, TAU); c.fill();
}
/** A heap of soft puffs, bright on top and shaded below. */
function cloud(c, P, x, y, s, r, tall = 1) {
  const puffs = Array.from({ length: 34 }, () => { const a = r() + r() - 1, up = r() * (1 - a * a) * tall; return { x: x + a * s * 1.8, y: y - up * s, R: s * lerp(.5, .24, Math.abs(a)) * (.6 + r() * .6), up: up / tall }; }).sort((a, b) => b.up - a.up);
  const low = mix(P.sky[1], P.sky[0], .22), high = mix(P.glow, '#ffffff', .75);
  for (const p of puffs) { const col = mix(low, high, clamp(.3 + p.up * 1.1)), g = c.createRadialGradient(p.x - p.R * .3, p.y - p.R * .35, 0, p.x, p.y, p.R); g.addColorStop(0, css(mix(col, high, .6), .85)); g.addColorStop(.55, css(col, .6)); g.addColorStop(1, css(col, 0)); c.fillStyle = g; c.fillRect(p.x - p.R, p.y - p.R, p.R * 2, p.R * 2); }
}
function mist(c, W, y0, y1, col, a) {
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, css(col, 0)); g.addColorStop(.7, css(col, a)); g.addColorStop(1, css(col, a * .6)); c.fillStyle = g; c.fillRect(0, y0, W, y1 - y0);
}
/** Fills everything below `top`, lighter along its crest. */
function land(c, W, H, top, crest, low, depth) {
  let y = H; c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 120; i++) { const at = top(i / 120 * W); y = Math.min(y, at); c.lineTo(i / 120 * W, at); } c.lineTo(W, H); c.closePath();
  const g = c.createLinearGradient(0, y, 0, y + depth); g.addColorStop(0, css(crest)); g.addColorStop(1, css(low)); c.fillStyle = g; c.fill();
}
/** A leafy crown built from dabs, lit from the upper left. */
function crown(c, x, y, rx, ry, dark, light, r, n = 46) {
  c.fillStyle = css(dark); c.beginPath(); c.ellipse(x, y, rx * .86, ry * .82, 0, 0, TAU); c.fill();
  const dabs = Array.from({ length: n }, () => { const a = r() * TAU, d = Math.sqrt(r()); return { x: Math.cos(a) * d, y: Math.sin(a) * d, k: r() }; }).sort((a, b) => b.y - a.y);
  for (const d of dabs) { c.fillStyle = css(mix(dark, light, clamp(.38 - d.y * .45 - d.x * .2 + (d.k - .5) * .3))); c.beginPath(); c.arc(x + d.x * rx, y + d.y * ry, Math.min(rx, ry) * (.16 + .14 * d.k) * (n > 60 ? .62 : 1), 0, TAU); c.fill(); }
}
/** A conifer in ragged tiers, its left side in the sun. */
function fir(c, x, y, h, dark, light, r, snow) {
  const w = h * (.17 + r() * .05), tiers = 9;
  c.fillStyle = css(mix(dark, '#2a1a12', .5)); c.fillRect(x - h * .012, y - h * .1, h * .024, h * .1);
  for (const [side, col] of [[1, dark], [-1, light]]) {
    c.beginPath(); c.moveTo(x, y - h);
    for (let i = 1; i <= tiers; i++) { const t = i / tiers, out = w * Math.pow(t, .85) * (.82 + r() * .3), at = y - h * (1 - t * .93); c.lineTo(x + side * out, at + h * .018); c.lineTo(x + side * out * .5, at - h * .004); }
    c.lineTo(x, y - h * .05); c.closePath(); c.fillStyle = css(col); c.fill();
  }
  if (snow) for (let i = 1; i < tiers; i++) { const t = i / tiers, out = w * Math.pow(t, .85) * .8, at = y - h * (1 - t * .93); c.fillStyle = 'rgba(240,245,255,.75)'; c.beginPath(); c.moveTo(x - out, at + h * .012); c.quadraticCurveTo(x - out * .3, at - h * .03, x + out * .7, at + h * .004); c.quadraticCurveTo(x, at + h * .004, x - out, at + h * .012); c.fill(); }
}
function palm(c, x, y, h, lean, bark, dark, light, r) {
  const p = path(x, y, h, 12, s => lean * (1.3 - s), s => h * .034 * (1 - s * .5 + .7 * Math.exp(-s * 14)));
  ribbon(c, p, -1, 1, css(bark)); ribbon(c, p, -1, -.2, css(mix(bark, light, .35)));
  const e = p[12], n = 15, fine = Math.round(clamp(h / 9, 9, 34));
  for (let i = 0; i < n; i++) {
    const a = lerp(-2.15, 2.15, i / (n - 1)) + (r() - .5) * .22, L = h * (.36 + r() * .1), f = path(e.x, e.y, L, fine, s => a * (.62 + s * .85), () => 1), col = mix(dark, light, clamp(.55 - a * .22 + (r() - .5) * .3));
    c.strokeStyle = css(col); c.lineCap = 'round'; c.lineWidth = Math.max(.6, h * .13 / fine);
    c.beginPath(); f.forEach((q, j) => { if (j < 1) return; const l = L * .24 * Math.sin(Math.PI * (.14 + j / fine * .8)); for (const s of [-1, 1]) { const d = q.a + s * .8; c.moveTo(q.x, q.y); c.lineTo(q.x + Math.sin(d) * l, q.y - Math.cos(d) * l + l * .5); } }); c.stroke();
    c.beginPath(); f.forEach((q, j) => c[j ? 'lineTo' : 'moveTo'](q.x, q.y)); c.stroke();
  }
  c.fillStyle = css(mix(bark, '#8a5a24', .5)); for (const [a, b] of [[-.018, .02], [.02, .024], [0, .04]]) { c.beginPath(); c.arc(e.x + a * h, e.y + b * h, h * .018, 0, TAU); c.fill(); }
}
/** One long tropical leaf, folded along its rib. `angle` is 0 for straight up. */
export function broad(c, x, y, L, angle, dark, light, bend = .7) {
  const at = s => angle * (.55 + s * bend), p = path(x, y, L, 18, at, s => L * .27 * Math.pow(Math.sin(Math.PI * clamp(s * .86 + .1)), .8) * (s < .12 ? s / .12 : 1));
  ribbon(c, p, -1, 0, css(light)); ribbon(c, p, 0, 1, css(dark));
  c.strokeStyle = css(mix(light, '#ffffff', .22), .5); c.lineWidth = Math.max(.6, L * .006); c.beginPath();
  for (let i = 3; i < 18; i++) for (const s of [-1, 1]) { const q = p[i - 1], e = p[Math.min(18, i + 1)]; c.moveTo(q.x, q.y); c.lineTo(e.x + e.nx * e.w * s * .92, e.y + e.ny * e.w * s * .92); } c.stroke();
  c.lineWidth = Math.max(.9, L * .013); c.strokeStyle = css(mix(light, '#fff6c8', .4)); c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q.x, q.y)); c.stroke();
}
function rays(c, P, W, gy, size, r, a) {
  c.save(); c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 7; i++) { const x = W * (.1 + i * .09 + r() * .04), w = size * (.015 + r() * .04), dx = size * (.2 + i * .03), g = c.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, css(P.glow, a)); g.addColorStop(1, css(P.glow, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(x, -5); c.lineTo(x + w, -5); c.lineTo(x + w * 2.6 + dx, gy); c.lineTo(x + dx, gy); c.fill(); }
  c.restore();
}
/** Spreads things evenly over any width, a little out of line. */
const spread = (W, step, r, each) => { const n = Math.ceil(W / step); for (let i = 0; i < n; i++) each((i + .5 + (r() - .5) * .8) / n * W, i); };

const PLACES = {
  /* granite peaks over a conifer valley, between the trunks of older sequoias */
  sierra(c, P, W, H, gy) {
    const r = rng(42), tone = toner(P), snow = P.snow, autumn = P.id === 'golden';
    sky(c, P, W, H, gy, [.24, .17]); cloud(c, P, W * .76, H * .19, H * .06, r, .7); cloud(c, P, W * .42, H * .1, H * .035, r, .5);
    for (const [seed, high, apart, base, haze] of [[5, .3, .34, '#8398b4', .3], [12, .19, .27, '#6f7b8b', .06]]) {
      const n = noise(seed, 6), pr = rng(seed), peaks = Array.from({ length: Math.ceil(W / H / apart) + 4 }, (_, i) => ({ x: (i - 1.5 + pr() * .5) * apart * H, h: high * (.62 + pr() * .38), l: .75 + pr() * .5, r: .9 + pr() * .8 }));
      const over = x => { let best = null, h = 0; for (const p of peaks) { const d = (x - p.x) / H, at = p.h - (d < 0 ? -d * p.l : d * p.r); if (!best || at > h) { best = p; h = at; } } return { p: best, h }; };
      const jag = x => n(x / H * 9) * .03 + n(x / H * 31 + 5) * .012, top = x => gy - H * (.1 + Math.max(.03, over(x).h) + jag(x)), lit = tone(mix(base, '#fff0d8', .7)), dark = tone(mix(base, '#26344f', .62));
      land(c, W, H, top, mix(mix(dark, lit, .5), P.sky[2], haze), mix(mix(dark, lit, .5), P.sky[2], haze + .25), H * .3);
      /* sunlit faces to the left of each summit, blue ones to the right, with gullies and snow between ribs of rock */
      c.save(); c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 2; x += Math.max(1, H / 400)) c.lineTo(x, top(x)); c.lineTo(W, H); c.clip();
      for (let row = 0; row < 50; row++) { const f = row / 50, size = H * .0105; for (let at = -size; at < W + size; at += size * .8) {
        const x = at + (pr() - .5) * size * 1.6, { p, h } = over(x), y = gy - H * (.1 + Math.max(.03, h)) + (f + (pr() - .5) * .03) * H * (h + .1), ridge = p.x + (n(f * 6 + p.x) * .05 + f * .05) * H, side = ease(-.02, .02, (x - ridge) / H + n(x / H * 14 + f * 9) * .03), rib = n(x / H * 26 + f * 7) * .55;
        c.fillStyle = css(mix(mix(lit, dark, clamp(side * .8 + .1 + rib)), P.sky[2], haze + f * .22), .7); const lean = (x < ridge ? -1 : 1) * size * 1.1; c.beginPath(); c.moveTo(x, y - size * 1.6); c.lineTo(x + size * .9 + lean * .3, y - size * .2); c.lineTo(x + size * .7 + lean, y + size * 2.4); c.lineTo(x - size * .4 + lean * .6, y + size * .9); c.fill();
        const cold = ((gy - y) / H - (snow ? .14 : .26)) / .1 + n(x / H * 30 + f * 15) * 1.1; if (cold > .15) { c.fillStyle = css(mix('#ffffff', tone('#9fb4d6'), side * .75), clamp(cold) * (.95 - haze * .5)); c.beginPath(); c.moveTo(x, y - size * 1.4); c.lineTo(x + size + lean * .3, y - size * .2); c.lineTo(x + size * .5 + lean * .8, y + size * 1.6); c.lineTo(x - size * .3 + lean * .5, y + size * .5); c.fill(); } } }
      c.restore(); mist(c, W, gy - H * .2, gy, P.sky[2], .45);
    }
    for (let l = 0; l < 4; l++) {
      const t = l / 3, n = noise(60 + l), top = x => gy - H * lerp(.115, -.012, t) + n(x / H * 1.6) * H * .035, dark = mix(tone('#17382b', .5), P.sky[2], lerp(.52, .02, t)), light = mix(tone('#4f7a48', .7), P.sky[2], lerp(.45, .02, t));
      land(c, W, H, top, mix(dark, light, .4), dark, H * .12);
      spread(W, H * lerp(.017, .06, t), r, x => {
        if (l > 1 && Math.abs(x - W / 2) < H * lerp(.1, .24, t - .3)) return; const h = H * lerp(.055, .24, t * t) * (.65 + r() * .7);
        if (autumn && r() < .36) { c.strokeStyle = css(mix('#efe6d2', P.sky[2], .3)); c.lineWidth = h * .035; c.beginPath(); c.moveTo(x, top(x)); c.lineTo(x, top(x) - h * .5); c.stroke(); crown(c, x, top(x) - h * .52, h * .17, h * .3, mix('#b8741c', P.sky[2], .4 - t * .4), mix('#ffd34a', P.sky[2], .3 - t * .3), r, 26); }
        else fir(c, x, top(x) + H * .006, h, dark, light, r, snow && l > 0);
      });
      mist(c, W, gy - H * .16, gy + H * .02, P.sky[2], [.5, .34, .2, .06][l]);
    }
    /* the elders, too tall for the picture */
    for (const [x, w, k] of [[.165, .042, .5], [.86, .048, .42], [.02, .105, 0], [.985, .125, .05]]) {
      const X = x < .5 ? Math.min(W * x, H * x) : W - Math.min(W * (1 - x), H * (1 - x)), base = gy + H * .03, col = mix(tone('#8d4024'), P.sky[2], k), p = path(X, base, base + H * .1, 16, s => (x - .5) * .03 * Math.sin(s * 5), s => H * w * (1 - s * .24 + 1.1 * Math.exp(-s * 15)));
      ribbon(c, p, -1, 1, css(mix(col, '#2a0e0a', .32))); ribbon(c, p, -1, .3, css(col)); ribbon(c, p, -.95, -.45, css(mix(col, '#f0a873', .45)));
      for (let i = 0; i < 26; i++) { const f = r() * 1.86 - .93, s = r() * 11 | 0; ribbon(c, p.slice(s, s + 3 + (r() * 4 | 0)), f, f + .05, css(r() < .6 ? mix(col, '#2a0e0a', .55) : mix(col, '#f2b98a', .4), .55 * (1 - k))); }
      for (let i = 0; i < 15; i++) { const s = H * (.02 + r() * .022); crown(c, X + (r() - .5) * H * w * 3.4, H * (.01 + r() * .14) * (1 - k * .4), s * 1.9, s, mix(tone('#17382b', .4), P.sky[2], k * .8), mix(snow ? '#e8eefc' : tone('#6f9a4e', .5), P.sky[2], k * .8), r, 24); }
    }
    rays(c, P, W, gy, H, r, .13);
  },

  /* wet green walls, a waterfall in the mist, and vines from a canopy overhead */
  rainforest(c, P, W, H, gy) {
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
      const t = l / 2, n = noise(20 + l), top = x => { const d = Math.abs(x - W / 2) / (W / 2); return gy - H * (lerp(.06, .0, t) + Math.pow(d, 2) * lerp(.16, .2, t)) + n(x / H * 2.6) * H * .03; }, k = lerp(.5, .04, t);
      /* emergent trees on slim pale trunks, then the crowns below them */
      spread(W, H * lerp(.12, .2, t), r, x => { if (Math.abs(x - W / 2) < H * lerp(.05, .24, t) || (l < 2 && Math.abs(x - fx) < H * .045)) return; const h = H * lerp(.2, .34, t) * (.7 + r() * .5), y = top(x), lean = (r() - .5) * .16;
        if (r() < .34) { palm(c, x, y + H * .02, h * .8, lean * 2, mix(tone('#5c5140'), fog, k), mix(deep, fog, k), mix(green(l + 1), fog, k * .8), r); return; }
        const p = path(x, y + H * .03, h, 10, s => lean * Math.sin(s * 4), s => H * lerp(.007, .017, t) * (1 - s * .4 + 1.6 * Math.exp(-s * 12))); ribbon(c, p, -1, 1, css(mix(tone('#7d7565'), fog, k))); ribbon(c, p, 0, 1, css(mix(tone('#3b3830'), fog, k), .6));
        for (const [a, b, s] of [[-.6, .03, .7], [.62, .02, .75], [0, -.02, 1]]) crown(c, p[10].x + a * h * .22, p[10].y + b * h, h * .2 * s, h * .085 * s, mix(deep, fog, k), mix(snow ? '#eaf1ff' : green(l), fog, k * .7), r, l ? 100 : 40); });
      land(c, W, H, top, mix(deep, fog, k), mix(deep, fog, k), H * .2);
      spread(W, H * lerp(.04, .075, t), r, x => { const s = H * lerp(.03, .055, t) * (.7 + r() * .6); crown(c, x, top(x), s * 1.25, s, mix(deep, fog, k), mix(snow ? '#eaf1ff' : green(l + 1), fog, k * .7), r, l ? 130 : 40); });
      mist(c, W, gy - H * .3, gy + H * .03, fog, [.62, .42, .1][l]);
    }
    /* near trunks, and the canopy they hold up */
    for (const [x, w] of [[.015, .085], [.99, .1]]) { const X = W * x, p = path(X, gy + H * .03, gy + H * .1, 16, s => (x < .5 ? .05 : -.05) * Math.sin(s * 4), s => H * w * (1 - s * .4 + 1.5 * Math.exp(-s * 9))), col = tone('#3a3128'); ribbon(c, p, -1, 1, css(col)); ribbon(c, p, -.9, -.1, css(mix(col, green(1), .4))); for (let i = 0; i < 26; i++) { const q = p[r() * 12 | 0], f = r() * 1.7 - .85; crown(c, q.x + q.w * f, q.y - r() * H * .05, H * .013, H * .009, deep, snow ? '#eaf1ff' : green(1), r, 8); } }
    const shade = x => Math.pow(Math.abs(x / W - .46) * 2, 1.5) * H * .19 + H * .018;
    for (let i = 0; i < 15; i++) { const x = (i + r()) / 15 * W, L = H * (.08 + .3 * r()) * (.35 + Math.abs(x / W - .5) * 1.3), p = path(x, shade(x) * .5, -L, 14, s => Math.sin(s * 3 + i) * .13, () => Math.max(.8, H * .0035)); ribbon(c, p, -1, 1, css(mix(deep, green(2), .3))); p.forEach((q, j) => { if (j > 2 && r() < .75) leaf(c, q.x, q.y, Math.PI / 2 + (j % 2 ? .8 : -.8), H * .017, mix(deep, green(1), .4 + r() * .5)); }); }
    for (let i = 0; i < 420 * Math.max(1, W / H); i++) { const x = r() * W, y = Math.pow(r(), .8) * shade(x); leaf(c, x, y, Math.PI / 2 + (r() - .5) * 2.2, H * (.022 + r() * .022), mix(deep, snow && r() < .4 ? '#eaf1ff' : green(1 + (r() * 2 | 0)), .12 + r() * .55 * (y / shade(x)))); }
    rays(c, P, W, gy, Math.max(W, H * 1.1), r, .3);
  },

  /* open pasture with hedgerows and round trees */
  meadow(c, P, W, H, gy) {
    const r = rng(31), tone = toner(P), snow = P.snow;
    sky(c, P, W, H, gy, [.24, .27]); cloud(c, P, W * .74, H * .2, H * .075, r); cloud(c, P, W * .08, H * .13, H * .045, r, .7); cloud(c, P, W * .5, H * .38, H * .035, r, .5);
    for (let l = 0; l < 5; l++) {
      const t = l / 4, col = snow ? mix('#a9b9e0', '#e6edfb', t) : mix(P.far, P.near, t), ph = r() * 9, top = x => gy - H * lerp(.22, .012, t) - H * lerp(.045, .03, t) * Math.sin(x / H * lerp(3.6, 2.6, t) + ph) - H * .01 * Math.sin(x / H * 9 + ph * 2);
      land(c, W, H, top, mix(col, P.glow, .3), mix(col, snow ? '#8b9dcb' : P.near, .3), H * .16);
      if (l > 1) { c.save(); c.strokeStyle = css(mix(col, snow ? '#7186ba' : P.near, .5), .55); for (let i = 0; i < 260 * W / H; i++) { const x = r() * W, y = top(x) + r() * H * .13, s = H * .004 * l; c.lineWidth = H * .0012; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * s, y - s); c.stroke(); } c.restore(); }
      spread(W, H * lerp(.05, .13, t), r, x => { if (l > 2 && Math.abs(x - W / 2) < H * .17) return; if (r() < .35) return; const s = H * lerp(.012, .05, t) * (.7 + r() * .7), dark = mix(tone('#27502c', .8), P.sky[2], .55 - t * .5), light = mix(snow ? '#f2f6ff' : tone('#86ae45', 1), P.sky[2], .45 - t * .4);
        c.fillStyle = css(mix(tone('#4a3a28'), P.sky[2], .5 - t * .5)); c.fillRect(x - s * .1, top(x) - s * .6, s * .2, s * .75); crown(c, x, top(x) - s * 1.15, s * 1.05, s * .85, dark, light, r, 40); });
      mist(c, W, gy - H * .3, gy + H * .06, P.sky[2], .2 * (1 - t));
    }
  },

  /* wheat, vines and a white road up to a farmhouse */
  hills(c, P, W, H, gy) {
    const r = rng(8), tone = toner(P), snow = P.snow, X = x => W / 2 + (x - .5) * Math.max(W, H * .8);
    sky(c, P, W, H, gy, [.2, .33]);
    for (const [x, y, s] of [[.8, .13, .5], [.2, .09, .34], [.6, .25, .3]]) for (let i = 0; i < 7; i++) { c.fillStyle = css(mix(P.glow, '#ffffff', .4), .11); c.beginPath(); c.ellipse(X(x) + (r() - .5) * H * s * .5, H * y + (i - 3) * H * .007, H * s * (.12 + r() * .24), H * .0055, -.04, 0, TAU); c.fill(); }
    const far = noise(4); land(c, W, H, x => gy - H * .235 - H * .05 * far(x / H * 1.5), mix(tone('#7f93b5'), P.sky[1], .45), mix(tone('#a7a3b4'), P.sky[2], .6), H * .14);
    land(c, W, H, x => gy - H * .19 - H * .035 * far(x / H * 2 + 9), mix(tone('#7e9280', .3), P.sky[2], .4), mix(tone('#a9a878', .3), P.sky[2], .55), H * .12); mist(c, W, gy - H * .27, gy - H * .05, P.sky[2], .55);
    const flame = (x, y, h, k = 0) => { for (const [f, col] of [[1, mix(tone('#1c3424'), P.sky[2], k)], [-1, mix(snow ? '#cdd9f2' : tone('#4d6b3a'), P.sky[2], k)]]) { c.fillStyle = css(col); c.beginPath(); c.moveTo(x, y - h); c.bezierCurveTo(x + f * h * .13, y - h * .62, x + f * h * .12, y - h * .1, x, y); c.closePath(); c.fill(); } c.fillStyle = css(mix(tone('#3a2a1c'), P.sky[2], k)); c.fillRect(x - h * .012, y - h * .02, h * .024, h * .05); };
    /* each hill is a patchwork of fields that follow its slope */
    const tops = [x => gy - H * (.135 + .055 * Math.cos((x - X(.77)) / H * 3.1)), x => gy - H * (.075 + .055 * Math.cos((x - X(.14)) / H * 3.4)), x => gy - H * (.018 + .03 * Math.cos((x - X(.98)) / H * 3))];
    const fields = [['#d9b865', '#a8b05a', '#e6cf8c'], ['#8fa04a', '#dcb452', '#b59a4a'], ['#c9a03e', '#93994a', '#d8b558']];
    tops.forEach((top, l) => {
      const k = [.36, .18, .03][l], paint = f => mix(snow ? mix(f, '#e6edfb', .7) : tone(f, .5), P.sky[2], k); land(c, W, H, top, mix(paint(fields[l][0]), P.glow, .25), mix(paint(fields[l][0]), tone('#5c5526'), .35), H * .19);
      c.save(); c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 90; i++) c.lineTo(i / 90 * W, top(i / 90 * W)); c.lineTo(W, H); c.clip();
      for (let i = -4; i < 9; i++) { const w = H * .24, x = W / 2 + (i - 2) * w + l * H * .07, col = paint(fields[l][((i % 3) + 3) % 3]), edge = (u, d) => x + u * w + (x + u * w - W / 2) * d * .6, y0 = u => top(x + u * w);
        const vines = ((i % 3) + 3) % 3 === 1; c.fillStyle = css(col, .8); c.beginPath(); c.moveTo(edge(0, 0), y0(0)); for (let u = 0; u <= 1.01; u += .1) c.lineTo(edge(u, 0), y0(u)); c.lineTo(edge(1, 1), gy + H * .12); c.lineTo(edge(0, 1), gy + H * .12); c.fill();
        c.strokeStyle = css(vines ? mix(tone('#46602a', .6), P.sky[2], k) : mix(col, tone('#7b6424'), .45), vines ? .75 : .3); c.lineWidth = H * (vines ? .0042 : .002) * (1 + l * .5); if (vines) c.setLineDash([H * .007 * (1 + l * .4), H * .004]);
        for (let u = .05; u < 1; u += vines ? .1 : .07) { c.beginPath(); c.moveTo(edge(u, 0), y0(u)); c.quadraticCurveTo(edge(u, .3), lerp(y0(u), gy + H * .12, .4), edge(u, 1), gy + H * .12); c.stroke(); } c.setLineDash([]); }
      /* the shaded side of the hill */
      const g = c.createLinearGradient(X(.1), 0, X(.95), 0); g.addColorStop(0, css(P.glow, .16)); g.addColorStop(.5, css(P.glow, 0)); g.addColorStop(1, css(tone('#4a3a2a'), .24)); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
      if (l === 0) {
        /* the road winds down from the farmhouse, with cypresses beside it */
        const hx = X(.79), hy = top(hx) + H * .004, road = Array.from({ length: 25 }, (_, i) => { const s = i / 24; return { x: hx - H * .01 + Math.sin(s * 7.4) * H * (.03 + .075 * s) - s * H * .02, y: hy + s * H * .15, w: H * (.003 + .009 * s) }; });
        c.fillStyle = css(mix(snow ? '#f4f7ff' : tone('#f3e6c6'), P.sky[2], .1)); c.beginPath(); road.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q.x - q.w, q.y)); [...road].reverse().forEach(q => c.lineTo(q.x + q.w, q.y)); c.fill();
        for (let i = 2; i < 17; i += 2) flame(road[i].x + road[i].w + H * .009, road[i].y, H * (.032 + i * .0022), .3 - i * .012);
        const u = H * .026, wall = mix(tone('#e9c795'), P.sky[2], .16), roof = snow ? [232, 239, 252] : mix(tone('#b5532f'), P.sky[2], .16);
        for (const [x, w, h] of [[-1.05, 1.5, .95], [.35, 1.15, 1.6]]) { const [a, y] = [hx + x * u, hy - h * u]; c.fillStyle = css(wall); c.fillRect(a, y, w * u, h * u + u * .3); c.fillStyle = css(mix(wall, tone('#7a4a30'), .3)); c.fillRect(a + w * u * .66, y, w * u * .34, h * u + u * .3); c.fillStyle = css(roof); c.beginPath(); c.moveTo(a - u * .12, y); c.lineTo(a + w * u * .5, y - u * .45); c.lineTo(a + w * u + u * .12, y); c.fill(); c.fillStyle = css(tone('#4a3226'), .85); for (const f of [.18, .5]) c.fillRect(a + w * u * f, y + u * .3, u * .15, u * .24); }
        for (const [x, h] of [[-1.7, .068], [-1.35, .082], [1.75, .088], [2.1, .07], [2.45, .055]]) flame(hx + x * u, hy + H * .004, H * h, .18);
      }
      if (l === 1) for (const [x, h] of [[.02, .12], [.065, .15], [.11, .135], [.155, .11], [.2, .09]]) flame(X(x), top(X(x)) + H * .006, H * h, .1);
      if (l > 0) spread(W, H * .16, r, x => { if (Math.abs(x - W / 2) < H * .15 || r() < .45) return; const s = H * .021 * l * (.8 + r() * .5), y = top(x) + H * .02; c.fillStyle = css(tone('#5a4a38')); c.fillRect(x - s * .1, y - s * .7, s * .2, s * .75); crown(c, x, y - s * 1.05, s, s * .66, mix(tone('#5a6a48', .3), P.sky[2], k), mix(snow ? '#eef3ff' : tone('#b4bf90', .3), P.sky[2], k), r, 30); });
      mist(c, W, gy - H * .24, gy + H * .02, P.sky[2], [.3, .15, 0][l]);
    });
  },

  /* flooded rice terraces under tall rain clouds, between coconut palms */
  monsoon(c, P, W, H, gy) {
    const r = rng(23), tone = toner(P), snow = P.snow;
    sky(c, P, W, H, gy, [.3, .3]); cloud(c, P, W * .74, H * .4, H * .15, r, 1.15); cloud(c, P, W * .14, H * .43, H * .11, r, 1); cloud(c, P, W * .5, H * .13, H * .05, r, .6);
    /* flat-topped ghats, one behind the other */
    for (let l = 0; l < 3; l++) { const n = noise(70 + l), col = mix(tone(['#5f8f9c', '#4a8480', '#3c7a5c'][l], .3), P.sky[1], [.5, .34, .2][l]); land(c, W, H, x => gy - H * ([.27, .22, .165][l] + .055 * clamp(n(x / H * 1.7) * 2.4, -1, .5)), mix(col, P.glow, .15), mix(col, P.sky[2], .6), H * .16); mist(c, W, gy - H * .27, gy - H * .06, P.sky[2], .5); }
    const lush = mix(tone('#2c6b34', .5), P.sky[2], .3); spread(W, H * .035, r, x => { const s = H * (.014 + r() * .014); crown(c, x, gy - H * .128, s * 1.5, s, lush, mix(snow ? '#eef3ff' : tone('#8fbf5a', .6), P.sky[2], .25), r, 20); });
    spread(W, H * .1, r, x => { if (Math.abs(x - W / 2) > H * .1) palm(c, x, gy - H * .118, H * (.09 + r() * .05), (r() - .5) * .4, mix(tone('#6b5a44'), P.sky[2], .35), mix(tone('#1f5a34', .3), P.sky[2], .3), mix(tone('#6fa84a', .4), P.sky[2], .25), r); });
    /* terraces step down toward the tree, each a mirror for the sky */
    const steps = 6; for (let l = 0; l < steps; l++) {
      const t = l / (steps - 1), y = gy - H * .122 + H * .145 * Math.pow(t, 1.25), edge = x => y + Math.sin(x / H * lerp(7, 3.6, t) + l * 2.1) * H * lerp(.004, .012, t) + Math.sin(x / H * 13 + l) * H * .002, bank = H * lerp(.004, .011, t), deepth = H * lerp(.014, .05, t);
      const shape = (dy, col) => { c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 90; i++) c.lineTo(i / 90 * W, edge(i / 90 * W) + dy); c.lineTo(W, H); c.fillStyle = col; c.fill(); };
      shape(0, css(mix(snow ? '#e8effd' : tone('#7fae3e', .5), P.sky[2], .28 - t * .26))); shape(bank * .55, css(mix(tone('#3a4a26', .2), P.sky[2], .3 - t * .28)));
      const g = c.createLinearGradient(0, y, 0, y + deepth); g.addColorStop(0, css(mix(P.sky[2], '#ffffff', .15))); g.addColorStop(1, css(mix(P.sky[1], P.sky[0], .25))); shape(bank, g);
      /* rice in rows, with the water showing between */
      const rice = snow ? tone('#9fb39a') : tone('#5f9a34', .7); spread(W, H * lerp(.008, .019, t), r, x => { for (let k = 0; k < 2; k++) { const s = H * lerp(.006, .021, t) * (.7 + r() * .6), Y = edge(x) + bank + deepth * (.2 + k * .42 + r() * .12); c.strokeStyle = css(mix(rice, k ? P.sky[2] : '#143a1c', .2 * r() + .08), .95); c.lineWidth = Math.max(.6, H * .0016 * (1 + t)); if (r() < .18) continue; c.beginPath(); for (const a of [-.55, -.2, .15, .5]) { c.moveTo(x, Y); c.lineTo(x + a * s, Y - s); } c.stroke(); } });
    }
    /* near palms frame the clearing */
    const near = [tone('#5a4632'), tone('#123f26', .2), snow ? tone('#c9d8e8') : tone('#79ad42', .4)];
    const side = x => x < .5 ? Math.min(W * x, H * x) : W - Math.min(W * (1 - x), H * (1 - x)); for (const [x, h, lean] of [[.14, .4, -.16], [.05, .56, .12], [.88, .46, .17], [.97, .62, -.13]]) palm(c, side(x), gy + H * .03, H * h, lean, ...near, r);
    for (const x of [.02, .1, .92, .99]) for (let i = 0; i < 3; i++) { const s = H * (.02 + r() * .016); crown(c, side(x) + (r() - .5) * H * .08, gy + H * .012, s * 1.5, s, near[1], near[2], r, 34); }
  },
};

/** Draws the whole landscape for a place. `gy` is where the ground in front begins. */
export function scenery(c, place, P, W, H, gy) {
  PLACES[place](c, P, W, H, gy);
}
