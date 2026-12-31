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
    for (const [seed, high, apart, base, haze] of [[5, .47, .42, '#8398b4', .3], [12, .28, .31, '#6f7b8b', .06]]) {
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
      if (l === 1) {
        /* snowmelt gathers in a lake that mirrors the peaks */
        const y = gy - H * .04, w = Math.min(W * .4, H * .34), shore = noise(33), g = c.createLinearGradient(0, y - H * .026, 0, y + H * .03); g.addColorStop(0, css(mix(P.sky[2], '#ffffff', .25))); g.addColorStop(.5, css(mix(tone('#5fb0c0'), P.sky[1], .3))); g.addColorStop(1, css(tone('#2f7f93'))); c.fillStyle = g;
        c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, k = 1 + shore(Math.sin(a) * 2 + 3) * .16; c.lineTo(W / 2 + Math.cos(a) * w * k, y + Math.sin(a) * H * .027 * k); } c.fill();
        for (let i = 0; i < 26; i++) { const f = r() * 2 - 1; c.fillStyle = `rgba(255,255,255,${.2 + r() * .35})`; c.beginPath(); c.ellipse(W / 2 + (r() * 2 - 1) * w * .8 * Math.sqrt(1 - f * f), y + f * H * .02, H * (.006 + r() * .02), H * .0011, 0, 0, TAU); c.fill(); }
      }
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
  },

  /* wood pasture: ancient oaks, a carpet of bluebells and a drystone wall */
  meadow(c, P, W, H, gy) {
    const r = rng(31), tone = toner(P), snow = P.snow, bell = snow ? '#c3cdf2' : P.id === 'golden' ? '#b5793a' : '#6678dc';
    sky(c, P, W, H, gy, [.24, .27]); cloud(c, P, W * .74, H * .2, H * .075, r); cloud(c, P, W * .08, H * .13, H * .045, r, .7); cloud(c, P, W * .5, H * .36, H * .035, r, .5);
    const oak = (x, y, s, k) => {
      const dark = mix(tone('#24492a', .8), P.sky[2], k), light = mix(snow ? '#f2f6ff' : tone('#93b84a', 1), P.sky[2], k * .85), wood = mix(tone('#5a4632'), P.sky[2], k);
      const p = path(x, y + s * .06, s * .8, 8, q => .1 * Math.sin(q * 5 + x), q => s * .24 * (1 - q * .45 + 1.1 * Math.exp(-q * 9))); ribbon(c, p, -1, 1, css(wood)); ribbon(c, p, -.9, -.2, css(mix(wood, light, .3)));
      for (const a of [-1, 1]) ribbon(c, path(p[4].x, p[4].y, s * .75, 6, () => a * .95, q => s * .1 * (1 - q * .6)), -1, 1, css(wood));
      for (const [a, b, m] of [[-.72, -.95, .62], [.74, -.98, .6], [-.3, -1.35, .66], [.34, -1.38, .62], [0, -1.05, .72]]) crown(c, x + a * s, y + b * s, s * m, s * m * .66, dark, light, r, s > H * .05 ? 70 : 30);
    };
    /* rolling hills, then the edge of an old wood */
    for (let l = 0; l < 2; l++) { const n = noise(40 + l), col = mix(tone(['#7fa7a0', '#7ea66a'][l], .5), P.sky[2], [.45, .3][l]); land(c, W, H, x => gy - H * ([.225, .185][l] + .035 * n(x / H * 1.8)), mix(col, P.glow, .25), col, H * .2); }
    const wood = noise(6), edge = x => gy - H * (.135 + .018 * wood(x / H * 2)); spread(W, H * .026, r, x => { const s = H * (.022 + r() * .02); crown(c, x, edge(x), s * 1.15, s, mix(tone('#2f5a3c', .8), P.sky[2], .42), mix(snow ? '#f2f6ff' : tone('#9cbb62', 1), P.sky[2], .38), r, 26); });
    mist(c, W, gy - H * .24, gy - H * .06, P.sky[2], .4);
    for (let l = 0; l < 3; l++) {
      const t = l / 2, col = snow ? mix('#b4c2e6', '#e6edfb', t) : mix(mix(tone('#86a964', .7), P.sky[2], .25), P.near, t * .55), top = x => gy - H * lerp(.115, .004, t) - H * .018 * Math.sin(x / H * lerp(4.2, 3, t) + l * 2.3);
      land(c, W, H, top, mix(col, P.glow, .28), col, H * .14);
      /* bluebells gather in drifts, thicker under the trees */
      const drift = noise(90 + l, 3), n = 900 * W / H * (l + 1.4), z = H * lerp(.0022, .0058, t); for (let i = 0; i < n; i++) { const x = r() * W, d = r(), y = top(x) + d * H * lerp(.055, .05, t) + H * .004; if (drift(x / H * 3.2 + d * 1.3) + .16 < r() * .7 - (l ? .1 : .2)) continue; c.fillStyle = css(mix(mix(bell, P.sky[2], .3 - t * .24), r() < .5 ? '#ffffff' : '#2f3a9a', r() * .32), .9); c.beginPath(); c.ellipse(x, y, z * .75, z * 1.25, 0, 0, TAU); c.fill(); }
      if (l === 0) spread(W, H * .15, r, x => { if (r() < .75) oak(x, top(x) + H * .004, H * (.03 + r() * .012), .3); });
      if (l === 1) {
        /* the wall wanders off with the hill, and has a gap for a gate */
        const at = x => top(x) + H * .02, h = H * .02, wall = mix(tone('#a39c8c'), P.sky[2], .16);
        for (let row = 0; row < 3; row++) for (let x = -H * .02 + (row % 2) * H * .008; x < W + H * .02;) { const w = H * (.011 + r() * .012), y = at(x) - row * h * .34; if (Math.abs(x - W * .5) > H * .12) { c.fillStyle = css(mix(wall, r() < .5 ? '#ffffff' : '#4a463c', r() * .28)); c.beginPath(); c.ellipse(x + w / 2, y, w * .52, h * .21, (r() - .5) * .2, 0, TAU); c.fill(); if (snow && row === 2) { c.fillStyle = '#f4f7ff'; c.beginPath(); c.ellipse(x + w / 2, y - h * .12, w * .5, h * .12, 0, 0, TAU); c.fill(); } } x += w * .94; }
        for (const [x, s] of [[.13, .066], [.87, .075]]) oak(W * x, at(W * x) + H * .006, H * s, .14);
      }
      mist(c, W, gy - H * .2, gy + H * .04, P.sky[2], [.2, .1, 0][l]);
    }
    for (const [x, s] of [[-.02, .12], [1.03, .135]]) oak(W * x, gy + H * .035, H * s, .02);
  },

  /* limestone falling to a blue sea, with olives, a white village and wild cypresses */
  aegean(c, P, W, H, gy) {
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
  },

  /* a lake in the monsoon forest, with an old stone pavilion and tall rain clouds */
  monsoon(c, P, W, H, gy) {
    const r = rng(23), tone = toner(P), snow = P.snow, line = gy - H * .115, side = x => x < .5 ? Math.min(W * x, H * x) : W - Math.min(W * (1 - x), H * (1 - x));
    sky(c, P, W, H, gy, [.3, .3]); cloud(c, P, W * .74, H * .4, H * .15, r, 1.15); cloud(c, P, W * .14, H * .43, H * .11, r, 1); cloud(c, P, W * .5, H * .13, H * .05, r, .6);
    /* flat-topped ghats, one behind the other */
    for (let l = 0; l < 3; l++) { const n = noise(70 + l), col = mix(tone(['#5f8f9c', '#4a8480', '#3c7a5c'][l], .3), P.sky[1], [.5, .34, .2][l]); land(c, W, H, x => gy - H * ([.3, .245, .18][l] + .06 * clamp(n(x / H * 1.7) * 2.4, -1, .5)), mix(col, P.glow, .15), mix(col, P.sky[2], .6), H * .16); mist(c, W, gy - H * .27, gy - H * .06, P.sky[2], .5); }
    /* the far shore: spreading crowns on slim trunks, and a few palms */
    for (let l = 0; l < 2; l++) { const k = [.42, .22][l]; spread(W, H * [.06, .085][l], r, x => { const s = H * [.024, .032][l] * (.75 + r() * .6), y = line + H * .004, h = s * (1.5 + r() * .9); if (r() < .16) { palm(c, x, y, H * (.1 + r() * .04), (r() - .5) * .4, mix(tone('#6b5a44'), P.sky[2], k), mix(tone('#1f5a34', .3), P.sky[2], k), mix(tone('#6fa84a', .4), P.sky[2], k), r); return; }
        ribbon(c, path(x, y, h, 6, q => .16 * Math.sin(q * 4 + x), q => s * .2 * (1 - q * .4)), -1, 1, css(mix(tone('#6b5a44'), P.sky[2], k))); const dark = mix(tone('#1f5232', .5), P.sky[2], k), light = mix(snow ? '#eef3ff' : r() < .14 ? '#f08a4a' : tone('#8fb452', .6), P.sky[2], k * .9); for (const [a, b, m] of [[-.6, 0, .75], [.6, .05, .75], [0, -.28, 1]]) crown(c, x + a * s, y - h + b * s, s * m, s * m * .6, dark, light, r, 30); }); }
    spread(W, H * .022, r, x => { const s = H * (.009 + r() * .01); crown(c, x, line + H * .002, s * 1.7, s, mix(tone('#2c6b34', .5), P.sky[2], .26), mix(snow ? '#eef3ff' : tone('#a3bd5a', .6), P.sky[2], .2), r, 16); });
    /* still water, holding the sky */
    let g = c.createLinearGradient(0, line, 0, gy + H * .03); g.addColorStop(0, css(mix(tone('#3f7a62'), P.sky[2], .3))); g.addColorStop(.25, css(mix(P.sky[2], '#ffffff', .1))); g.addColorStop(1, css(mix(P.sky[1], P.sky[0], .35))); c.fillStyle = g; c.fillRect(0, line, W, H - line);
    for (let i = 0; i < 90 * W / H; i++) { const f = r(), y = line + f * H * .12; c.fillStyle = `rgba(255,255,250,${.1 + r() * .25})`; c.beginPath(); c.ellipse(r() * W, y, H * (.012 + .045 * f) * (.4 + r()), H * .0011, 0, 0, TAU); c.fill(); }
    /* the pavilion: four pillars and three domes on a stepped base, mirrored below */
    const px = W / 2 + Math.min(W * .27, H * .23), py = line + H * .026, u = H * .034, stone = mix(tone('#d9a878'), P.sky[2], .14), dim = mix(tone('#8a5a48'), P.sky[2], .14);
    const pavilion = () => { const box = (x, y, w, h, col) => { c.fillStyle = css(col); c.fillRect(x * u, -(y + h) * u, w * u, h * u); };
      box(-2.1, 0, 4.2, .28, dim); box(-1.85, .28, 3.7, .24, stone); box(-1.45, .52, 2.9, 1.35, mix(dim, '#2a1a1c', .45)); for (const x of [-1.55, -.62, .36, 1.28]) { box(x, .52, .27, 1.35, stone); box(x + .17, .52, .1, 1.35, dim); }
      c.fillStyle = css(stone); for (const x of [-.98, 0, .96]) { c.beginPath(); c.moveTo((x - .36) * u, -1.9 * u); c.lineTo((x - .36) * u, -1.6 * u); c.quadraticCurveTo(x * u, -1.95 * u, (x + .36) * u, -1.6 * u); c.lineTo((x + .36) * u, -1.9 * u); c.fill(); }
      box(-1.9, 1.85, 3.8, .2, stone); box(-1.9, 1.85, 3.8, .07, dim);
      for (const [x, s] of [[-1.35, .5], [1.35, .5], [0, .85]]) { const b = -2.05 * u, q = s * u; c.fillStyle = css(snow ? '#eaf0fc' : stone); c.beginPath(); c.moveTo(x * u - q * .8, b); c.bezierCurveTo(x * u - q * 1.15, b - q * .8, x * u - q * .35, b - q * 1.2, x * u, b - q * 1.6); c.bezierCurveTo(x * u + q * .35, b - q * 1.2, x * u + q * 1.15, b - q * .8, x * u + q * .8, b); c.fill(); c.fillStyle = css(dim, .55); c.beginPath(); c.moveTo(x * u + q * .15, b); c.bezierCurveTo(x * u + q * .6, b - q * .8, x * u + q * .2, b - q * 1.1, x * u, b - q * 1.6); c.bezierCurveTo(x * u + q * .35, b - q * 1.2, x * u + q * 1.15, b - q * .8, x * u + q * .8, b); c.fill(); }
      for (const [x, y] of [[-1.7, 2], [1.6, .4], [.7, 2.05]]) crown(c, x * u, -y * u, u * .34, u * .22, tone('#2f6a34', .5), snow ? '#eef3ff' : tone('#8fbf5a', .6), r, 14); };
    c.save(); c.translate(px, py); c.scale(1, -.5); c.globalAlpha = .3; pavilion(); c.restore(); c.save(); c.translate(px, py); pavilion(); c.restore();
    /* an elephant having a drink */
    c.save(); c.translate(W / 2 - Math.min(W * .27, H * .22), line + H * .02); c.scale(H * .05, H * .05); const hide = mix(tone('#7f8790'), P.sky[2], .22), under = mix(hide, '#2a3040', .35);
    c.fillStyle = css(under); for (const x of [-.5, .12]) c.fillRect(x, -.5, .2, .52); c.fillStyle = css(hide); c.beginPath(); c.moveTo(-.72, 0); c.bezierCurveTo(-.8, -.9, -.5, -1.12, -.1, -1.08); c.bezierCurveTo(.15, -1.1, .3, -1.22, .52, -1.12); c.bezierCurveTo(.82, -1.02, .84, -.72, .86, -.4); c.quadraticCurveTo(.88, -.08, 1.04, .02); c.lineTo(.92, .06); c.quadraticCurveTo(.7, -.1, .7, -.45); c.quadraticCurveTo(.62, -.5, .52, -.5); c.lineTo(.46, 0); c.lineTo(.24, 0); c.lineTo(.2, -.42); c.lineTo(-.4, -.42); c.lineTo(-.46, 0); c.closePath(); c.fill();
    c.fillStyle = css(mix(hide, '#ffffff', .14)); c.beginPath(); c.moveTo(.4, -1.02); c.bezierCurveTo(.12, -1.08, .02, -.8, .16, -.52); c.quadraticCurveTo(.4, -.5, .44, -.72); c.closePath(); c.fill(); c.strokeStyle = '#fffaf0'; c.lineWidth = .06; c.lineCap = 'round'; c.beginPath(); c.moveTo(.7, -.56); c.quadraticCurveTo(.82, -.42, .96, -.5); c.stroke(); c.fillStyle = '#20242c'; c.beginPath(); c.arc(.6, -.86, .035, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = .03; c.beginPath(); c.ellipse(.1, .02, 1.05, .1, 0, 0, TAU); c.stroke(); c.restore();
    /* lotus, larger as it nears the bank */
    spread(W, H * .03, r, x => { const f = .25 + r() * .75, y = line + H * (.03 + .085 * f), s = H * .017 * f; c.fillStyle = css(mix(tone('#3f8a48', .3), P.sky[2], .25 - f * .2)); c.beginPath(); c.ellipse(x, y, s, s * .32, 0, .3, TAU - .15); c.lineTo(x, y); c.fill(); if (r() < .4) for (const a of [-.9, .9, -.45, .45, 0]) { c.fillStyle = css(mix(snow ? '#e8edff' : '#f08ab0', '#ffffff', .2 + Math.abs(a) * .35)); c.beginPath(); c.ellipse(x + a * s * .4, y - s * .42, s * .15, s * .42, a * .7, 0, TAU); c.fill(); } });
    /* near reeds and palms frame the clearing */
    spread(W, H * .011, r, x => { if (Math.abs(x - W / 2) < H * .1 && r() < .7) return; const s = H * (.02 + r() * .035); c.strokeStyle = css(mix(tone('#2f6a30', .6), snow ? '#dfe7fa' : tone('#a9b850', .6), r())); c.lineWidth = H * .0022; for (const a of [-.4, 0, .35]) { c.beginPath(); c.moveTo(x, gy + H * .015); c.quadraticCurveTo(x, gy - s * .5, x + a * s, gy + H * .01 - s); c.stroke(); } });
    const near = [tone('#5a4632'), tone('#123f26', .2), snow ? tone('#c9d8e8') : tone('#79ad42', .4)];
    for (const [x, h, lean] of [[.05, .56, .12], [.97, .62, -.13]]) palm(c, side(x), gy + H * .03, H * h, lean, ...near, r);
    for (const x of [.02, .1, .92, .99]) for (let i = 0; i < 3; i++) { const s = H * (.02 + r() * .016); crown(c, side(x) + (r() - .5) * H * .08, gy + H * .012, s * 1.5, s, near[1], near[2], r, 34); }
  },
};

/** Draws the whole landscape for a place. `gy` is where the ground in front begins. */
export function scenery(c, place, P, W, H, gy) {
  PLACES[place](c, P, W, H, gy);
}
