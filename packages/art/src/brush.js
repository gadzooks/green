/* Small drawing tools shared by the trees and their scenery. */
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const rgb = c => Array.isArray(c) ? c : [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return a.map((v, i) => lerp(v, b[i], t)); };
export const css = (c, a = 1) => { c = rgb(c); return `rgba(${c.map(Math.round)},${a})`; };
export const ramp = (stops, t) => { t = clamp(t) * (stops.length - 1); const i = Math.min(stops.length - 2, t | 0); return mix(stops[i], stops[i + 1], t - i); };

/* polygon strip along a path, from fraction a to b across its width (-1 left, 1 right) */
export function ribbon(c, p, a, b, fill) {
  c.beginPath();
  p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q.x + q.nx * q.w * a, q.y + q.ny * q.w * a));
  for (let i = p.length; i--;) c.lineTo(p[i].x + p[i].nx * p[i].w * b, p[i].y + p[i].ny * p[i].w * b);
  c.closePath(); c.fillStyle = fill; c.fill();
}
export function path(x, y, len, N, angle, width) {
  const p = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N, a = angle(s);
    if (i) { x += Math.sin(a) * len / N; y -= Math.cos(a) * len / N; }
    p.push({ x, y, a, nx: Math.cos(a), ny: Math.sin(a), w: width(s) / 2 });
  }
  return p;
}
export function leaf(c, x, y, rot, L, col, rib, kind) {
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
export const canvas = (w, h) => makeCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
