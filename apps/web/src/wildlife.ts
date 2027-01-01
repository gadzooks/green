/** The shared animals, and where everyone goes. Each is drawn 1 unit tall, feet at 0,0, facing right. From the owner's prototype. */
import type { Drawn, Place } from "@grow/art";
import { type Animal, CONFIG, type Guest, HABITAT_ANIMALS, SHARED_ANIMALS, type SharedAnimal, type TreeKind } from "@grow/engine";
import { type HabitatAnimalArt, scaleOf } from "./habitats/animal.ts";
import { HABITAT_ANIMAL_NAMES, HABITAT_ART } from "./habitats/index.ts";
import type { Dash, Shy } from "./shy.ts";
import { abs, blink, clamp, type Ctx, el, eye, line, shape, sin, sm } from "./sketch.ts";

type Drawing = keyof typeof ART;
/** How far each animal has walked in, from 0 to 1. */
export type Arrivals = Partial<Record<Animal, number>>;
const SHARED_NAMES: Record<SharedAnimal, string> = {
  butterfly: "butterflies", rabbit: "a rabbit", bird: "a songbird", squirrel: "a squirrel", fawn: "a baby deer", owl: "an owl",
};
export const ANIMAL_NAMES = {
  ...SHARED_NAMES,
  ...Object.fromEntries(HABITAT_ANIMAL_NAMES.map((name) => [name, HABITAT_ART[name].name])),
} as Record<Animal, string>;

export const GUEST_NAMES: Record<Guest, string> = { ladybug: "a ladybug", snail: "a snail", dragonfly: "a dragonfly", hedgehog: "a hedgehog" };
/* each drawn 1 unit tall, feet at 0,0, facing right */
const ART = {
  ladybug(c: Ctx, t: number) {
    const s = sin(t * 14) * .04; for (const x of [-.3, 0, .28]) line(c, '#1d1210', .06, `M${x} -.2L${x - .06 + s} 0`);
    el(c, .52, -.36, .2, .2, 0, '#1d1210'); el(c, .6, -.44, .05, .05, 0, '#fff'); line(c, '#1d1210', .035, 'M.6 -.52Q.64 -.72 .76 -.74M.5 -.55Q.5 -.74 .6 -.82');
    shape(c, '#d9322b', 'M-.56 -.14C-.56 -.92 .46 -.92 .46 -.14Z'); shape(c, '#f0665a', 'M-.4 -.44C-.3 -.72 -.02 -.76 .1 -.7C-.1 -.64 -.28 -.56 -.4 -.44Z'); line(c, '#1d1210', .035, 'M-.05 -.72V-.14');
    for (const [x, y, r] of [[-.34, -.32, .09], [-.2, -.56, .07], [.14, -.54, .08], [.24, -.28, .09]] as const) el(c, x, y, r, r, 0, '#1d1210');
  },
  snail(c: Ctx, t: number) {
    const s = sin(t * 1.6) * .05; shape(c, '#d8b48a', `M${-.78 - s} 0C-.6 -.14 -.2 -.18 .3 -.16C.44 -.2 .42 -.5 .56 -.56C.76 -.6 .84 -.42 .74 -.26C.68 -.12 .62 0 .5 0Z`);
    line(c, '#d8b48a', .05, `M.6 -.52L${.58 + s} -.84M.7 -.5L${.8 + s} -.8`); el(c, .58 + s, -.86, .045, .045, 0, '#1d1210'); el(c, .8 + s, -.82, .045, .045, 0, '#1d1210');
    el(c, -.12, -.46, .4, .4, 0, '#a85f3a'); el(c, -.14, -.48, .31, .31, 0, '#c98450'); line(c, '#7a3f24', .055, 'M.2 -.44C.18 -.14 -.4 -.16 -.4 -.5C-.38 -.76 .02 -.74 .02 -.5C0 -.34 -.24 -.36 -.22 -.52');
  },
  dragonfly(c: Ctx, t: number) {
    const f = .55 + .45 * abs(sin(t * 24)); for (const [r, l] of [[-.5, .82], [-.15, .7]] as const) for (const s of [-1, 1]) { c.save(); c.translate(.12, -.5); c.scale(1, s * f); c.rotate(r - .9); el(c, 0, -l * .55, .12, l * .5, 0, 'rgba(214,240,255,.72)'); c.restore(); }
    line(c, '#2c8f9c', .09, 'M.1 -.5L-.85 -.42'); line(c, '#7fd6d8', .035, 'M.05 -.52L-.8 -.44'); el(c, .16, -.5, .17, .11, 0, '#1f6f7c'); el(c, .36, -.5, .11, .11, 0, '#2c8f9c'); el(c, .41, -.54, .05, .06, 0, '#14313a');
  },
  hedgehog(c: Ctx, t: number) {
    const n = sin(t * 7) * (sin(t * .8) > .3 ? .02 : 0); line(c, '#5a3f30', .09, 'M-.35 -.12V-.02M-.1 -.1V-.02M.25 -.1V-.02');
    shape(c, '#e8cba4', `M.1 -.12C.1 -.5 .4 -.6 .56 -.4L${.86 + n} -.24C${.84 + n} -.14 .5 -.06 .1 -.06Z`);
    shape(c, '#6b4b38', 'M-.72 -.12L-.86 -.28L-.72 -.3L-.82 -.5L-.64 -.48L-.66 -.7L-.48 -.64L-.44 -.86L-.28 -.76L-.18 -.96L-.06 -.8L.08 -.92L.14 -.74L.32 -.78L.32 -.6L.46 -.56C.3 -.46 .22 -.3 .24 -.08L-.6 -.06Z');
    for (const [x, y] of [[-.55, -.3], [-.4, -.5], [-.2, -.62], [.02, -.6], [-.3, -.28], [-.08, -.38], [.12, -.44]] as const) line(c, '#b08c6c', .03, `M${x} ${y}l-.06 -.12`);
    el(c, .38, -.5, .08, .09, 0, '#c9a27c'); el(c, .88 + n, -.22, .045, .04, 0, '#1d1210'); eye(c, .56, -.32, .04, blink(t, 1));
  },
  fox(c: Ctx, t: number, walk = 0) {
    const a = '#d9682b', d = '#8f3a1a', w = '#fdeedb', s = walk ? sin(t * 9) * .1 : 0;
    c.save(); c.translate(-.36, -.42); c.rotate(sin(t * 2) * .08); shape(c, a, 'M.06 -.06C-.16 -.2 -.44 -.16 -.62 .06C-.5 .2 -.2 .18 .06 .1Z'); shape(c, w, 'M-.42 -.06C-.52 -.03 -.58 .02 -.62 .06C-.55 .14 -.46 .15 -.38 .15C-.4 .08 -.38 0 -.42 -.06Z'); c.restore();
    line(c, d, .075, `M-.26 -.3L${-.28 - s} -.03M.2 -.3L${.22 + s} -.03`); shape(c, a, 'M-.42 -.4C-.4 -.6 -.1 -.56 .1 -.56C.3 -.58 .36 -.34 .24 -.27C0 -.22 -.38 -.2 -.42 -.4Z'); line(c, a, .08, `M-.32 -.28L${-.32 + s} -.1M.14 -.28L${.14 - s} -.1`); line(c, '#3a201a', .08, `M${-.32 + s} -.1L${-.32 + s} -.03M${.14 - s} -.1L${.14 - s} -.03`);
    shape(c, w, 'M.22 -.58C.34 -.5 .32 -.34 .22 -.28C.16 -.36 .16 -.5 .22 -.58Z'); shape(c, a, 'M.12 -.7L.12 -.96L.28 -.82L.38 -.82L.5 -.95L.5 -.7C.52 -.62 .62 -.58 .68 -.54C.62 -.46 .44 -.44 .32 -.46C.2 -.48 .1 -.58 .12 -.7Z'); shape(c, w, 'M.68 -.54C.62 -.46 .44 -.44 .32 -.46C.4 -.52 .5 -.58 .56 -.6Z'); shape(c, d, 'M.15 -.76L.15 -.89L.24 -.8Z'); el(c, .67, -.55, .025, .02, 0, '#1d1210'); eye(c, .43, -.66, .03, blink(t, 2));
  },
  fawn(c: Ctx, t: number, graze = 0) {
    const far = '#8f5429', coat = '#c57d42', lit = '#dd9c5c', cream = '#f7e4c4', hoof = '#3a241b';
    for (const [x, k, q] of [[-.17, -.02, far], [.17, .03, far], [-.23, .02, coat], [.22, -.01, coat]] as const) { line(c, q, .05, `M${x} -.42L${x + k - .015} -.21`); line(c, q, .034, `M${x + k - .015} -.21L${x + k} -.03`); line(c, hoof, .038, `M${x + k} -.03L${x + k + .01} -.008`); }
    const wag = sin(t * 9) * (sin(t * .8) > .55 ? .25 : 0); c.save(); c.translate(-.3, -.56); c.rotate(wag); shape(c, coat, 'M.03 -.04Q-.1 -.05 -.09 .09Q-.02 .09 .04 .05Z'); shape(c, cream, 'M-.02 0Q-.09 0 -.085 .09Q-.03 .08 0 .04Z'); c.restore();
    shape(c, coat, 'M-.31 -.5C-.33 -.66 -.2 -.69 -.08 -.65C.04 -.63 .12 -.68 .22 -.66C.33 -.63 .32 -.44 .22 -.39C.08 -.36 -.06 -.38 -.16 -.36C-.27 -.34 -.31 -.42 -.31 -.5Z');
    shape(c, cream, 'M-.17 -.37C-.05 -.42 .1 -.42 .2 -.4C.08 -.35 -.06 -.37 -.17 -.37Z'); shape(c, lit, 'M-.27 -.59C-.2 -.68 -.1 -.65 -.05 -.63C.06 -.61 .14 -.66 .22 -.64C.1 -.59 -.1 -.61 -.27 -.59Z');
    for (const [x, y] of [[-.24, -.56], [-.17, -.6], [-.1, -.58], [-.2, -.5], [-.12, -.51], [-.03, -.56], [.04, -.59], [-.04, -.49], [.05, -.52], [.12, -.57]] as const) el(c, x, y, .017, .013, 0, cream);
    c.save(); c.translate(.23, -.56); c.rotate(graze * 1.75); shape(c, coat, 'M-.1 .02C-.03 -.08 .02 -.17 .05 -.28L.16 -.25C.14 -.12 .13 .02 .06 .12Z'); shape(c, cream, 'M.155 -.22C.14 -.1 .12 .01 .07 .09C.09 -.02 .1 -.12 .11 -.22Z');
    c.translate(.1, -.3); c.rotate(-graze * .75 + sin(t * .7) * .04); const f = sin(t * 11) * (sin(t * 1.3) > .8 ? .2 : 0);
    c.save(); c.translate(-.05, -.06); c.rotate(-.5 + f); shape(c, far, 'M0 .03C-.1 .01 -.17 -.05 -.2 -.12C-.1 -.13 -.02 -.08 .03 -.02Z'); c.restore();
    shape(c, coat, 'M-.09 .02C-.1 -.09 -.01 -.13 .07 -.1C.13 -.07 .19 -.02 .21 .03C.21 .07 .15 .08 .1 .07C.02 .08 -.07 .09 -.09 .02Z'); shape(c, cream, 'M.21 .03C.21 .07 .15 .08 .1 .07C.06 .075 .01 .075 -.02 .06C.06 .05 .13 .04 .16 .015Z'); el(c, .203, .022, .021, .017, .3, '#241816');
    c.save(); c.translate(-.02, -.08); c.rotate(.1 - f); shape(c, coat, 'M.02 .03C-.07 0 -.13 -.09 -.13 -.18C-.04 -.16 .04 -.08 .05 0Z'); shape(c, '#eeb99a', 'M.01 0C-.05 -.03 -.09 -.08 -.1 -.14C-.04 -.12 .02 -.06 .03 0Z'); c.restore();
    el(c, .06, -.022, .036, .034, 0, cream); eye(c, .064, -.024, .026, blink(t, 1)); c.restore();
  },
  rabbit(c: Ctx, t: number) {
    const a = '#a88a6c', b = '#c9ad8b', w = '#f8eee0', tw = sin(t * 13) * (sin(t * .9) > .6 ? .06 : 0);
    el(c, -.4, -.22, .12, .11, 0, w);
    for (const [k, q] of [[-.08, '#8b6f55'], [.04, a]] as const) { c.save(); c.translate(.2 + k, -.6); c.rotate(-.12 + k + tw); shape(c, q, 'M-.05 .03C-.1 -.16 -.07 -.36 .01 -.4C.08 -.34 .09 -.14 .05 .03Z'); if (k > 0) shape(c, '#efb7a4', 'M-.02 -.02C-.05 -.15 -.03 -.28 .01 -.33C.05 -.27 .05 -.12 .02 -.02Z'); c.restore(); }
    shape(c, a, 'M-.4 -.05C-.46 -.34 -.24 -.5 -.02 -.44C.2 -.42 .28 -.2 .24 -.02L-.34 0Z'); shape(c, b, 'M-.36 -.02C-.4 -.24 -.24 -.35 -.12 -.28C.02 -.2 .02 -.06 -.04 0L.02 0Q.06 .02 .02 .01L-.34 .01Z');
    shape(c, w, 'M.1 -.34C.2 -.3 .27 -.16 .23 -.02L.12 -.02C.14 -.14 .13 -.24 .1 -.34Z'); line(c, b, .07, 'M.17 -.12L.2 -.03L.26 -.03'); el(c, .22, -.5, .17, .145, .15, b); el(c, .32, -.45, .085, .07, .1, w); el(c, .398, -.478 + sin(t * 9) * .005, .022, .017, 0, '#c9736a'); eye(c, .25, -.53, .036, blink(t, 2));
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = .008; for (const y of [-.02, .02]) { c.beginPath(); c.moveTo(.34, -.44); c.lineTo(.48, -.45 + y * 1.5); c.stroke(); }
  },
  bird(c: Ctx, t: number) {
    const sing = sin(t * 1.1) > .5 ? abs(sin(t * 12)) : 0; line(c, '#4b352a', .035, 'M-.03 -.2L-.02 0M.09 -.2L.1 0');
    shape(c, '#234f7a', 'M-.28 -.34L-.72 -.1L-.66 -.02L-.18 -.22Z'); shape(c, '#3d86c6', 'M-.34 -.4C-.26 -.66 -.02 -.7 .1 -.88C.24 -1.06 .5 -.98 .48 -.76C.46 -.62 .42 -.5 .36 -.38C.24 -.12 -.18 -.1 -.34 -.4Z'); shape(c, '#f08a42', 'M.4 -.72C.44 -.5 .36 -.3 .22 -.2C.08 -.12 .02 -.2 .08 -.34C.16 -.5 .24 -.66 .4 -.72Z'); shape(c, '#fff3df', 'M.2 -.19C.08 -.11 -.1 -.14 -.2 -.22C-.06 -.22 .04 -.26 .08 -.3Z');
    shape(c, '#235d92', 'M-.4 -.3C-.34 -.52 -.1 -.62 .06 -.54C.1 -.36 -.1 -.2 -.4 -.3Z'); shape(c, '#6fb0e4', 'M-.2 -.53C-.1 -.6 0 -.58 .05 -.54C-.02 -.48 -.12 -.48 -.2 -.53Z');
    c.save(); c.translate(.46, -.8); c.rotate(-sing * .25); shape(c, '#f5b63c', 'M0 -.05L.17 .01L0 .03Z'); c.restore(); shape(c, '#d9942a', `M.46 -.78L${.6 - sing * .03} ${-.77 + sing * .07}L.45 -.74Z`); eye(c, .34, -.83, .042, blink(t, .5));
    if (sing > .1) { c.globalAlpha *= .8; c.fillStyle = '#fff8dc'; for (let i = 0; i < 2; i++) { const k = (t * .7 + i * .5) % 1, x = .75 + k * .5, y = -.95 - k * .6 - i * .1; el(c, x, y, .055, .042, -.3, '#fff8dc'); line(c, '#fff8dc', .022, `M${x + .05} ${y}L${x + .05} ${y - .22}L${x + .13} ${y - .18}`); } }
  },
  squirrel(c: Ctx, t: number, run = 0) {
    const a = '#b4582a', d = '#83391b', l = '#e08a4c', w = '#fbe6cb';
    if (run) { const s = sin(t * 22) * .1; c.save(); c.translate(-.34, -.3); c.rotate(s * .8); shape(c, d, 'M.04 .08C-.2 .2 -.5 .1 -.72 -.1C-.8 -.28 -.6 -.36 -.44 -.26C-.24 -.2 -.1 -.16 .06 -.1Z'); shape(c, l, 'M-.05 0C-.26 .06 -.48 .02 -.66 -.14C-.5 -.24 -.24 -.1 -.05 0Z'); c.restore(); line(c, d, .07, `M-.24 -.2L${-.32 - s} -.02M.2 -.2L${.3 + s} -.02`); shape(c, a, 'M-.4 -.24C-.38 -.46 -.1 -.46 .14 -.4C.32 -.4 .32 -.16 .16 -.13C-.06 -.1 -.38 -.06 -.4 -.24Z'); line(c, a, .075, `M-.28 -.18L${-.2 + s} -.02M.14 -.18L${.2 - s} -.02`); el(c, .36, -.38, .15, .115, .15, a); shape(c, a, 'M.27 -.46L.27 -.6L.37 -.48Z'); el(c, .43, -.345, .07, .05, .1, w); el(c, .505, -.37, .018, .015, 0, '#241513'); eye(c, .39, -.41, .028); return; }
    const n = sin(t * 14) * .012 * (sin(t * .9) > -.2 ? 1 : 0), q = sin(t * 1.6) * .05; c.save(); c.translate(-.16, -.06); c.rotate(q); shape(c, d, 'M.04 .04C-.36 .1 -.5 -.2 -.4 -.5C-.32 -.78 -.5 -.86 -.44 -.98C-.2 -1.08 -.02 -.86 -.08 -.6C-.12 -.4 0 -.3 .08 -.14Z'); shape(c, l, 'M-.08 -.02C-.32 -.04 -.38 -.26 -.3 -.5C-.24 -.7 -.32 -.84 -.34 -.92C-.16 -.94 -.1 -.76 -.16 -.58C-.22 -.38 -.14 -.2 -.08 -.02Z'); c.restore();
    shape(c, a, 'M-.24 0C-.32 -.26 -.16 -.52 .06 -.54C.24 -.5 .28 -.2 .2 0Z'); shape(c, w, 'M.1 -.48C.24 -.42 .27 -.18 .2 -.02L.1 -.02C.14 -.18 .06 -.34 .1 -.48Z'); shape(c, l, 'M-.2 0C-.26 -.2 -.08 -.28 .02 -.18C.1 -.1 .08 0 .06 0Z'); el(c, .1, -.02, .13, .035, 0, d);
    el(c, .12, -.64, .165, .14, .1, a); shape(c, a, 'M0 -.72L-.02 -.92L.11 -.77Z'); shape(c, d, 'M.1 -.76L.13 -.92L.2 -.75Z'); el(c, .21, -.59, .085, .065, .1, w); el(c, .29, -.62, .02, .017, 0, '#241513'); eye(c, .15, -.68, .034, blink(t, 3));
    c.save(); c.translate(.29, -.42 + n); el(c, 0, .02, .055, .07, 0, '#d49344'); shape(c, '#6b4a2a', 'M-.07 -.01Q0 -.1 .07 -.01Z'); c.restore(); line(c, a, .06, `M.1 -.38L.25 ${-.38 + n}`);
  },
  owl(c: Ctx, t: number) {
    const b = '#7a5a44', l = '#c7a583', w = '#f6e7cd', turn = sin(t * .5) * .035; line(c, '#e3a83c', .045, 'M-.1 -.03L-.1 .01M-.04 -.03L-.04 .01M.06 -.03L.06 .01M.12 -.03L.12 .01');
    shape(c, b, 'M-.3 -.62C-.36 -.24 -.24 -.02 0 -.02C.24 -.02 .36 -.24 .3 -.62Z'); shape(c, w, 'M-.17 -.56C-.2 -.24 -.12 -.06 0 -.06C.12 -.06 .2 -.24 .17 -.56Z'); for (let j = 0; j < 4; j++) for (let i = -1; i < 2; i++) line(c, l, .025, `M${i * .1 - .035 + (j % 2) * .04} ${-.44 + j * .09}q.035 .045 .07 0`);
    shape(c, '#5a3f30', 'M-.3 -.6C-.4 -.36 -.32 -.12 -.18 -.06C-.2 -.26 -.18 -.44 -.2 -.6ZM.3 -.6C.4 -.36 .32 -.12 .18 -.06C.2 -.26 .18 -.44 .2 -.6Z'); c.save(); c.translate(turn, 0);
    shape(c, b, 'M-.32 -.98C-.26 -.94 -.14 -.93 0 -.92C.14 -.93 .26 -.94 .32 -.98C.36 -.8 .36 -.52 0 -.5C-.36 -.52 -.36 -.8 -.32 -.98Z'); for (const s of [-1, 1]) { el(c, s * .14, -.72, .15, .16, 0, w); el(c, s * .13, -.72, .095, .095, 0, '#f7b733'); eye(c, s * .125, -.72, .058, blink(t, 0)); } shape(c, '#e08c2c', 'M-.04 -.68L.04 -.68L0 -.57Z'); c.restore();
  },
  butterfly(c: Ctx, t: number, k = 0) { const f = .25 + .75 * abs(sin(t * 9 + k)), p = [['#ff9a3d', '#ffd675'], ['#5aa9f0', '#c3e4ff'], ['#f06a9c', '#ffc4d9']][k % 3] as [string, string]; for (const s of [-1, 1]) { c.save(); c.scale(s * f, 1); shape(c, p[0], 'M0 -.5C.2 -1.05 .75 -1 .62 -.6C.56 -.42 .2 -.42 0 -.45ZM0 -.45C.3 -.45 .56 -.3 .42 -.1C.28 .06 .06 -.15 0 -.35Z'); shape(c, p[1], 'M.14 -.6C.26 -.86 .54 -.84 .48 -.64C.42 -.52 .24 -.52 .14 -.6Z'); el(c, .27, -.22, .08, .08, 0, p[1]); c.restore(); } line(c, '#2a1c1a', .07, 'M0 -.62L0 -.22'); line(c, '#2a1c1a', .025, 'M0 -.62Q-.04 -.78 -.13 -.84M0 -.62Q.04 -.78 .13 -.84'); },
  flying(c: Ctx, t: number) { const f = sin(t * 11); shape(c, '#235d92', `M-.1 0Q-.3 ${-.5 * f} -.5 ${-.62 * f}Q.05 ${-.5 * f} .2 0Z`); shape(c, '#3d86c6', 'M-.5 .06C-.3 -.12 .1 -.18 .4 -.06C.3 .12 -.1 .14 -.5 .06Z'); shape(c, '#f08a42', 'M.36 -.02C.24 .1 0 .1 -.12 .07C.06 .03 .2 0 .36 -.02Z'); shape(c, '#f5b63c', 'M.39 -.07L.52 -.03L.38 0Z'); el(c, .3, -.06, .02, .02, 0, '#1d1210'); shape(c, '#6fb0e4', `M-.12 0Q-.2 ${-.55 * f} -.32 ${-.78 * f}Q.16 ${-.55 * f} .18 0Z`); }
};
/** Who may run from a finger in this picture, and the one being drawn. Null where animals only stand, such as in exported pictures. */
let herd: { shy: Shy; of: string } | null = null;
let current: { name: string; dash: Dash | null } | null = null;
/** Around the drawing of one animal, with its shadow: moves both while it runs. */
function alive(c: Ctx, name: string, paint: () => void) {
  if (!herd) return paint();
  const id = herd.of + name;
  current = { name: id, dash: herd.shy.dash(id) };
  c.save(); c.translate(current.dash?.x ?? 0, 0); paint(); c.restore();
  current = null;
}
/** Lets the animals drawn by `paint` run from a finger. `of` tells apart those beside different trees. */
export function startled(shy: Shy, of: string, paint: () => void) { herd = { shy, of }; paint(); herd = null; }
/** How high those that can fly go, in their own heights. */
const FLIES: Partial<Record<Drawing, number>> = { bird: 2, butterfly: 3, dragonfly: 1.5, owl: .8 };
export function put(c: Ctx, name: Drawing, x: number, y: number, s: number, flip: boolean, alpha: number, t: number, extra?: number) {
  if (alpha <= 0) return;
  const dash = current?.dash, up = dash ? dash.hop + dash.away * (FLIES[name] ?? 0) : 0;
  c.save(); c.globalAlpha = alpha; c.translate(x, y - up * s); c.scale((dash ? dash.left : flip) ? -s : s, s); current && herd!.shy.mark(current.name, c);
  ART[dash && name === 'bird' && dash.away > .03 ? 'flying' : name](c, t, dash && name === 'squirrel' ? 1 : extra); c.restore();
}
const shade = (c: Ctx, x: number, y: number, w: number, a: number) => { c.save(); c.globalAlpha = a * .34; el(c, x, y, w, w * .16, 0, '#06140d'); c.restore(); };
/** Every visitor around one large tree. `on` says how far each has arrived, from 0 to 1. */
export function visitors(c: Ctx, W: number, H: number, I: Drawn, on: Arrivals, t: number) {
  const k = W / I.W, gy = I.gy * k, B = I.B * k, cx = W / 2, top = { x: I.top.x * k, y: I.top.y * k }, tr = I.trunk;
  const p = (n: SharedAnimal) => sm(0, 1, on[n] ?? 0);
  habitatAnimals(c, W, H, I, on, t, "back");
  let a = p('owl'); if (a) alive(c, 'owl', () => put(c, 'owl', I.limb.x * k, I.limb.y * k - (1 - a) * B * .5, B * .2, false, a, t));
  a = p('bird'); if (a) { const out = (1 - a) * W * .6, hop = Math.max(0, sin(t * 1.7) - .93) * B * .5; alive(c, 'bird', () => put(c, a < 1 ? 'flying' : 'bird', top.x + out, top.y + B * .015 - hop - (1 - a) * H * .15, B * (a < 1 ? .2 : .135), a < 1, 1, t));
    for (let i = 0; i < 3; i++) { const q = (t * .035 + i * .06 + .2) % 1.6; if (q < 1.15) put(c, 'flying', (q - .08) * W, H * (.2 + i * .035 + sin(q * 7 + i) * .035), B * (.085 - i * .012), false, a * .85, t + i * .3); } }
  a = p('squirrel'); if (a) { const s = B * .2, q = t % 17, base = { x: tr[0]!.x * k, y: gy + H * .03 }, sit = cx + B * .52 + (1 - a) * W * .5, climb = I.climbTo !== null, y1 = (I.climbTo ?? 0) * k;
    const run = q < 7 ? 0 : q < 8.2 ? (q - 7) / 1.2 : q > 15.8 ? 1 - (q - 15.8) / 1.2 : 1, up = climb ? q < 8.2 ? 0 : q < 10.4 ? (q - 8.2) / 2.2 : q < 13 ? 1 : q < 15.8 ? 1 - (q - 13) / 2.8 : 0 : 0;
    if (a < 1 || !run) alive(c, 'squirrel', () => { shade(c, sit, gy + H * .062, s * .5, a); put(c, 'squirrel', sit, gy + H * .06, s, true, a, t, a < 1 ? 1 : 0); });
    else if (!climb || (q < 8.2 || q > 15.8)) { const x = sit + (base.x + (climb ? 0 : B * .1) - sit) * run, idle = !climb && q > 8.2 && q < 15.8; alive(c, 'squirrel', () => put(c, 'squirrel', x, gy + H * (.06 - .03 * run), s, q < 15.8, 1, t, idle ? 0 : 1)); }
    else { const y = base.y + (y1 - base.y) * up, i = clamp((gy - y) / (gy - tr[16]!.y * k)) * 16, m = tr[Math.round(i)]!; c.save(); c.translate(m.x * k + s * .28, y); c.rotate(q < 13 ? -Math.PI / 2 : Math.PI / 2); c.scale(s, q < 13 ? s : -s); ART.squirrel(c, q > 10.4 && q < 13 ? 0 : t, 1); c.restore(); } }
  a = p('fawn'); if (a) { const s = B * .46, x = cx + B * .98 + (1 - a) * W * .5, y = gy + H * .105 + abs(sin(t * 8)) * (a < 1 ? -B * .02 : 0), q = t % 13; alive(c, 'fawn', () => { shade(c, x, y, s * .42, a); put(c, 'fawn', x, y, s, true, a, t, a < 1 || current?.dash ? 0 : sm(6, 7.2, q) * (1 - sm(11, 12, q))); }); }
  a = p('rabbit'); if (a) { const s = B * .21, q = t % 9, hop = q < 1.8 ? q / 1.8 : 1, side = Math.floor(t / 9) % 2, from = side ? .16 : 0, to = side ? 0 : .16, x = cx - B * (.98 - from - (to - from) * hop) - (1 - a) * W * .4, j = (hop < 1 || a < 1) ? abs(sin(t * 7)) * B * .05 : 0; alive(c, 'rabbit', () => { shade(c, x, gy + H * .112, s * .4, a); put(c, 'rabbit', x, gy + H * .11 - j, s, side === 1, a, t); }); }
  a = p('butterfly'); if (a) for (let i = 0; i < 3; i++) { const w = t * (.35 + i * .07) + i * 2.1, r = B * (.4 + .12 * i); alive(c, `butterfly ${i}`, () => put(c, 'butterfly', cx + Math.cos(w) * r + sin(t * 1.7 + i) * B * .07 + (1 - a) * W * .5 * (i % 2 ? 1 : -1), gy - B * (.3 + .13 * i) + sin(w * 2.3) * B * .16 + sin(t * 5 + i) * B * .02, B * .078, false, a, t, i)); }
  habitatAnimals(c, W, H, I, on, t, "front");
}

/** One animal at a spot on the page, with its shadow. */
function putLocal(c: Ctx, art: HabitatAnimalArt, x: number, y: number, s: number, flip: boolean, alpha: number, t: number, pose: number) {
  const dash = current?.dash;
  c.save(); c.globalAlpha = alpha; c.translate(x, y - (dash?.hop ?? 0) * s); c.scale((dash ? dash.left : flip) ? -s : s, s); current && herd!.shy.mark(current.name, c); art.draw(c, t, pose); c.restore();
}
/** The animals only this kind of tree has. Each says for itself where it stays. */
function habitatAnimals(c: Ctx, W: number, H: number, I: Drawn, on: Arrivals, t: number, layer: HabitatAnimalArt["layer"]) {
  const { k, gy, B, cx } = scaleOf(W, I);
  for (const name of HABITAT_ANIMAL_NAMES) {
    const art = HABITAT_ART[name], a = sm(0, 1, on[name] ?? 0);
    if (!a || art.layer !== layer) continue;
    const spot = art.spot(t, { settled: a === 1, limb: (gy - I.limb.y * k) / B });
    if (spot) {
      const x = cx + spot.x * B - (1 - a) * W * .5, y = gy + H * spot.down, step = a < 1 ? abs(sin(t * 8)) * B * .025 : 0;
      alive(c, name, () => { shade(c, x, y, B * spot.size * .5, a); putLocal(c, art, x, y - step, B * spot.size, spot.flip ?? false, a, t, spot.pose ?? 0); });
      continue;
    }
    // Swinging from a branch on a vine.
    const s = B * .32, x = cx + B * .44, low = gy - B * .24, up = Math.min(low - B * .3, I.limb.y * k - B * .1);
    // It keeps hold when touched, and swings harder.
    const id = herd && herd.of + name, dash = id ? herd!.shy.dash(id) : null;
    c.save(); c.globalAlpha = a; c.translate(x, up); c.rotate(sin(t * 1.5) * .13 * (2 - a) - (dash ? Math.sign(dash.x) * dash.away * .6 : 0)); line(c, "#4d6b34", B * .014, `M0 0V${low - up - s * .84}`);
    c.translate(0, low - up); c.scale(s, s); if (id) herd!.shy.mark(id, c); art.draw(c, t, 1); c.restore();
  }
}

/** Today's guest near one large tree. `a` says how far it has arrived. */
export function guest(c: Ctx, W: number, H: number, I: Drawn, name: Guest, a: number, t: number) {
  const k = W / I.W, gy = I.gy * k, B = I.B * k, cx = W / 2, away = (1 - sm(0, 1, a)) * W * .4;
  if (name === 'dragonfly') { const w = t * .5; alive(c, name, () => put(c, name, cx - B * .5 + Math.cos(w) * B * .3 + away, gy - B * .35 + sin(w * 2.2) * B * .13, B * .15, sin(w) > 0, 1, t)); return; }
  if (name === 'ladybug') {
    // Up the trunk and down again. A small trunk has no room, so it stays on the grass.
    const q = (t % 24) / 24, up = 1 - abs(q * 2 - 1), m = I.trunk[Math.round(up * 5)]!, s = B * .085, turn = (q < .5 ? -1 : 1) * Math.PI / 2;
    if (m.w * k < s * .5) { alive(c, name, () => put(c, name, cx + B * .16 + away, gy + H * .04, s, false, 1, t)); return; }
    c.save(); c.translate(m.x * k - m.w * k * .2 + away, gy + (I.trunk[5]!.y * k - gy) * up); c.rotate(turn); c.scale(s, s); ART.ladybug(c, t); c.restore(); return;
  }
  const crawl = name === 'snail' ? sin(t * .04) * .12 : sin(t * .3) * .05, s = B * (name === 'snail' ? .13 : .19), x = cx + B * (.56 + crawl) + away, y = gy + H * .142;
  alive(c, name, () => { shade(c, x, y, s * .8, 1); put(c, name, x, y, s, Math.cos(t * (name === 'snail' ? .04 : .3)) < 0, 1, t); });
}

/** Today's guest beside your own tree in the forest. */
export function guestBeside(c: Ctx, place: Place, name: Guest, a: number, k: number, t: number) {
  const [x, y, B] = [place.x * k, place.y * k, place.B * k], away = (1 - sm(0, 1, a)) * B * 1.6, s = B * { ladybug: .13, snail: .17, dragonfly: .2, hedgehog: .24 }[name];
  alive(c, name, () => {
    if (name === 'dragonfly') put(c, name, x - B * .3 + Math.cos(t * .5) * B * .2 + away, y - B * .4 + sin(t * 1.1) * B * .08, s, sin(t * .5) > 0, 1, t);
    else { shade(c, x + B * .1 + away, y + B * .14, s * .7, 1); put(c, name, x + B * .1 + away, y + B * .14, s, false, 1, t); }
  });
}

/** The newest shared visitor keeps each tree in the forest company, next to the newest of its own kind. */
export function companion(c: Ctx, place: Place, tree: TreeKind, stage: number, arrived: number, k: number, t: number) {
  if (arrived <= 0) return;
  const [x, y, B, a] = [place.x * k, place.y * k, place.B * k, sm(0, 1, arrived)];
  const [first, star] = CONFIG.habitatAnimalStages as [number, number];
  if (stage >= first) {
    const art = HABITAT_ART[HABITAT_ANIMALS[tree][stage >= star ? 1 : 0]], { size, wide, pose } = art.beside;
    // It only walks in when it is new. At later stages it is already here.
    const left = x - B * (.4 + size * wide * .5) - (stage === first || stage === star ? (1 - a) * B * 1.6 : 0);
    alive(c, 'own', () => {
      shade(c, left, y + B * .08, B * size * wide, 1);
      putLocal(c, art, left, y + B * .08, B * size, false, 1, t, pose?.(t) ?? 0);
    });
  }
  const name = SHARED_ANIMALS[stage - 1];
  if (!name) return;
  const away = (1 - a) * B * 1.6;
  if (name === "butterfly") for (let i = 0; i < 2; i++) alive(c, `shared ${i}`, () => put(c, name, x + Math.cos(t * (.5 + i * .1) + i * 2) * B * .4 + away, y - B * (.45 + .15 * i) + sin(t * 1.3 + i) * B * .12, B * .11, false, a, t, i));
  else if (name === "bird") alive(c, "shared", () => put(c, a < 1 ? "flying" : name, place.top.x * k + away, place.top.y * k + B * .02 - away * .4, B * (a < 1 ? .24 : .19), a < 1, a, t));
  else if (name === "owl") alive(c, "shared", () => put(c, name, place.limb.x * k, place.limb.y * k - away * .3, B * .24, false, a, t));
  else {
    const size = { rabbit: .25, squirrel: .27, fawn: .5 }[name], left = x + B * (name === "fawn" ? .62 : .5) + away;
    alive(c, "shared", () => {
      shade(c, left, y + B * .06, B * size * .42, a);
      put(c, name, left, y + B * .05 - (a < 1 ? abs(sin(t * 8)) * B * .04 : 0), B * size, true, a, t, name === "fawn" ? sm(6, 7.2, t % 13) * (1 - sm(11, 12, t % 13)) : name === "squirrel" && a < 1 ? 1 : 0);
    });
  }
}
