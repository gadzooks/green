/* Plants for the foreground, up close. */
import { css, leaf, lerp, mix, path, ramp, ribbon, TAU } from "../brush.js";
import { broad } from "./paint.js";

export function fern(c, x, y, s, cols, r, n = 9) {
  for (let k = 0; k < n; k++) {
    const lean = lerp(-1.25, 1.25, n < 2 ? .5 : k / (n - 1)) + (r() - .5) * .2, L = s * (.75 + r() * .35), col = ramp(cols, .25 + r() * .7);
    const p = path(x, y, L, 13, q => lean * (.35 + q * 1.15), q => s * .03 * (1 - q));
    ribbon(c, p, -1, 1, css(col));
    p.forEach((q, i) => { if (i < 2) return; const f = i / 13, l = s * .24 * Math.sin(Math.PI * Math.min(1, f * .85 + .15)) + s * .015;
      for (const sd of [-1, 1]) leaf(c, q.x, q.y, q.a - Math.PI / 2 + sd * 1.15, l, mix(col, sd < 0 ? cols[1] : cols[0], .25)); });
  }
}

/* grasses with flower heads, for the open landscapes */
export function tuft(c, x, y, s, cols, r, flowers, n = 13) {
  for (let i = 0; i < n; i++) { const a = lerp(-.75, .75, r()), L = s * (.45 + r() * .6), p = path(x + (r() - .5) * s * .35, y, L, 7, q => a * (.4 + q), q => s * .035 * (1 - q) + .4); ribbon(c, p, -1, 1, css(ramp(cols, r())));
    if (flowers && r() < .5) { const e = p[7], k = r() < .5 ? 0 : 1, q = s * .06; c.fillStyle = css(flowers[k]); if (k && ['#8a6ac8', '#6f7fe0'].includes(flowers[1])) for (let m = 0; m < 5; m++) { c.beginPath(); c.arc(e.x, e.y + m * q * .9, q * (.4 + m * .1), 0, TAU); c.fill(); } else { for (let m = 0; m < 5; m++) { c.beginPath(); c.arc(e.x + Math.cos(m * 1.257) * q * .7, e.y + Math.sin(m * 1.257) * q * .55, q * .6, 0, TAU); c.fill(); } c.fillStyle = 'rgba(60,30,10,.55)'; c.beginPath(); c.arc(e.x, e.y, q * .35, 0, TAU); c.fill(); } } }
}

/* Rows of plants for a habitat's `front`, each as [x, y, size, ...] in fractions of the picture. Grass always stands on the lower edge. */
export const tropical = ({ c, P, W, H, r, s }, list) => { for (const [x, y, k, a] of list) broad(c, W / 2 + (x - .5) * W, H * y, s * k, a, mix(P.fern[0], '#000000', .12), mix(P.fern[0], P.fern[1], .75 + r() * .25)); };
export const grasses = ({ c, P, W, H, r, s }, list) => { for (const [x, k, flowers] of list) tuft(c, W * x, H * 1.02, s * k * .85, [mix(P.fern[0], '#000000', .3), P.fern[0]], r, flowers && P.flower, 20); };
export const ferns = ({ c, W, H, r, s }, list) => { for (const [x, y, k, cols, n] of list) fern(c, W * x, H * y, s * k, cols, r, n); };
