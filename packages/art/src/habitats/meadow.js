/* English wood pasture, where the oldest oaks grow in the open. It belongs to the oak. */
import { css, lerp, mix, path, ribbon, rng, TAU } from "../brush.js";
import { cloud, crown, land, mist, noise, sky, spread, toner } from "./paint.js";
import { grasses } from "./plants.js";

const palette = {
  name: 'Bluebell parkland',
  sky: ['#3f93c8', '#a5d6e2', '#fdf2cf'], glow: '#fffbe0', far: '#a9cdb6', near: '#3f7434',
  ground: ['#86ad3e', '#3b6a28', '#15301a'], tuft: ['#3c6b26', '#d3dd6a'], fern: ['#1d4a22', '#77a83c'], flower: ['#ffe27a', '#6f7fe0'], mote: '#fffbd6', snow: 0,
};

/** wood pasture: ancient oaks, a carpet of bluebells and a drystone wall */
function landscape(c, P, W, H, gy) {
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
}

/** What leans in from the edges, close to the viewer. */
function front(f) {
  grasses(f, [[-.01, 1], [.07, .8, 1], [.93, .85, 1], [1.01, 1.05], [.15, .5, 1], [.84, .5, 1]]);
}

export default { palette, landscape, front };
