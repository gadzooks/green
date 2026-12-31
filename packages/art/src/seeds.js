/* What each kind of tree grows from. Every one is its own: a cone, a pod, an acorn or a fig.
   Each is drawn about `s` tall, resting on 0,0. */
import { clamp, css, leaf, lerp, mix, rng, TAU } from "./brush.js";
const glow = (c, x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, css(col, a)); g.addColorStop(1, css(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
/** Soft light from the upper left, laid over whatever is clipped. */
const round = (c, a, b, light, mid, dark) => { const g = c.createRadialGradient(-a * .4, -b * .45, 0, -a * .1, -b * .1, Math.max(a, b) * 1.35); g.addColorStop(0, light); g.addColorStop(.45, mid); g.addColorStop(1, dark); return g; };
const stalk = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[2], p[3], p[4], p[5]); c.stroke(); };
const shine = (c, x, y, a, b, r, k = .75) => { c.fillStyle = `rgba(255,250,232,${k})`; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };

function acorn(c, s) {
  c.rotate(-.3); c.translate(0, -s * .52);
  leaf(c, s * .06, -s * .5, -.55, s * .8, '#7fae3e', '#dbe58a', 'lobed'); 
  const nut = () => { c.beginPath(); c.moveTo(-s * .4, -s * .12); c.bezierCurveTo(-s * .46, s * .3, -s * .2, s * .5, -s * .05, s * .55); c.quadraticCurveTo(0, s * .66, s * .05, s * .55); c.bezierCurveTo(s * .2, s * .5, s * .46, s * .3, s * .4, -s * .12); c.closePath(); };
  c.save(); nut(); c.fillStyle = round(c, s * .4, s * .5, '#ffd08a', '#d98f3f', '#8a4a1e'); c.fill(); c.clip(); glow(c, s * .18, s * .4, s * .35, '#ffb765', .5); shine(c, -s * .2, s * .1, s * .05, s * .17, .18); shine(c, -s * .13, s * .34, s * .03, s * .045, .3, .5); c.restore();
  c.save(); c.beginPath(); c.moveTo(-s * .5, -s * .1); c.bezierCurveTo(-s * .52, -s * .5, -s * .2, -s * .56, 0, -s * .56); c.bezierCurveTo(s * .2, -s * .56, s * .52, -s * .5, s * .5, -s * .1); c.quadraticCurveTo(0, s * .06, -s * .5, -s * .1); c.fillStyle = round(c, s * .5, s * .6, '#c79a63', '#8f6539', '#533519'); c.fill(); c.clip();
  for (let j = 5; j >= 0; j--) for (let i = -5; i < 6; i++) { const y = -s * .56 + j * s * .1, x = (i + j % 2 / 2) * s * .125; c.fillStyle = css(mix('#d9ae76', '#5c3b1e', .28 + (x / s + .5) * .55)); c.beginPath(); c.ellipse(x, y + s * .05, s * .068, s * .075, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(62,36,16,.45)'; c.lineWidth = s * .014; c.stroke(); } c.restore();
  stalk(c, '#6b4a2a', s * .075, 0, -s * .54, 0, -s * .68, s * .09, -s * .74);
}
/* overlapping plates, back to front, so the cone has depth */
function sequoiaCone(c, s) {
  c.rotate(-.24); c.translate(0, -s * .5); const a = s * .4, b = s * .53;
  leaf(c, 0, -b * .96, -.35, s * .3, '#4f8a48', 0, 'thin'); leaf(c, 0, -b * .96, -.8, s * .24, '#6fa552', 0, 'thin');
  c.fillStyle = '#5f3216'; c.beginPath(); c.ellipse(0, 0, a, b, 0, 0, TAU); c.fill();
  const rows = 6; for (let j = 0; j < rows; j++) { const v = lerp(-.8, .84, j / (rows - 1)), half = Math.sqrt(1 - v * v), n = 4; for (const pass of [1, 0]) for (let i = 0; i <= n; i++) { const ang = ((i + (j % 2 ? .5 : 0)) / n - .5) * Math.PI * .94; if (Math.abs(ang) > 1.5 || (Math.abs(ang) > .8 ? 1 : 0) !== pass) continue;
    const x = Math.sin(ang) * a * half * .9, y = v * b, w = a * .36 * Math.max(.3, Math.cos(ang)) * (.4 + half * .62), h = b * .165, lit = clamp(.62 - Math.sin(ang) * .42 - v * .28);
    c.fillStyle = 'rgba(60,26,10,.55)'; c.beginPath(); c.ellipse(x, y + h * .35, w * 1.06, h * 1.02, 0, 0, TAU); c.fill();
    const g = c.createLinearGradient(x - w, y - h, x + w * .5, y + h); g.addColorStop(0, css(mix('#a4602c', '#ffd79a', lit))); g.addColorStop(1, css(mix('#7a3d18', '#d58a47', lit))); c.fillStyle = g; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * .7, y - h, x, y - h); c.quadraticCurveTo(x + w * .7, y - h, x + w, y); c.quadraticCurveTo(x + w * .6, y + h, x, y + h * 1.05); c.quadraticCurveTo(x - w * .6, y + h, x - w, y); c.fill();
    c.strokeStyle = css(mix('#6b3416', '#a86430', lit), .8); c.lineWidth = s * .018; c.beginPath(); c.moveTo(x - w * .55, y); c.quadraticCurveTo(x, y + h * .25, x + w * .55, y); c.stroke(); } }
  stalk(c, '#7a5632', s * .07, 0, -b * .92, 0, -b * 1.12, s * .07, -b * 1.2);
}
function cypressCone(c, s) {
  c.rotate(.12); c.translate(0, -s * .4); const R = s * .43;
  for (const [t, l] of [[-1.1, .44], [-.5, .36]]) { leaf(c, 0, -R * .9, t, s * l, '#3f7a48', 0, 'thin'); leaf(c, s * .06, -R * 1.05, t + .25, s * l * .6, '#79a85a', 0, 'thin'); }
  c.fillStyle = '#5a4128'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.save(); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip();
  const plates = [[0, -.02, .5], ...Array.from({ length: 6 }, (_, i) => { const t = i * TAU / 6 + .5; return [Math.cos(t) * .8, Math.sin(t) * .8, .44]; })];
  for (const [x, y, k] of plates) { const X = x * R, Y = y * R, q = k * R * .92, lit = clamp(.62 - x * .34 - y * .36), p = []; for (let i = 0; i < 6; i++) { const t = i * TAU / 6 + (x || y > 0 ? .5 : 0); p.push([X + Math.cos(t) * q, Y + Math.sin(t) * q]); }
    c.fillStyle = css(mix('#8f5f34', '#f0c68a', lit)); c.strokeStyle = c.fillStyle; c.lineJoin = 'round'; c.lineWidth = q * .22; c.beginPath(); p.forEach((e, i) => c[i ? 'lineTo' : 'moveTo'](...e)); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = css(mix('#6b4322', '#b98548', lit)); c.beginPath(); c.arc(X + q * .06, Y + q * .08, q * .24, 0, TAU); c.fill(); shine(c, X - q * .06, Y - q * .04, q * .1, q * .08, 0, .55 * lit); }
  c.fillStyle = round(c, R, R, 'rgba(255,248,220,.3)', 'rgba(255,240,200,0)', 'rgba(50,28,12,.5)'); c.fillRect(-R, -R, R * 2, R * 2); c.restore();
  stalk(c, '#6b5236', s * .07, 0, -R * .95, 0, -R * 1.2, s * .05, -R * 1.32);
}
/* a pod bursting with silk, with its little dark seeds */
function kapok(c, s) {
  c.rotate(-.32); c.translate(0, -s * .46); const a = s * .33, b = s * .56, r = rng(4);
  const husk = (sd, l, m, d) => { c.beginPath(); c.moveTo(0, b); c.bezierCurveTo(sd * a * 1.5, b * .6, sd * a * 1.75, -b * .5, sd * a * .72, -b * 1.02); c.bezierCurveTo(sd * a * .8, -b * .3, sd * a * .5, b * .4, 0, b); c.closePath(); const g = c.createLinearGradient(-a * 1.4, 0, a * 1.4, 0); g.addColorStop(0, l); g.addColorStop(.5, m); g.addColorStop(1, d); c.fillStyle = g; c.fill(); };
  c.fillStyle = '#6b4526'; c.beginPath(); c.ellipse(0, -b * .05, a * .95, b * .9, 0, 0, TAU); c.fill();
  const puffs = Array.from({ length: 26 }, (_, i) => { const t = i / 26, y = lerp(b * .55, -b * .98, t), w = a * (.35 + .75 * Math.sin(Math.PI * (.2 + t * .62))); return [(r() - .5) * 1.3 * w, y, a * (.3 + .22 * r())]; });
  for (const [x, y, q] of puffs) { c.fillStyle = '#e4dccb'; c.beginPath(); c.arc(x + q * .1, y + q * .16, q, 0, TAU); c.fill(); }
  for (const [x, y, q] of puffs) { const g = c.createRadialGradient(x - q * .3, y - q * .35, 0, x, y, q); g.addColorStop(0, '#ffffff'); g.addColorStop(.6, 'rgba(255,251,240,.95)'); g.addColorStop(1, 'rgba(244,234,214,.1)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, q, 0, TAU); c.fill(); }
  for (const [x, y] of [[-.02, -.74], [.3, -.3], [.02, .08]]) { c.fillStyle = '#4a2f1c'; c.beginPath(); c.ellipse(x * a, y * b, s * .034, s * .045, .4, 0, TAU); c.fill(); shine(c, x * a - s * .01, y * b - s * .015, s * .01, s * .013, 0, .7); }
  husk(1, '#b9793f', '#a3642f', '#6b3d1c'); husk(-1, '#edb877', '#c98a4a', '#9c6230'); 
  stalk(c, '#7a5632', s * .07, 0, b * .96, s * .01, b * 1.08, s * .05, b * 1.14);
}
/* a pair of ripe figs on their leaf */
function fig(c, s) {
  c.translate(0, -s * .36);
  leaf(c, s * .02, -s * .3, -.5, s * .82, '#4f9a45', '#cfe08a'); leaf(c, 0, -s * .3, -2.5, s * .62, '#3b7f3c', '#a9c86a');
  for (const [x, y, k, t] of [[s * .27, s * .08, .72, .3], [-s * .12, 0, 1, -.16]]) { c.save(); c.translate(x, y); c.rotate(t); const R = s * .36 * k; c.beginPath(); c.moveTo(0, -R * 1.18); c.bezierCurveTo(R * .5, -R * 1.02, R * 1.05, -R * .5, R, R * .15); c.bezierCurveTo(R * .95, R * .85, R * .4, R, 0, R); c.bezierCurveTo(-R * .4, R, -R * .95, R * .85, -R, R * .15); c.bezierCurveTo(-R * 1.05, -R * .5, -R * .5, -R * 1.02, 0, -R * 1.18); c.closePath(); c.fillStyle = round(c, R, R, '#ffb27a', '#e2553c', '#8f1f34'); c.fill(); c.save(); c.clip();
    glow(c, R * .35, R * .7, R * .7, '#ff9a6a', .4); const r = rng(9); for (let i = 0; i < 22; i++) { c.fillStyle = `rgba(255,226,170,${.25 + r() * .35})`; c.beginPath(); c.arc((r() * 2 - 1) * R * .9, (r() * 2 - 1) * R * .85, R * .035, 0, TAU); c.fill(); } shine(c, -R * .42, -R * .2, R * .1, R * .27, .3, .7); c.restore();
    c.fillStyle = '#8a9a4a'; for (const q of [-.5, 0, .5]) { c.beginPath(); c.ellipse(q * R * .5, -R * 1.02, R * .24, R * .15, q, 0, TAU); c.fill(); } stalk(c, '#7a8a42', s * .06, 0, -R * 1.1, 0, -R * 1.3, R * .1, -R * 1.45); c.restore(); }
}

const SEEDS = { oak: acorn, rainforest: kapok, banyan: fig, sequoia: sequoiaCone, cypress: cypressCone };
export function seed(c, tree, x, y, s) { c.save(); c.translate(x, y); SEEDS[tree](c, s); c.restore(); }
