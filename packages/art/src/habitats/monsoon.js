/* A lake in India's monsoon forest. It belongs to the banyan. */
import { clamp, css, mix, path, ribbon, rng, TAU } from "../brush.js";
import { cloud, crown, land, mist, noise, palm, sky, spread, toner } from "./paint.js";
import { grasses, tropical } from "./plants.js";

const palette = {
  name: 'Monsoon forest',
  sky: ['#2f7f86', '#9ccfb8', '#ffe9bd'], glow: '#fff2cc', far: '#9cc7ae', near: '#1d5a45',
  ground: ['#8aa143', '#3f632c', '#14291a'], tuft: ['#3a6a2c', '#d3d765'], fern: ['#164a2c', '#6aa345'], flower: ['#ff9a5c', '#ffe9f0'], mote: '#fff4c4', snow: 0,
};

/** a lake in the monsoon forest, with an old stone pavilion and tall rain clouds */
function landscape(c, P, W, H, gy) {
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
}

/** What leans in from the edges, close to the viewer. */
function front(f) {
  tropical(f, [[-.02, 1.05, 1.15, .7], [.05, 1.07, .9, .15], [1.02, 1.05, 1.2, -.7], [.94, 1.08, .95, -.1]]); grasses(f, [[.14, .55, 1], [.86, .55, 1]]);
}

export default { palette, landscape, front };
