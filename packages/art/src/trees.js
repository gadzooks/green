/* Growing trees: five procedural species, no dependencies. Types are in trees.d.ts.
   draw(canvas, { tree, growth: 0..1, health: 0..1, season })
   A banyan goes on from 1 to 2, sending down new trunks without ever quite arriving.
   Adapted from the owner's "Pick your tree" prototype. */
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rgb = c => Array.isArray(c) ? c : [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return a.map((v, i) => lerp(v, b[i], t)); };
const css = (c, a = 1) => { c = rgb(c); return `rgba(${c.map(Math.round)},${a})`; };
const ramp = (stops, t) => { t = clamp(t) * (stops.length - 1); const i = Math.min(stops.length - 2, t | 0); return mix(stops[i], stops[i + 1], t - i); };

export const SCENES = {
  rainforest: { name: 'Rainforest dawn', sky: ['#1d5a58', '#6fae93', '#f3e3ab'], glow: '#fff3c0', far: '#8fbd9c', near: '#0c2f2b', ground: ['#5f8a35', '#1d3a1c', '#0a1a12'], tuft: ['#1f4a22', '#a9c955'], leaf: ['#0b2f20', '#1c5a2c', '#4b8f35', '#9cc548', '#e6ec86'], bark: ['#2b1d17', '#6a4a34', '#b98d62'], fern: ['#0a2a20', '#3f7f3a'], mote: '#fff2b0', snow: 0 },
  sierra: { name: 'Sierra grove', sky: ['#3d7f9c', '#a9cfc4', '#fdeec2'], glow: '#fff4cf', far: '#d3b795', near: '#4b2116', canopy: ['#a9c0a0', '#12342c'], ground: ['#8b7a3c', '#4d3a20', '#1c140e'], tuft: ['#5a4a22', '#c9b65e'], fern: ['#1c3a22', '#6a9440'], mote: '#fff2c0', snow: 0 },
  meadow: { name: 'Meadow', sky: ['#3f93c8', '#a5d6e2', '#fdf2cf'], glow: '#fffbe0', far: '#a9cdb6', near: '#3f7434', ground: ['#86ad3e', '#3b6a28', '#15301a'], tuft: ['#3c6b26', '#d3dd6a'], fern: ['#1d4a22', '#77a83c'], flower: ['#ffffff', '#ffd23e'], mote: '#fffbd6', snow: 0 },
  hills: { name: 'Tuscan hills', sky: ['#5a86b8', '#f2b48a', '#ffe6ae'], glow: '#fff0c0', far: '#d2a994', near: '#8a8a3a', ground: ['#c9a548', '#7a6a2c', '#2e2814'], tuft: ['#7d6a26', '#f2d67c'], fern: ['#4a4a22', '#a8a048'], flower: ['#e2432e', '#8a6ac8'], mote: '#fff0b8', snow: 0 },
  monsoon: { name: 'Monsoon garden', sky: ['#2f7f86', '#9ccfb8', '#ffe9bd'], glow: '#fff2cc', far: '#9cc7ae', near: '#1d5a45', ground: ['#7da143', '#35602c', '#12291a'], tuft: ['#2f6a2c', '#c3d765'], fern: ['#164a2c', '#6aa345'], flower: ['#ff9a5c', '#ffe9f0'], mote: '#fff4c4', snow: 0 },
  golden: { name: 'Autumn', sky: ['#3b86c0', '#9fd0e2', '#fdf4d8'], glow: '#fffaf0', far: '#a9c9c0', near: '#1d3d3c', canopy: ['#d9b46a', '#4c3a26'], ground: ['#8fae42', '#46682c', '#16301f'], tuft: ['#4a7a2c', '#ffd24a'], leaf: ['#7a1c1c', '#cf3a1e', '#f57f17', '#ffc21f', '#fff2a0'], bark: ['#2b211f', '#6d5548', '#c0a68c'], fern: ['#1f4a30', '#a8b63a'], flower: ['#ffffff', '#ff7a3c'], mote: '#ffc53a', snow: 0 },
  winter: { name: 'Winter magic', sky: ['#101c44', '#3f5f9a', '#c4cdea'], glow: '#ffe2b0', far: '#7f95c4', near: '#101a38', ground: ['#f2f5ff', '#8fa3cf', '#2b3a68'], tuft: ['#7186ba', '#ffffff'], leaf: ['#12304a', '#235a66', '#4f9290', '#b9dcdc', '#ffffff'], bark: ['#1b1a2c', '#4b4358', '#a99bb0'], fern: ['#14224a', '#8ea6d6'], mote: '#ffffff', snow: 1 }
};
const SICK = ['#2b2a28', '#524d44', '#7a7364', '#9e9685', '#bdb7a8'];
export const AT = [0, .08, .19, .36, .54, .76, 1];
/* unit = height of the trunk when fully grown; k0/k1 = young/old trunk width as a share of that */
export const TREES = {
  rainforest: { name: 'Rainforest tree', end: 'Rainforest giant', short: 'tree', home: 'rainforest', kind: 'forest', leafKind: 'broad', leaf: SCENES.rainforest.leaf, bark: SCENES.rainforest.bark, unit: (gy, W) => Math.min(gy * .5, W * .4), pow: .66, k0: .05, k1: .185, taper: .5, flare: 1.15, roots: .5, shade: 1.05, under: .34, person: .115, moss: 1, limbs: { n: [10, 6, 4], a: 1.2, l: [.82, .5], at: .5, gnarl: 1 } },
  sequoia: { name: 'Giant sequoia', end: 'General Sherman', short: 'sequoia', home: 'sierra', kind: 'forest', leafKind: 'spray', evergreen: 1, conifer: 1, leaf: ['#0e2c22', '#1f4d30', '#3f7440', '#7a9f4e', '#c9d583'], bark: ['#4a1d12', '#a2502c', '#e39a62'], unit: (gy, W) => Math.min(gy * .83, W * 1.8), pow: .74, k0: .036, k1: .094, taper: .4, flare: .5, roots: .1, shade: .24, under: .2, person: .03, side: .24 },
  oak: { name: 'Oak', end: 'Ancient oak', short: 'oak', home: 'meadow', kind: 'hills', leafKind: 'lobed', leaf: ['#142d18', '#2f5a22', '#5b8a2c', '#9cb83e', '#e2e07a'], bark: ['#2a241f', '#665a4a', '#ab9c80'], unit: (gy, W) => Math.min(gy * .47, W * .345), pow: .66, k0: .055, k1: .25, taper: .42, flare: .8, roots: .36, shade: 1.25, under: .34, person: .115, moss: .5, limbs: { n: [9, 6, 5], a: 1.24, l: [1, .66], at: .42, gnarl: 1.9 } },
  cypress: { name: 'Cypress', end: 'Ancient cypress', short: 'cypress', home: 'hills', kind: 'hills', leafKind: 'flame', evergreen: 1, conifer: 1, leaf: ['#0b241e', '#16402c', '#2b613a', '#5a8a48', '#a9bd6a'], bark: ['#33251c', '#7a604a', '#bda284'], unit: (gy, W) => Math.min(gy * .86, W * 1.7), pow: .72, k0: .02, k1: .045, taper: .6, flare: .6, roots: .05, shade: .2, under: .3, person: .068, side: .4 },
  banyan: { name: 'Banyan', end: 'Ancient banyan', short: 'banyan', home: 'monsoon', kind: 'hills', leafKind: 'broad', evergreen: 1, leaf: ['#0d2f22', '#1f5a33', '#3f8a3c', '#85b84c', '#dbe58a'], bark: ['#33291f', '#7a6650', '#c2ab86'], unit: (gy, W) => Math.min(gy * .36, W * .25), pow: .6, k0: .06, k1: .3, taper: .35, flare: .9, roots: .42, shade: 1.45, under: .34, person: .13, moss: .35, limbs: { n: [10, 6, 4], a: 1.42, l: [1.12, .52], at: .4, gnarl: 1.5 }, props: 1 }
};
export const stagesOf = id => { const t = TREES[id] || TREES.rainforest; return ['Seed', 'Sprout', 'Seedling', 'Sapling', 'Young ' + t.short, 'Mature ' + t.short, t.end].map((n, i) => [n, AT[i]]); };
const look = (T, season) => { const S = SCENES[season === 'home' || !SCENES[season] ? T.home : season], own = S === SCENES[T.home];
  const blend = (a, b, k) => a.map((c, i) => mix(c, b[i], k));
  return { ...S, id: own ? T.home : season, leaf: own ? T.leaf : T.evergreen ? (season === 'winter' ? blend(T.leaf, S.leaf, .5) : T.leaf.map((c, i) => mix(c, ['#0e3a2c', '#1f6a3c', '#4f9440', '#b8c840', '#fff0a0'][i], .7))) : S.leaf, bark: own ? T.bark : blend(T.bark, S.bark, .35), flower: S.flower || (S.snow ? ['#dfe8ff', '#b8c8f0'] : ['#ffd98a', '#e8663a']) }; };

/* ---------- skeleton: every branch is born at a point in the growth curve ---------- */
const skeletons = {};
function skeleton(id, seed) {
  const key = id + seed; if (skeletons[key]) return skeletons[key];
  const T = TREES[id], r = rng(seed * 7919 + 1), j = a => (r() - .5) * a, gn = T.limbs ? T.limbs.gnarl : 1;
  const node = (d, ang, len, at, birth, more) => { const n = { d, ang, len, at, birth: Math.min(birth, .74), bend: j(d ? .5 : .16) * (T.conifer ? .4 : 1), wob: [j(gn), j(gn), j(gn)], z: r(), kids: [], leaves: [], ...more };
    for (let i = 0; i < (d ? 15 : 0); i++) n.leaves.push({ a: r() * TAU, r: Math.sqrt(r()), rot: r() * TAU, keep: r(), n: j(1), s: .75 + r() * .5 });
    return n; };
  const root = node(0, 0, 1, 0, 0);
  if (id === 'sequoia') {
    /* a full cone when young; like Sherman, the old tree has shed every limb on the lower half */
    for (let i = 0; i < 64; i++) { const t = lerp(.08, .985, (i + r() * .8) / 64), az = r() * TAU, side = Math.cos(az), v = .7 + r() * .6;
      const young = (.27 * (1 - t) + .02) * v, old = t < .43 ? 0 : .185 * Math.sqrt(Math.max(0, 1 - ((t - .66) / .38) ** 2)) * v;
      const n = node(1, (side < 0 ? -1 : 1) * lerp(1.7, .95, t) + j(.2), 1, t, .05 + r() * .28 + t * .08, { front: Math.sin(az) > 0, lenAt: g => lerp(young, old, ease(.46, .86, g)) * (.3 + .7 * Math.abs(side)) });
      for (let k = 0; k < 3; k++) n.kids.push(node(2, (k % 2 ? 1 : -1) * (.5 + r() * .4), 1, .45 + k * .2, n.birth + .08 + r() * .1, { front: n.front, lenAt: g => n.lenAt(g) * .42 }));
      root.kids.push(n); }
  } else if (id === 'cypress') {
    /* no visible limbs: tufts packed onto a flame-shaped column */
    for (let i = 0; i < 230; i++) { const t = Math.pow((i + r()) / 230, .92), az = r() * TAU; root.kids.push(node(1, 0, 0, t, .1 + r() * .42, { tuft: [Math.cos(az) * Math.sqrt(.25 + .75 * r()), Math.sin(az)], front: true })); }
  } else {
    const L = T.limbs, fill = n => { const N = L.n[n.d] || 0, flip = r() < .5 ? 1 : -1;
      for (let i = 0; i < N; i++) { const f = i / (N - 1), side = (i % 2 ? 1 : -1) * flip;
        const k = !n.d ? node(1, side * lerp(L.a, .12, f) + j(.16), lerp(L.l[0], L.l[1], f) * (.88 + r() * .24), lerp(L.at, 1, f), .22 + f * .2 + r() * .04)
          : node(n.d + 1, i === N - 1 ? j(.4) : side * lerp(.95, .55, f) + j(.3), n.len * lerp(.55, .36, f) * (.8 + r() * .4), lerp(.32, 1, f), n.birth + .1 + r() * .16);
        n.kids.push(k); fill(k); } };
    fill(root);
  }
  return skeletons[key] = root;
}

/* polygon strip along a path, from fraction a to b across its width (-1 left, 1 right) */
function ribbon(c, p, a, b, fill) {
  c.beginPath();
  p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q.x + q.nx * q.w * a, q.y + q.ny * q.w * a));
  for (let i = p.length; i--;) c.lineTo(p[i].x + p[i].nx * p[i].w * b, p[i].y + p[i].ny * p[i].w * b);
  c.closePath(); c.fillStyle = fill; c.fill();
}
function path(x, y, len, N, angle, width) {
  const p = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N, a = angle(s);
    if (i) { x += Math.sin(a) * len / N; y -= Math.cos(a) * len / N; }
    p.push({ x, y, a, nx: Math.cos(a), ny: Math.sin(a), w: width(s) / 2 });
  }
  return p;
}
function leaf(c, x, y, rot, L, col, rib, kind) {
  c.save(); c.translate(x, y); c.rotate(rot); if (kind === 'thin') c.scale(1, .3);
  if (kind === 'lobed') { const e = t => L * (.05 + .27 * Math.sin(Math.PI * Math.pow(t, 1.25)) * (.74 + .34 * Math.cos(t * TAU * 3.4 + 2.6)));
    c.beginPath(); c.moveTo(0, 0); for (let i = 0; i <= 20; i++) c.lineTo(L * i / 20, -e(i / 20)); for (let i = 20; i >= 0; i--) c.lineTo(L * i / 20, e(i / 20)); c.closePath(); c.fillStyle = css(col); c.fill();
    if (rib) { c.strokeStyle = css(rib, .75); c.lineWidth = Math.max(.6, L * .025); c.beginPath(); c.moveTo(0, 0); c.lineTo(L * .94, 0); for (let i = 1; i < 4; i++) for (const s of [-1, 1]) { c.moveTo(L * i * .2, 0); c.lineTo(L * (i * .2 + .14), s * L * .18); } c.stroke(); }
    c.restore(); return; }
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * .3, -L * .42, L * .8, -L * .3, L, 0); c.bezierCurveTo(L * .8, L * .3, L * .3, L * .42, 0, 0);
  c.fillStyle = css(col); c.fill();
  if (rib) {
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * .3, L * .42, L * .8, L * .3, L, 0); c.closePath(); c.fillStyle = 'rgba(0,30,20,.22)'; c.fill();
    c.strokeStyle = css(rib, .7); c.lineWidth = Math.max(.6, L * .025); c.beginPath(); c.moveTo(0, 0); c.lineTo(L * .94, 0);
    for (let i = 1; i < 5; i++) for (const s of [-1, 1]) { c.moveTo(L * i * .17, 0); c.lineTo(L * (i * .17 + .13), s * L * .19); }
    c.stroke();
  }
  c.restore();
}
let makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
/* lets the export script draw in Node, where there is no document */
export const useCanvas = make => { makeCanvas = make; };
const canvas = (w, h) => makeCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));

/* leaf-cluster sprites, tinted by scene and health */
const spriteCache = new Map();
function sprites(kind, leafPal, key, h) {
  const q = Math.round(h * 12) / 12; key += '|' + q;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const pal = leafPal.map((c, i) => mix(SICK[i], c, ease(.05, .75, q))), r = rng(5), out = [];
  for (let t = 0; t < 9; t++) { const row = [];
    for (let v = 0; v < 4; v++) { const s = canvas(72, 72), c = s.getContext('2d'), tone = () => ramp(pal, t / 8 + (r() - .5) * .16);
      if (kind === 'spray') for (let i = 0; i < 34; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 20; leaf(c, 36 + Math.cos(a) * d, 36 + Math.sin(a) * d, a + (r() - .5), 9 + r() * 6, tone(), 0, 'thin'); }
      else if (kind === 'flame') for (let i = 0; i < 17; i++) leaf(c, 36 + (r() - .5) * 26, 58 - r() * 22, -Math.PI / 2 + (r() - .5) * .6, 19 + r() * 14, tone(), 0, 'thin');
      else for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * 17; leaf(c, 36 + Math.cos(a) * d, 36 + Math.sin(a) * d, a + (r() - .5) * 1.4, (kind === 'lobed' ? 15 : 13) + r() * 6, tone(), 0, kind); }
      row.push(s); }
    out.push(row); }
  if (spriteCache.size > 70) spriteCache.clear();
  spriteCache.set(key, { row: out, pal }); return spriteCache.get(key);
}

function fern(c, x, y, s, cols, r, n = 9) {
  for (let k = 0; k < n; k++) {
    const lean = lerp(-1.25, 1.25, n < 2 ? .5 : k / (n - 1)) + (r() - .5) * .2, L = s * (.75 + r() * .35), col = ramp(cols, .25 + r() * .7);
    const p = path(x, y, L, 13, q => lean * (.35 + q * 1.15), q => s * .03 * (1 - q));
    ribbon(c, p, -1, 1, css(col));
    p.forEach((q, i) => { if (i < 2) return; const f = i / 13, l = s * .24 * Math.sin(Math.PI * Math.min(1, f * .85 + .15)) + s * .015;
      for (const sd of [-1, 1]) leaf(c, q.x, q.y, q.a - Math.PI / 2 + sd * 1.15, l, mix(col, sd < 0 ? cols[1] : cols[0], .25)); });
  }
}

/* grasses with flower heads, for the open landscapes */
function tuft(c, x, y, s, cols, r, flowers, n = 13) {
  for (let i = 0; i < n; i++) { const a = lerp(-.75, .75, r()), L = s * (.45 + r() * .6), p = path(x + (r() - .5) * s * .35, y, L, 7, q => a * (.4 + q), q => s * .035 * (1 - q) + .4); ribbon(c, p, -1, 1, css(ramp(cols, r())));
    if (flowers && r() < .5) { const e = p[7], k = r() < .5 ? 0 : 1, q = s * .06; c.fillStyle = css(flowers[k]); if (k && flowers[1] === '#8a6ac8') for (let m = 0; m < 5; m++) { c.beginPath(); c.arc(e.x, e.y + m * q * .9, q * (.4 + m * .1), 0, TAU); c.fill(); } else { for (let m = 0; m < 5; m++) { c.beginPath(); c.arc(e.x + Math.cos(m * 1.257) * q * .7, e.y + Math.sin(m * 1.257) * q * .55, q * .6, 0, TAU); c.fill(); } c.fillStyle = 'rgba(60,30,10,.55)'; c.beginPath(); c.arc(e.x, e.y, q * .35, 0, TAU); c.fill(); } } }
}
const plant = (kind, c, x, y, s, cols, r, P, n) => kind === 'hills' ? tuft(c, x, y, s, cols, r, P.flower, n + 5) : fern(c, x, y, s, cols, r, n);
const plantCache = new Map();
function plantSprite(kind, P, h, v) {
  const q = Math.round(h * 6) / 6, key = [kind, P.id, q, v].join(); if (plantCache.has(key)) return plantCache.get(key);
  const cv = canvas(330, 330); plant(kind, cv.getContext('2d'), 165, 247, 110, P.fern.map(k => mix(SICK[1], k, .4 + q * .6)), rng(v * 13 + 4), P, 7);
  if (plantCache.size > 60) plantCache.clear(); plantCache.set(key, cv); return cv;
}
function hills(P, W, H, gy) {
  const cv = canvas(W, H), c = cv.getContext('2d'), r = rng(31), m = Math.max(W, H);
  let g = c.createLinearGradient(0, 0, 0, gy); P.sky.forEach((k, i) => g.addColorStop([0, .55, .95][i], css(k))); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const sx = W * .24, sy = H * .3; g = c.createRadialGradient(sx, sy, 0, sx, sy, m * .5); g.addColorStop(0, css(P.glow, .95)); g.addColorStop(.12, css(P.glow, .55)); g.addColorStop(1, css(P.glow, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = css(mix(P.glow, '#ffffff', .6)); c.beginPath(); c.arc(sx, sy, H * .036, 0, TAU); c.fill();
  /* flat-bottomed clouds, lit from the left */
  for (const [x, y, s] of [[.74, .2, .11], [.1, .15, .07], [.5, .36, .06], [.95, .38, .08]]) { const X = x * W, Y = y * H, q = s * H; for (const [o, col] of [[.12, mix(P.sky[1], P.sky[2], .3)], [0, mix(P.glow, '#ffffff', .4)]]) { c.save(); c.beginPath(); c.rect(X - q * 3, Y - q * 2, q * 6, q * 2 + q * o); c.clip(); c.fillStyle = css(col, .8); c.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 6 * 2 - 1, R = q * (.32 + .34 * (1 - a * a)) * (.85 + .3 * Math.sin(i * 2.4)); c.moveTo(X + a * q * 1.4 + R, Y); c.arc(X + a * q * 1.4 + o * q, Y + o * q, R, 0, TAU); } c.fill(); c.restore(); } }
  for (let l = 0; l < 5; l++) { const t = l / 4, col = mix(P.far, P.near, t), ph = r() * 9, top = x => gy - H * lerp(.25, .015, t) - H * lerp(.05, .035, t) * Math.sin(x / W * lerp(5, 3.2, t) + ph) - H * .012 * Math.sin(x / W * 11 + ph * 2);
    c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 80; i++) c.lineTo(i / 80 * W, top(i / 80 * W)); c.lineTo(W, H); c.closePath(); g = c.createLinearGradient(0, gy - H * .3, 0, gy + H * .1); g.addColorStop(0, css(mix(col, P.glow, .22))); g.addColorStop(1, css(mix(col, P.near, .25))); c.fillStyle = g; c.fill();
    if (l > 1) { c.save(); c.clip(); for (let i = 0; i < 26; i++) { const x = W * (i / 20 - .15); c.strokeStyle = css(mix(col, i % 2 ? P.glow : P.near, .4), .32); c.lineWidth = H * .003 * l; c.beginPath(); c.moveTo(W * .5 + (x - W * .5) * .35, gy - H * .3); c.quadraticCurveTo(x, gy - H * .1, x + (x - W / 2) * .8, gy + H * .1); c.stroke(); } c.restore(); }
    if (l) for (let i = 0; i < 13; i++) { const x = r() * W; if (l > 2 && Math.abs(x - W / 2) < W * .2) continue; const y = top(x) + H * .004, s = H * lerp(.014, .05, t) * (.7 + r() * .6), k = mix(col, P.snow ? '#22345c' : '#173a28', .42 + t * .25); 
      if (r() < .5) { c.fillStyle = css(k); c.beginPath(); c.moveTo(x, y - s * 2.3); c.bezierCurveTo(x + s * .5, y - s, x + s * .3, y, x, y); c.bezierCurveTo(x - s * .3, y, x - s * .5, y - s, x, y - s * 2.3); c.fill(); } else for (const [a, b, e, li] of [[0, -.75, .62, 0], [-.5, -.55, .45, 0], [.5, -.5, .42, 0], [-.18, -.88, .4, .16]]) { c.fillStyle = css(mix(k, P.glow, li)); c.beginPath(); c.arc(x + a * s, y + b * s, e * s, 0, TAU); c.fill(); } }
    c.fillStyle = css(P.sky[2], .13); c.fillRect(0, 0, W, gy + H * .1);
  }
  return cv;
}

/* ---------- forest behind and ground ---------- */
const bgCache = new Map();
function backdrop(P, kind, W, H, gy) {
  const key = [P.id, kind, W, H].join(); if (bgCache.has(key)) return bgCache.get(key);
  if (bgCache.size > 16) bgCache.clear();
  if (kind === 'hills') { const v = hills(P, W, H, gy); bgCache.set(key, v); return v; }
  const cv = canvas(W, H), c = cv.getContext('2d'), r = rng(42), m = Math.max(W, H * 1.1);
  let g = c.createLinearGradient(0, 0, 0, gy); P.sky.forEach((k, i) => g.addColorStop([0, .5, 1][i], css(k))); c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createRadialGradient(W * .36, H * .3, 0, W * .36, H * .3, m * .55); g.addColorStop(0, css(P.glow, .95)); g.addColorStop(.35, css(P.glow, .4)); g.addColorStop(1, css(P.glow, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let l = 0; l < 4; l++) {
    const t = l / 3, col = mix(P.far, P.near, t * t * .92 + .04), gap = [0, .1, .27, .4][l] * W, n = [16, 11, 8, 4][l];
    for (let i = 0; i < n; i++) {
      let x = (i + .5 + (r() - .5) * .8) / n * W; if (Math.abs(x - W / 2) < gap) x = W / 2 + Math.sign(x - W / 2 || 1) * (gap + r() * (W / 2 - gap));
      const w = H * lerp(.018, .1, t) * (.7 + r() * .7), base = gy + H * .02 * l, b = (r() - .5) * .12;
      const p = path(x, base, base + H * .1, 16, s => b * Math.sin(s * 5), s => w * (1 - s * .35 + 1.8 * Math.exp(-s * 17)));
      ribbon(c, p, -1, 1, css(col)); ribbon(c, p, -1, -.45, css(mix(col, P.glow, .16 * (1 - t * .6))));
      for (let k = 0; k < 3; k++) { const q = p[7 + (r() * 7 | 0)], s = r() < .5 ? -1 : 1; ribbon(c, path(q.x, q.y, H * (.12 + r() * .16), 7, u => s * (1.1 - u * .6), u => w * .32 * (1 - u)), -1, 1, css(col)); }
    }
    /* canopy of this layer, thicker to the sides so light falls in the middle */
    const cc = P.canopy ? mix(P.canopy[0], P.canopy[1], t * t * .92 + .04) : col;
    const blobs = 150 + l * 50;
    for (let i = 0; i < blobs; i++) { const u = r(), side = Math.abs(u - .4) * 2, d = H * (.02 + .34 * Math.pow(side, 1.5)) * (1 - l * .06);
      const y = Math.pow(r(), .7) * d - H * .02, s = H * (.012 + .02 * r()) * (1 + l * .5);
      for (let k = 0; k < 6; k++) leaf(c, u * W + (r() - .5) * s * 3, y + (r() - .5) * s * 2.4, r() * TAU, s, mix(cc, P.glow, r() * .13)); }
    g = c.createLinearGradient(0, gy - H * .42, 0, gy + H * .03); g.addColorStop(0, css(P.sky[2], 0)); g.addColorStop(1, css(P.sky[2], [.6, .5, .36, .1][l])); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 7; i++) { const x = W * (.12 + i * .085 + r() * .04), w = m * (.015 + r() * .04), dx = m * (.2 + i * .03);
    g = c.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, css(P.glow, .34)); g.addColorStop(1, css(P.glow, 0)); c.fillStyle = g;
    c.beginPath(); c.moveTo(x, -5); c.lineTo(x + w, -5); c.lineTo(x + w * 2.6 + dx, gy); c.lineTo(x + dx, gy); c.fill(); }
  bgCache.set(key, cv); return cv;
}
const groundCache = new Map();
function ground(P, W, H, gy) {
  const key = [P.id, W, H].join(); if (groundCache.has(key)) return groundCache.get(key);
  const cv = canvas(W, H), c = cv.getContext('2d'), r = rng(9), top = x => gy + H * .055 * Math.pow(Math.abs(x / W - .5) * 2, 2) + Math.sin(x / W * 17) * H * .004;
  c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 60; i++) c.lineTo(i / 60 * W, top(i / 60 * W)); c.lineTo(W, H); c.closePath();
  let g = c.createLinearGradient(0, gy, 0, H); P.ground.forEach((k, i) => g.addColorStop([0, .5, 1][i], css(k))); c.fillStyle = g; c.fill();
  const n = Math.min(5200, W * 4);
  for (let i = 0; i < n; i++) { const x = r() * W, f = Math.pow(i / n, 1.25), y = top(x) + f * (H - gy), lit = clamp(1 - Math.abs(x / W - .47) * 2.3) * (1 - f), l = H * (.008 + .022 * f) * (.6 + r());
    c.strokeStyle = css(mix(ramp(P.ground, .15 + f * .85), ramp(P.tuft, r()), P.snow ? .25 * r() : .2 + lit * .6), .9); c.lineWidth = H * .0016 * (1 + f); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - l * .6, x + (r() - .5) * l * (P.snow ? 2 : 1), y - l * (P.snow ? .2 : 1)); c.stroke(); }
  if (groundCache.size > 30) groundCache.clear();
  groundCache.set(key, cv); return cv;
}
const frameCache = new Map();
function framing(P, kind, W, H) {
  const key = [P.id, kind, W, H].join(); if (frameCache.has(key)) return frameCache.get(key);
  const cv = canvas(W, H), c = cv.getContext('2d'), r = rng(77), s = Math.min(H * .34, W * .24), cols = [mix(P.fern[0], '#000000', .25), P.fern[0]];
  if (kind === 'hills') { for (const [x, k] of [[-.01, 1], [.07, .8], [.93, .85], [1.01, 1.05], [.15, .5], [.84, .5]]) tuft(c, W * x, H * 1.02, s * k * .85, [mix(P.fern[0], '#000000', .3), P.fern[0]], r, k < .9 && P.flower, 20); }
  else { fern(c, W * .015, H * 1.03, s, cols, r, 9); fern(c, W * .99, H * 1.04, s * 1.1, cols, r, 9); fern(c, W * .16, H * 1.07, s * .7, P.fern, r, 7); fern(c, W * .86, H * 1.08, s * .7, P.fern, r, 7); }
  if (frameCache.size > 30) frameCache.clear();
  frameCache.set(key, cv); return cv;
}

function acorn(c, x, y, s, P, open) {
  c.save(); c.translate(x, y); c.rotate(-.42);
  const body = () => { c.beginPath(); c.moveTo(-s * .5, -s * .15); c.bezierCurveTo(-s * .56, s * .5, -s * .2, s * .86, 0, s * 1.02); c.bezierCurveTo(s * .2, s * .86, s * .56, s * .5, s * .5, -s * .15); c.closePath(); };
  c.save(); c.translate(0, -s * .55);
  let g = c.createLinearGradient(-s * .5, 0, s * .5, 0); g.addColorStop(0, '#e2a354'); g.addColorStop(.35, '#b87332'); g.addColorStop(1, '#5a2f18'); body(); c.fillStyle = g; c.fill(); c.clip();
  for (let i = -4; i < 5; i++) { c.strokeStyle = 'rgba(70,32,12,.25)'; c.lineWidth = s * .02; c.beginPath(); c.moveTo(i * s * .13, -s * .2); c.quadraticCurveTo(i * s * .15, s * .5, 0, s); c.stroke(); }
  c.fillStyle = 'rgba(255,240,200,.6)'; c.beginPath(); c.ellipse(-s * .27, s * .22, s * .055, s * .24, .1, 0, TAU); c.fill(); c.restore();
  c.save(); c.translate(0, -s * .68); c.beginPath(); c.moveTo(-s * .62, s * .08); c.bezierCurveTo(-s * .6, -s * .55, s * .6, -s * .55, s * .62, s * .08); c.quadraticCurveTo(0, s * .24, -s * .62, s * .08); g = c.createLinearGradient(-s * .6, 0, s * .6, 0); g.addColorStop(0, '#a98658'); g.addColorStop(1, '#3c2817'); c.fillStyle = g; c.fill(); c.clip();
  for (let j = 0; j < 6; j++) for (let i = -6; i < 7; i++) { c.strokeStyle = 'rgba(40,22,10,.5)'; c.fillStyle = 'rgba(230,200,140,.16)'; c.lineWidth = s * .018; c.beginPath(); c.arc((i + j % 2 / 2) * s * .13, -s * .42 + j * s * .1, s * .075, 0, Math.PI); c.fill(); c.stroke(); }
  c.restore(); c.strokeStyle = '#4a331d'; c.lineWidth = s * .1; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -s * 1.05); c.quadraticCurveTo(0, -s * 1.2, s * .1, -s * 1.28); c.stroke();
  c.restore();
}
function cone(c, x, y, s, round) {
  c.save(); c.translate(x, y); c.rotate(round ? .15 : -.35); c.translate(0, -s * .35);
  const a = s * (round ? .55 : .47), b = s * (round ? .58 : .76), g = c.createLinearGradient(-a, 0, a, 0); g.addColorStop(0, round ? '#c3b184' : '#c68a4c'); g.addColorStop(1, round ? '#54452e' : '#4a2614');
  c.strokeStyle = '#4a331d'; c.lineWidth = s * .1; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -b * .9); c.quadraticCurveTo(0, -b * 1.2, s * .12, -b * 1.35); c.stroke();
  c.beginPath(); c.ellipse(0, 0, a, b, 0, 0, TAU); c.fillStyle = g; c.fill(); c.clip(); const n = round ? 3 : 6, m = round ? 3 : 5;
  for (let j = -1; j <= n; j++) for (let i = -1; i <= m; i++) { const X = (i + (j % 2 ? .5 : 0)) / m * 2 * a - a + a / m, Y = j / n * 2 * b - b + b / n, w = a / m * 1.02, q = b / n * 1.05; c.beginPath(); c.moveTo(X - w, Y); c.quadraticCurveTo(X, Y - q * 1.25, X + w, Y); c.quadraticCurveTo(X, Y + q * 1.25, X - w, Y); c.fillStyle = 'rgba(255,225,170,.16)'; c.fill(); c.strokeStyle = 'rgba(45,22,10,.75)'; c.lineWidth = s * .035; c.stroke(); c.beginPath(); c.moveTo(X - w * .5, Y); c.lineTo(X + w * .5, Y); c.lineWidth = s * .022; c.stroke(); }
  c.restore();
}
function nut(c, x, y, s) {
  c.save(); c.translate(x, y - s * .3); c.rotate(-.5); const g = c.createLinearGradient(-s * .5, 0, s * .5, 0); g.addColorStop(0, '#d67a45'); g.addColorStop(.4, '#9c4324'); g.addColorStop(1, '#451a14');
  c.beginPath(); c.moveTo(0, -s * .85); c.bezierCurveTo(s * .62, -s * .6, s * .62, s * .5, 0, s * .72); c.bezierCurveTo(-s * .62, s * .5, -s * .62, -s * .6, 0, -s * .85); c.fillStyle = g; c.fill(); c.clip();
  c.fillStyle = '#e8c08a'; c.beginPath(); c.ellipse(s * .08, -s * .72, s * .2, s * .24, .3, 0, TAU); c.fill(); c.strokeStyle = 'rgba(50,14,8,.35)'; c.lineWidth = s * .025; for (let i = -2; i < 4; i++) { c.beginPath(); c.moveTo(0, -s * .8); c.quadraticCurveTo(i * s * .2, 0, 0, s * .72); c.stroke(); }
  c.fillStyle = 'rgba(255,240,215,.6)'; c.beginPath(); c.ellipse(-s * .27, -s * .12, s * .05, s * .26, .1, 0, TAU); c.fill(); c.restore();
}
function walker(c, x, y, s, a) {
  c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha = a; c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = '#1b1c26'; c.lineWidth = .11; c.beginPath(); c.moveTo(-.12, 0); c.lineTo(-.03, -.45); c.lineTo(.12, -.02); c.stroke();
  c.fillStyle = '#c8402f'; c.beginPath(); c.moveTo(-.13, -.42); c.quadraticCurveTo(-.17, -.8, 0, -.82); c.quadraticCurveTo(.16, -.8, .12, -.42); c.fill();
  c.fillStyle = '#e8b48c'; c.beginPath(); c.arc(.02, -.91, .085, 0, TAU); c.fill(); c.fillStyle = '#2a1a18'; c.beginPath(); c.arc(0, -.94, .09, 2.6, 6.1); c.fill();
  c.strokeStyle = '#4a3222'; c.lineWidth = .03; c.beginPath(); c.moveTo(.25, 0); c.lineTo(.2, -.72); c.stroke(); c.strokeStyle = '#a03224'; c.lineWidth = .07; c.beginPath(); c.moveTo(.05, -.72); c.lineTo(.2, -.55); c.stroke(); c.restore();
}

/* ---------- the tree ---------- */
/* the time of day, laid over a finished picture */
const stars = (c, W, H, kind, light) => {
  if (!light || light.night < .3 || kind !== 'hills') return; const r = rng(12); c.fillStyle = '#fff';
  for (let i = 0; i < 90; i++) { const x = r() * W, f = r(), s = H * (.0012 + .0022 * r() * r()); c.globalAlpha = (light.night - .3) / .7 * (1 - f * .8); c.beginPath(); c.arc(x, f * H * .5, s, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
};
function shade(c, W, H, light) {
  if (!light) return;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'multiply'; c.fillStyle = css(light.tint); c.fillRect(0, 0, W, H);
  const { color, x, y, strength } = light.glow;
  if (strength > 0) { const g = c.createRadialGradient(W * x, H * y, 0, W * x, H * y, Math.max(W, H) * .7); g.addColorStop(0, css(color, strength)); g.addColorStop(.35, css(color, strength * .45)); g.addColorStop(1, css(color, 0)); c.globalCompositeOperation = 'screen'; c.fillStyle = g; c.fillRect(0, 0, W, H); }
  c.restore();
}

export function draw(cv, o = {}) {
  const g = clamp(o.growth ?? 1), more = clamp((o.growth ?? 1) - 1), h = clamp(o.health ?? 1), id = TREES[o.tree] ? o.tree : 'rainforest', T = TREES[id], season = o.season || 'home', P = look(T, season), con = T.conifer;
  const W = cv.width, H = cv.height, c = cv.getContext('2d'), gy = H * .83, cx = W / 2, r = rng(3);
  const B = Math.min(gy * .5, W * .4), U = T.unit(gy, W), u = U * lerp(con ? .035 : .05, 1, Math.pow(g, T.pow)), S = sprites(T.leafKind, P.leaf, id + season, h), droop = (1 - h) * .5;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  /* the camera pulls back as the tree grows */
  const z = lerp(1.45, 1, Math.pow(g, .6));
  if (o.bare) c.clearRect(0, 0, W, H); else c.drawImage(backdrop(P, T.kind, W, H, gy), cx - cx * z, gy - gy * z, W * z, H * z);
  if (!o.bare) stars(c, W, H, T.kind, o.light);
  if (h < 1 && !o.bare) { c.fillStyle = `rgba(74,72,70,${(1 - h) * .42})`; c.fillRect(0, 0, W, H); }

  const layers = [[], [], [], []], clumps = [];
  const bark = P.bark.map((k, i) => mix(['#4b6a2c', '#7c9a45', '#bcd07c'][i], k, ease(.12, .4, g)));
  let trunk0; const grow = (n, x, y, base, pw, pl) => {
    const age = n.d ? ease(n.birth, n.birth + .3, g) : 1; if (age <= .01) return;
    if (n.tuft) { const t = n.at, q = Math.pow(Math.max(0, t), .62), wd = (.112 + .012 * Math.sin(t * 21 + (n.tuft[0] > 0 ? 2 : 0)) + .008 * Math.sin(t * 47)) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, q * .97 + .03))), .8) * lerp(.8, 1, g);
      clumps.push({ n, x: cx + n.tuft[0] * wd * u + (trunk0[Math.round(t * 16)].x - cx), y: gy - u * (.055 + t * .925), R: Math.max(u * .034, B * .02), age: 1, z: .5 + n.tuft[1] * .5 }); return; }
    const nl = n.lenAt ? n.lenAt(g) : n.len; if (nl < .012) return;
    const ang = base + n.ang * (n.d === 1 ? lerp(.62, 1, ease(.35, .9, g)) : 1), len = u * nl * age * (T.props && n.d === 1 ? 1 + .5 * more * Math.min(1, Math.abs(n.ang)) : 1), N = n.d ? 9 : 16;
    const w0 = n.d ? con ? Math.max(.6, Math.min(pw * .3, len * .1)) : Math.max(.7, pw * (n.d === 1 ? .6 : .56) * (.35 + .65 * age)) : Math.max(B * .012, u * lerp(T.k0, T.k1, ease(.1, 1, g)));
    const flare = ease(.42, 1, g) * T.flare, sgn = Math.sign(ang) || 1;
    const p = path(x, y, len, N, s => (n.d ? ang * (con ? 1.12 - .62 * s : 1 - .42 * s * (n.d === 1 ? 1 : .5)) + sgn * droop * s : 0) + n.bend * Math.sin(s * 3.1) + (n.d ? .3 : con ? .02 : .13) * (n.wob[0] * Math.sin(s * 5) + n.wob[1] * Math.sin(s * 9 + 1)),
      s => w0 * (n.d ? 1 - .72 * s : (1 - T.taper * s) * (con ? 1 - .8 * ease(.72, 1, s) : 1) + flare * Math.exp(-s * (con ? 17 : 11))));
    layers[n.d].push(p); n.p = p; if (!n.d) trunk0 = p;
    n.kids.forEach(k => { const i = k.at * N, a = p[Math.floor(i)], b = p[Math.min(N, Math.ceil(i))], f = i % 1; grow(k, lerp(a.x, b.x, f), lerp(a.y, b.y, f), lerp(a.a, b.a, f) * (n.d ? 1 : .5), a.w * 2, len); });
    if (n.d) { const e = p[N], q = p[Math.round(N * .6)], R = (con ? Math.max(u * .034, B * .025) : U * lerp(.075, .118, ease(.3, 1, g))) * (.45 + .55 * age) * (n.d === 1 ? 1.1 : 1); clumps.push({ n, x: e.x, y: e.y, R, age, z: n.z }); if (n.d === 2) clumps.push({ n, x: q.x, y: q.y, R: R * .9, age, z: n.z * .7 }); }
  };
  const root = skeleton(id, o.seed ?? 7); grow(root, cx, gy + H * .012, 0, 0, 0);
  const trunk = layers[0][0];

  /* crown bounds, for light falling from the upper left */
  let x0 = cx, x1 = cx, y0 = gy, y1 = 0; clumps.forEach(k => { x0 = Math.min(x0, k.x); x1 = Math.max(x1, k.x); y0 = Math.min(y0, k.y); y1 = Math.max(y1, k.y); });
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, rx = (x1 - x0) / 2 + 1, ry = (y1 - y0) / 2 + 1, sz = con ? Math.max(u * (id === 'cypress' ? .085 : .062), B * .07) : U * lerp(.115, .1, g);
  const foliage = (k, back) => {
    const pts = k.pts || (k.pts = k.n.leaves.filter(l => l.keep < lerp(.05, 1, Math.pow(h, 1.15)) * (.4 + .6 * k.age)).map(l => {
      const dx = Math.cos(l.a) * l.r, dy = Math.sin(l.a) * l.r * .78, x = k.x + dx * k.R, y = k.y + dy * k.R;
      return { x, y, l, t: .4 - dy * .3 - dx * .15 - (y - my) / ry * .2 - (x - mx) / rx * (T.side || .13) + l.n * .13 };
    }).sort((a, b) => a.t - b.t));
    for (const [qi, q] of pts.entries()) { if (back && qi % 2) continue; const t = back ? q.t * .28 : q.t, s = sz * q.l.s * (back ? 1.4 : 1.1) * (.55 + .45 * k.age), im = S.row[clamp(Math.round(t * 8), 0, 8)][q.l.rot * 4 / TAU & 3];
      const ro = id === 'cypress' ? (q.l.rot / TAU - .5) * .5 + (q.x - cx) / u * 1.1 : q.l.rot, co = Math.cos(ro), si = Math.sin(ro); c.setTransform(co, si, -si, co, q.x, q.y + (back ? k.R * .25 : 0)); c.drawImage(im, -s / 2, -s / 2, s, s); }
    c.setTransform(1, 0, 0, 1, 0, 0);
  };
  clumps.splice(0, clumps.length, ...clumps.filter(k => con || g < .5 || k.y < gy - u * .16).sort((a, b) => a.z - b.z)); clumps.forEach(k => foliage(k, true));

  /* a banyan's branches send roots down, and each that lands becomes another trunk */
  const props = [];
  if (T.props) { const pr = rng(64), wide = u * 1.35 * (1 + .5 * more), limbs = root.kids.filter(k => k.p && Math.abs(k.ang) > .5);
    for (let i = 0; i < 26; i++) { const a = pr(), b = pr(), z = pr(), k = limbs[i % Math.max(1, limbs.length)], late = i >= 11, born = late ? (i - 11) / 16 : .42 + i * .045, age = late ? ease(born, born + .16, more) : ease(born, born + .17, g);
      if (!k || age <= 0) continue; const q = k.p[Math.min(9, 3 + Math.floor(a * (late ? 7 : 6)))], x = q.x + (b - .5) * u * .12; if (Math.abs(x - cx) < trunk[0].w * .9 || Math.abs(x - cx) > wide) continue;
      const foot = gy + H * (.006 + .03 * z), fall = ease(0, .55, age), w = Math.max(1, u * .016 + u * lerp(.02, .05, b) * ease(.5, 1, age)) * (1 + .25 * more);
      props.push({ x, y: q.y, foot, fall, w, z, sway: (a - .5) * .16 }); } }
  const prop = ({ x, y, foot, fall, w, sway }) => { const len = (foot - y) * fall, landed = ease(.9, 1, fall), p = path(x, y, -len, 12, s => sway * Math.sin(s * 5), s => w * (fall < 1 ? 1 - .6 * s : 1 + landed * (.9 * Math.exp(-(1 - s) * 9) + .35 * Math.exp(-s * 8))));
    ribbon(c, p, -1, 1, css(bark[0])); ribbon(c, p, -.35, 1, css(bark[1])); ribbon(c, p, .35, .85, css(bark[2], .7)); };
  props.filter(q => q.z < .5).forEach(prop);

  /* wood */
  const D = css(bark[0]), M = css(bark[1]), L = css(bark[2]);
  for (let d = 3; d > 0; d--) for (const p of layers[d]) { ribbon(c, p, -1, 1, D); if (p[0].w > .8) { ribbon(c, p, -1, .3, M); if (d < 3) ribbon(c, p, -.88, -.4, css(bark[2], .75)); } }

  if (!o.bare) c.drawImage(ground(P, W, H, gy), 0, 0);
  /* contact shadow */
  const shw = u * lerp(.25, T.shade, g) + B * .06; c.save(); c.translate(cx + shw * .22, gy + H * .017); c.scale(1, .1); let sh = c.createRadialGradient(0, 0, 0, 0, 0, shw); sh.addColorStop(0, css(P.snow ? '#26346a' : '#04120c', .62)); sh.addColorStop(1, css(P.snow ? '#26346a' : '#04120c', 0)); c.fillStyle = sh; c.fillRect(-shw, -shw, shw * 2, shw * 2); c.restore();

  /* buttress roots */
  const rk = ease(.4, 1, g), rr = rng(21);
  if (rk > 0) [-1, 1, -.62, .66, -.25, .3].forEach((s, i) => {
    const l = u * (T.roots * .84 + rr() * T.roots * .32) * rk * (.55 + Math.abs(s) * .5), w = trunk[0].w * .5, sg = Math.sign(s);
    const p = path(cx + s * trunk[0].w * .5, gy - w * .5, l, 14, q => sg * lerp(2.35 - Math.abs(s) * .5, 1.72 + (1 - Math.abs(s)) * .45, ease(0, .45, q)) + Math.sin(q * 7 + i) * .13, q => w * 1.25 * Math.pow(1 - q, 1.15) + .5);
    ribbon(c, p, -1, 1, sg < 0 ? M : D); ribbon(c, p, sg < 0 ? .05 : -1, sg < 0 ? .75 : -.3, css(bark[sg < 0 ? 2 : 1], .6)); ribbon(c, p, sg < 0 ? .72 : -1, sg < 0 ? 1 : -.8, css(P.snow ? '#eef3ff' : T.moss ? S.pal[2] : bark[1], .75));
  });
  ribbon(c, trunk, -1, 1, D); ribbon(c, trunk, -1, .42, M); ribbon(c, trunk, -.96, -.35, css(bark[2], .62));
  props.filter(q => q.z >= .5).sort((a, b) => a.z - b.z).forEach(prop);
  if (g > .3) { const a = ease(.3, .6, g); for (let i = 0; i < (id === 'sequoia' ? 120 : 46); i++) { const f = rr() * 1.9 - .95, st = rr() * 11 | 0, seg = trunk.slice(st, st + 3 + (rr() * (id === 'sequoia' ? 9 : 5) | 0)); if (seg.length > 2) ribbon(c, seg, f, f + .035 + rr() * .05, css(rr() < .55 ? bark[0] : mix(bark[2], bark[1], f > 0 ? .8 : .1), a * .55)); }
    /* moss climbing the lit side */
    if (h > .35 && T.moss) for (let i = 0; i < 170 * a * T.moss; i++) { const q = trunk[Math.pow(rr(), 2) * 9 | 0], f = -1 + rr() * rr() * 1.3, s = U * .03; c.globalAlpha = .8 * ease(.35, .7, h); c.drawImage(S.row[P.snow ? 8 : 3 + rr() * 3 | 0][i & 3], q.x + q.w * f - s / 2, q.y - rr() * u / 16 - s / 2, s, s); } c.globalAlpha = 1; }

  if (T.limbs && !T.props && g > .62) { const a = ease(.62, .85, g), q = trunk[id === 'oak' ? 4 : 5], w = q.w * a; c.save(); c.translate(q.x + q.w * .12, q.y); c.scale(1, 1.45); c.fillStyle = css(bark[0]); c.beginPath(); c.arc(0, 0, w * .4, 0, TAU); c.fill(); c.strokeStyle = css(bark[2], .8); c.lineWidth = w * .07; c.beginPath(); c.arc(0, 0, w * .4, .3, 2.6); c.stroke(); c.fillStyle = '#140c0a'; c.beginPath(); c.arc(w * .04, -w * .02, w * .29, 0, TAU); c.fill(); c.restore();
    for (const [n, k] of [[2, 1], [2.6, .8], [3.1, .6]]) { const e = trunk[Math.round(n)], X = e.x - e.w * .72, Y = e.y - (n % 1) * u * .05, z = U * .042 * k * a; c.fillStyle = '#8c5a34'; c.beginPath(); c.ellipse(X, Y, z, z * .5, 0, 0, Math.PI); c.fill(); c.fillStyle = '#f0c98c'; c.beginPath(); c.ellipse(X, Y, z, z * .3, 0, 0, TAU); c.fill(); c.fillStyle = '#d3915a'; c.beginPath(); c.ellipse(X, Y, z * .6, z * .17, 0, 0, TAU); c.fill(); } }
  if (id === 'sequoia' && g > .6) {
    /* fire scar at the foot, and the dead snag at the top of an old giant */
    const a = ease(.6, .85, g), w = trunk[0].w, X = cx + w * .22, Y = gy + H * .012, q = u * .125 * a;
    c.fillStyle = css(bark[0], .9); c.beginPath(); c.moveTo(X - w * .42, Y); c.quadraticCurveTo(X - w * .12, Y - q * .55, X, Y - q * 1.12); c.quadraticCurveTo(X + w * .16, Y - q * .5, X + w * .4, Y); c.fill();
    c.fillStyle = '#1a0d0a'; c.beginPath(); c.moveTo(X - w * .28, Y); c.quadraticCurveTo(X - w * .08, Y - q * .5, X, Y - q); c.quadraticCurveTo(X + w * .1, Y - q * .45, X + w * .27, Y); c.fill();
    const e = trunk[16], d = ease(.85, 1, g); for (const [t, l] of [[-.5, .03], [.12, .05], [.75, .024]]) ribbon(c, path(e.x, e.y + u * .012, u * l * d, 5, s => t * (1 - s * .5), s => u * .009 * (1 - s * .8)), -1, 1, css(mix(bark[2], '#d8d0c4', .6)));
  }
  clumps.forEach(k => { if (con ? k.n.front || Math.abs(k.x - cx) > u * .05 || g < .5 : k.n.leaves[0].keep < .8 || k.n.d === 3) foliage(k, false); });

  /* vines and blossom only on an old, healthy tree */
  const old = id === 'rainforest' ? ease(.78, 1, g) * ease(.55, .9, h) : 0;
  if (old > 0) root.kids.forEach((k, i) => { if (!k.p || k.at > .85) return; for (let v = 0; v < 3; v++) { const q = k.p[3 + v * 2], len = u * (.2 + rr() * .3) * old; const p = path(q.x, q.y, -len, 12, s => Math.sin(s * 4 + i + v) * .09, () => Math.max(1, U * .004)); ribbon(c, p, -1, 1, css(S.pal[1])); p.forEach((e, j) => { if (j) { const s = U * .034; c.drawImage(S.row[2 + (j + v) % 4][j & 3], e.x - s / 2, e.y - s / 2, s, s); } });
    } });
  if (old > 0) for (const k of clumps) if (k.n.d === 3 && k.n.z > .6) { const s = U * .011 * old, a = k.n.wob[0] * 9; for (let i = 0; i < 5; i++) { c.fillStyle = season === 'golden' ? '#fff3cf' : '#ffd9e6'; c.beginPath(); c.arc(k.x + Math.cos(a + i * TAU / 5) * s, k.y + Math.sin(a + i * TAU / 5) * s, s * .7, 0, TAU); c.fill(); } c.fillStyle = '#ffb52e'; c.beginPath(); c.arc(k.x, k.y, s * .5, 0, TAU); c.fill(); }

  if (id === 'oak' && g > .7 && h > .5) for (const k of clumps) if (k.n.d === 3 && k.n.z > .72) { const s = U * .019 * ease(.7, .9, g); c.fillStyle = '#c98a3c'; c.beginPath(); c.ellipse(k.x, k.y + s * .7, s * .55, s * .85, 0, 0, TAU); c.fill(); c.fillStyle = '#6b4a2a'; c.beginPath(); c.arc(k.x, k.y + s * .25, s * .62, Math.PI, TAU); c.fill(); }

  /* acorn and first leaves */
  const seed = 1 - ease(.12, .24, g), As = B * .17 * lerp(1.7, .6, ease(0, .16, g));
  if (seed > 0) { c.globalAlpha = seed; ({ oak: acorn, rainforest: nut, banyan: nut, sequoia: cone, cypress: cone })[id](c, cx + ease(.01, .07, g) * B * .06, gy + As * .12, As, id === 'cypress'); c.globalAlpha = 1; }
  if (seed > 0) for (let i = 0; i < 34; i++) { const s = B * .05 * (.7 + rr() * .6); c.globalAlpha = seed; c.drawImage(S.row[P.snow ? 8 : 2 + rr() * 5 | 0][i & 3], cx + (rr() - .5) * As * 2.4 - s / 2, gy + As * (.12 + rr() * .28) - s / 2, s, s); } c.globalAlpha = 1;
  const early = ease(.005, .1, g) * (1 - ease(.3, .46, g)), out = Math.min(trunk[16].y, gy - As * 1.02), tall = seed > 0 && early > 0 && out < trunk[16].y;
  if (tall) { c.strokeStyle = css(ramp(S.pal, .6)); c.lineWidth = Math.max(1.5, B * .014); c.lineCap = 'round'; c.beginPath(); c.moveTo(cx + As * .3, gy - As * .45); c.quadraticCurveTo(cx + As * .42, gy - As * .85, cx + As * .3, out); c.stroke(); }
  const tip = tall ? { x: cx + As * .3, y: out } : trunk[16];
  if (early > 0 && con) { const e = tip, a = Math.max(early, tall ? .45 : 0) * (1 - ease(.16, .3, g)); for (let i = 0; i < 7; i++) leaf(c, e.x, e.y, -Math.PI / 2 + (i - 3) * .42 * (1 + droop), B * .17 * a * (1 - Math.abs(i - 3) * .06), ramp(S.pal, .85 - i * .07), 0, 'thin'); }
  else if (early > 0) for (const [at, born, k] of [[.36, .17, .7], [.56, .13, .8], [.78, .1, .85], [1, .005, 1]]) {
    const e = ease(born, born + .07, g) * early; if (e <= 0) continue; const q = at === 1 ? tip : trunk[Math.round(at * 16)], l = U * .185 * k * (at === 1 && tall ? Math.max(e, .45) : e), lk = T.leafKind === 'lobed' ? 'lobed' : 0;
    for (const s of [-1, 1]) leaf(c, q.x, q.y, -Math.PI / 2 + s * (lerp(1.05, .85, at) + droop * 2.6 + k * .08), l * (s < 0 ? 1 : .9), ramp(S.pal, s < 0 ? .78 : .56), S.pal[4], lk);
    if (at === 1 && g > .1) leaf(c, q.x, q.y, -Math.PI / 2 + .1 + droop * 3, l * .7, ramp(S.pal, .9), S.pal[4], lk);
  }

  let top = { x: trunk[16].x, y: trunk[16].y }; for (const k of clumps) if (k.y - k.R * .6 < top.y) top = { x: k.x, y: k.y - k.R * .6 };
  const lk = root.kids.filter(k => k.p && k.ang > 0 && (id === 'sequoia' ? k.at > .45 : 1)).sort((a, b) => a.at - b.at)[id === 'sequoia' ? 1 : 0], lp = lk && lk.p[id === 'sequoia' ? 5 : 3];
  const info = { W, H, gy, B, trunk: trunk.map(({ x, y, w }) => ({ x, y, w })), top, limb: lp ? { x: lp.x, y: lp.y - lp.w } : { x: cx + u * .06, y: gy - u * .42 }, climbTo: id === 'cypress' ? null : gy - u * (T.limbs ? .42 : .34),
    /* places to hang something, oldest branches first */
    spots: g < .3 ? [] : clumps.filter(k => k.n.d === 1 && k.y < gy - u * .2).sort((a, b) => a.n.birth - b.n.birth).map(({ x, y }) => ({ x, y })) };
  if (o.bare) return info;

  /* undergrowth shrinks away as the camera pulls back, so the tree reads as huge */
  const k = lerp(1.7, T.under, Math.pow(g, .55));
  for (const [x, y, s] of [[-.62, .02, .3], [-.42, .06, .16], [.5, .03, .26], [.74, .07, .34], [-.95, .06, .36], [1.15, .05, .3], [-1.5, .06, .3], [1.7, .08, .36], [-2.1, .07, .34]]) { const im = plantSprite(T.kind, P, h, Math.round(s * 100) % 3), q = B * s * k * 3; c.drawImage(im, cx + x * B * k * 1.35 - q / 2, gy + H * y * Math.max(.6, k) - q * .75, q, q); }
  if (T.kind === 'forest') [[-.3, .055, .1], [-.23, .07, .065], [.34, .075, .085]].forEach(([x, y, s]) => { const X = cx + x * B * k * 1.35, Y = gy + H * y, q = B * s * k; c.fillStyle = '#eadfc6'; c.beginPath(); c.moveTo(X - q * .13, Y); c.quadraticCurveTo(X - q * .08, Y - q * .5, X - q * .1, Y - q * .8); c.lineTo(X + q * .1, Y - q * .8); c.quadraticCurveTo(X + q * .08, Y - q * .5, X + q * .16, Y); c.fill(); c.fillStyle = '#c9472f'; c.beginPath(); c.moveTo(X - q * .5, Y - q * .7); c.bezierCurveTo(X - q * .42, Y - q * 1.35, X + q * .42, Y - q * 1.35, X + q * .5, Y - q * .7); c.quadraticCurveTo(X, Y - q * .56, X - q * .5, Y - q * .7); c.fill(); c.fillStyle = 'rgba(255,240,215,.85)'; [[-.2, .86, .06], [.05, 1, .075], [.25, .82, .05]].forEach(([a, b, e]) => { c.beginPath(); c.arc(X + a * q, Y - b * q, e * q, 0, TAU); c.fill(); }); });
  /* the meadow blooms with health */
  const bloom = (.3 * ease(.6, .9, h) + .7 * ease(.9, 1, h)) * ease(.1, .8, g), fr = rng(88); for (let i = 0; i < 70; i++) { const X = W * (.1 + fr() * .8), f = fr(), Y = gy + H * (.03 + f * .1), z = B * (.011 + .012 * f), col = P.flower[fr() * 2 | 0], v = fr(); if (v > bloom || Math.abs(X - cx) < trunk[0].w) continue; c.strokeStyle = css(P.tuft[0]); c.lineWidth = z * .3; c.beginPath(); c.moveTo(X, Y); c.lineTo(X, Y - z * 3); c.stroke(); c.fillStyle = css(col); for (let m = 0; m < 5; m++) { c.beginPath(); c.arc(X + Math.cos(m * 1.257) * z * .75, Y - z * 3 + Math.sin(m * 1.257) * z * .6, z * .55, 0, TAU); c.fill(); } c.fillStyle = '#ffcf3f'; c.beginPath(); c.arc(X, Y - z * 3, z * .4, 0, TAU); c.fill(); }
  /* leaf litter when neglected */
  if (h < .75 && g > .15) for (let i = 0; i < 110 * (1 - h) * g; i++) leaf(c, cx + (rr() + rr() - 1) * u * T.shade * 1.15, gy + H * (.02 + rr() * .1), rr() * TAU, B * .03, ramp(S.pal, .3 + rr() * .6));
  if (g > .8) walker(c, cx - B * (con ? .42 : .62), gy + H * (id === 'sequoia' ? .03 : .06), U * T.person, ease(.8, .9, g));

  c.drawImage(framing(P, T.kind, W, H), 0, 0);
  sh = c.createRadialGradient(W * .38, H * .28, 0, W * .38, H * .28, Math.max(W, H) * .5); sh.addColorStop(0, css(P.glow, (season === 'golden' ? .1 : .24) * h)); sh.addColorStop(1, css(P.glow, 0)); c.globalCompositeOperation = 'screen'; c.fillStyle = sh; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  shade(c, W, H, o.light); return info;
}

/* ---------- the family forest ---------- */
/* every other tree stands a little further back */
export const forestSpots = count => Array.from({ length: count }, (_, i) => i % 2 ? { x: (i + .5) / count, y: .845, scale: .82 } : { x: (i + .5) / count, y: .9, scale: 1 });

/* Finished trees, small and pale behind the ones still growing. Only the latest few fit. */
export const PLANTED_SHOWN = 4;
/* single trees are kept, so when one grows the others aren't drawn again */
const standing = new Map();
function stand(tree, w, h) {
  const key = [w, h, tree.tree, tree.season, tree.growth.toFixed(4), tree.health.toFixed(3)].join();
  let one = standing.get(key);
  if (!one) { const cv = canvas(w, h), info = draw(cv, { ...tree, bare: true }); one = { cv, info }; if (standing.size >= 40) standing.delete(standing.keys().next().value); } else standing.delete(key);
  standing.set(key, one); return one;
}

export function drawForest(cv, { tree, season, trees, light }) {
  const T = TREES[tree] || TREES.rainforest, P = look(T, season), W = cv.width, H = cv.height, c = cv.getContext('2d'), gy = H * .83;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  c.drawImage(backdrop(P, T.kind, W, H, gy), 0, 0); stars(c, W, H, T.kind, light); c.drawImage(ground(P, W, H, gy), 0, 0);
  const spots = forestSpots(trees.length), w1 = Math.round(Math.min(H, W / trees.length * 1.7)), h1 = Math.round(H * .95), places = [];
  trees.forEach(({ planted = [] }, i) => planted.slice(-PLANTED_SHOWN).forEach((kind, k) => {
    const one = stand({ tree: kind, season, growth: 1, health: 1 }, w1, h1), size = .36 - k * .03, side = k % 2 ? -1 : 1;
    const x = clamp(spots[i].x + side * (.26 + .14 * (k >> 1)) / trees.length, .06, .94) * W;
    c.globalAlpha = .86; c.drawImage(one.cv, x - w1 * size / 2, gy + H * .004 - h1 * .83 * size, w1 * size, h1 * size); c.globalAlpha = 1;
  }));
  c.drawImage(framing(P, T.kind, W, H), 0, 0);
  for (const i of [...spots.keys()].sort((a, b) => spots[a].y - spots[b].y)) {
    /* seeds and seedlings are drawn larger, or nobody would find them in a full forest */
    const { x, y } = spots[i], scale = spots[i].scale * (1 + ease(1, 4, trees.length) * (1 - ease(.05, .5, trees[i].growth))), { cv: one, info } = stand({ season, tree: trees[i].tree, growth: trees[i].growth, health: trees[i].health }, w1, h1);
    const left = x * W - w1 * scale / 2, up = y * H - h1 * .83 * scale; c.drawImage(one, left, up, w1 * scale, h1 * scale);
    const at = q => ({ x: left + q.x * scale, y: up + q.y * scale }); places[i] = { x: x * W, y: y * H, B: info.B * scale, top: at(info.top), limb: at(info.limb) };
  }
  shade(c, W, H, light);
  return places;
}
