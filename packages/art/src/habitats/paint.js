/* Tools for painting a landscape: sky, clouds, hills, water light and plants. Every habitat uses them. */
import { clamp, css, ease, leaf, lerp, mix, path, ribbon, rng, TAU } from "../brush.js";

/** Recolors a natural color for the season. `plant` marks what turns gold in autumn. */
export const toner = P => (c, plant = 0) => P.id === 'winter' ? mix(mix(c, '#33477c', .5), '#dfe7fa', plant * .22) : P.id === 'golden' ? mix(c, '#e09a35', .08 + plant * .3) : c;

/** A wavy line with ever smaller waves, from about -1 to 1. */
export function noise(seed, octaves = 5) {
  const r = rng(seed), at = Array.from({ length: 64 }, () => r() * 2 - 1);
  const one = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), v = n => at[((n % 64) + 64) % 64]; return lerp(v(i), v(i + 1), u); };
  return x => { let sum = 0, size = .55; for (let o = 0; o < octaves; o++) { sum += one(x * 2 ** o + o * 17) * size; size *= .5; } return sum; };
}
export function sky(c, P, W, H, gy, sun) {
  let g = c.createLinearGradient(0, 0, 0, gy); P.sky.forEach((k, i) => g.addColorStop([0, .55, .97][i], css(k))); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (!sun) return;
  const [x, y, size] = [W * sun[0], H * sun[1], Math.max(W, H) * .5];
  g = c.createRadialGradient(x, y, 0, x, y, size); g.addColorStop(0, css(P.glow, .95)); g.addColorStop(.12, css(P.glow, .5)); g.addColorStop(1, css(P.glow, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = css(mix(P.glow, '#ffffff', .6)); c.beginPath(); c.arc(x, y, H * .032, 0, TAU); c.fill();
}
/** A heap of soft puffs, bright on top and shaded below. */
export function cloud(c, P, x, y, s, r, tall = 1) {
  const puffs = Array.from({ length: 34 }, () => { const a = r() + r() - 1, up = r() * (1 - a * a) * tall; return { x: x + a * s * 1.8, y: y - up * s, R: s * lerp(.5, .24, Math.abs(a)) * (.6 + r() * .6), up: up / tall }; }).sort((a, b) => b.up - a.up);
  const low = mix(P.sky[1], P.sky[0], .22), high = mix(P.glow, '#ffffff', .75);
  for (const p of puffs) { const col = mix(low, high, clamp(.3 + p.up * 1.1)), g = c.createRadialGradient(p.x - p.R * .3, p.y - p.R * .35, 0, p.x, p.y, p.R); g.addColorStop(0, css(mix(col, high, .6), .85)); g.addColorStop(.55, css(col, .6)); g.addColorStop(1, css(col, 0)); c.fillStyle = g; c.fillRect(p.x - p.R, p.y - p.R, p.R * 2, p.R * 2); }
}
export function mist(c, W, y0, y1, col, a) {
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, css(col, 0)); g.addColorStop(.7, css(col, a)); g.addColorStop(1, css(col, a * .6)); c.fillStyle = g; c.fillRect(0, y0, W, y1 - y0);
}
/** Fills everything below `top`, lighter along its crest. */
export function land(c, W, H, top, crest, low, depth) {
  let y = H; c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 120; i++) { const at = top(i / 120 * W); y = Math.min(y, at); c.lineTo(i / 120 * W, at); } c.lineTo(W, H); c.closePath();
  const g = c.createLinearGradient(0, y, 0, y + depth); g.addColorStop(0, css(crest)); g.addColorStop(1, css(low)); c.fillStyle = g; c.fill();
}
/** A leafy crown built from dabs, lit from the upper left. */
export function crown(c, x, y, rx, ry, dark, light, r, n = 46) {
  c.fillStyle = css(dark); c.beginPath(); c.ellipse(x, y, rx * .86, ry * .82, 0, 0, TAU); c.fill();
  const dabs = Array.from({ length: n }, () => { const a = r() * TAU, d = Math.sqrt(r()); return { x: Math.cos(a) * d, y: Math.sin(a) * d, k: r() }; }).sort((a, b) => b.y - a.y);
  for (const d of dabs) { c.fillStyle = css(mix(dark, light, clamp(.38 - d.y * .45 - d.x * .2 + (d.k - .5) * .3))); c.beginPath(); c.arc(x + d.x * rx, y + d.y * ry, Math.min(rx, ry) * (.16 + .14 * d.k) * (n > 60 ? .62 : 1), 0, TAU); c.fill(); }
}
/** A conifer in ragged tiers, its left side in the sun. */
export function fir(c, x, y, h, dark, light, r, snow) {
  const w = h * (.17 + r() * .05), tiers = 9;
  c.fillStyle = css(mix(dark, '#2a1a12', .5)); c.fillRect(x - h * .012, y - h * .1, h * .024, h * .1);
  for (const [side, col] of [[1, dark], [-1, light]]) {
    c.beginPath(); c.moveTo(x, y - h);
    for (let i = 1; i <= tiers; i++) { const t = i / tiers, out = w * Math.pow(t, .85) * (.82 + r() * .3), at = y - h * (1 - t * .93); c.lineTo(x + side * out, at + h * .018); c.lineTo(x + side * out * .5, at - h * .004); }
    c.lineTo(x, y - h * .05); c.closePath(); c.fillStyle = css(col); c.fill();
  }
  if (snow) for (let i = 1; i < tiers; i++) { const t = i / tiers, out = w * Math.pow(t, .85) * .8, at = y - h * (1 - t * .93); c.fillStyle = 'rgba(240,245,255,.75)'; c.beginPath(); c.moveTo(x - out, at + h * .012); c.quadraticCurveTo(x - out * .3, at - h * .03, x + out * .7, at + h * .004); c.quadraticCurveTo(x, at + h * .004, x - out, at + h * .012); c.fill(); }
}
export function palm(c, x, y, h, lean, bark, dark, light, r) {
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
export function rays(c, P, W, gy, size, r, a) {
  c.save(); c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 7; i++) { const x = W * (.1 + i * .09 + r() * .04), w = size * (.015 + r() * .04), dx = size * (.2 + i * .03), g = c.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, css(P.glow, a)); g.addColorStop(1, css(P.glow, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(x, -5); c.lineTo(x + w, -5); c.lineTo(x + w * 2.6 + dx, gy); c.lineTo(x + dx, gy); c.fill(); }
  c.restore();
}
/** Spreads things evenly over any width, a little out of line. */
export const spread = (W, step, r, each) => { const n = Math.ceil(W / step); for (let i = 0; i < n; i++) each((i + .5 + (r() - .5) * .8) / n * W, i); };
