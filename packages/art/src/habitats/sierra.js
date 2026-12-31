/* The western Sierra Nevada in California, the only place where giant sequoias grow wild. It belongs to the sequoia. */
import { clamp, css, ease, lerp, mix, path, ribbon, rng, TAU } from "../brush.js";
import { cloud, crown, fir, land, mist, noise, rays, sky, spread, toner } from "./paint.js";
import { ferns } from "./plants.js";

const palette = {
  name: 'Sierra grove',
  sky: ['#3d7f9c', '#a9cfc4', '#fdeec2'], glow: '#fff4cf', far: '#d3b795', near: '#4b2116', canopy: ['#a9c0a0', '#12342c'],
  ground: ['#8b7a3c', '#4d3a20', '#1c140e'], tuft: ['#5a4a22', '#c9b65e'], fern: ['#1c3a22', '#6a9440'], mote: '#fff2c0', snow: 0,
};

/** granite peaks over a conifer valley, between the trunks of older sequoias */
function landscape(c, P, W, H, gy) {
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
}

/** What leans in from the edges, close to the viewer. */
function front(f) {
  const { P, cols } = f; ferns(f, [[.015, 1.03, 1, cols, 9], [.99, 1.04, 1.1, cols, 9], [.16, 1.07, .7, P.fern, 7], [.86, 1.08, .7, P.fern, 7]]);
}

export default { palette, landscape, front };
