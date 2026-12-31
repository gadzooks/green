import { abs, blink, type Ctx, el, eye, line, shape, sin } from "../sketch.ts";
import type { HabitatAnimalArt } from "./animal.ts";

export interface Fur { coat: string; deep: string; belly: string; face: string; skin: string; crest: string }
/** Sitting with its tail curled, or swinging by its tail from a vine. */
export function monkey(c: Ctx, t: number, f: Fur, swing: number) {
  const head = (x: number, y: number, turn: number) => {
    c.save(); c.translate(x, y); c.rotate(turn);
    for (const s of [-1, 1]) { el(c, s * .185, .01, .062, .068, 0, f.coat); el(c, s * .185, .012, .036, .042, 0, f.skin); }
    el(c, 0, -.01, .185, .175, 0, f.crest); shape(c, f.crest, "M-.09 -.15Q-.03 -.25 .03 -.2Q.09 -.23 .1 -.13Z");
    shape(c, f.face, "M0 -.055C.05 -.12 .15 -.09 .14 .015C.15 .1 .09 .155 0 .155C-.09 .155 -.15 .1 -.14 .015C-.15 -.09 -.05 -.12 0 -.055Z");
    el(c, 0, .095, .07, .048, 0, f.skin); for (const s of [-1, 1]) eye(c, s * .062, .005, .031, blink(t, 2.2));
    el(c, -.016, .073, .009, .007, 0, "#3a2018"); el(c, .016, .073, .009, .007, 0, "#3a2018"); line(c, "#3a2018", .012, "M-.035 .1Q0 .135 .035 .1"); c.restore();
  };
  if (swing) {
    // Upside down, holding on by the tail, arms free to wave.
    const a = sin(t * 3) * .25; c.translate(0, -1);
    line(c, f.deep, .05, "M0 .3C.16 .2 .1 .02 -.02 .03C-.1 .05 -.08 .13 0 .12"); line(c, f.deep, .075, "M-.06 .32C-.16 .24 -.2 .16 -.13 .1M.06 .32C.16 .24 .22 .18 .15 .1");
    el(c, 0, .46, .145, .19, 0, f.coat); el(c, .015, .47, .085, .14, 0, f.belly);
    line(c, f.coat, .062, `M-.1 .57C-.24 .66 -.26 .78 ${-.22 + a * .3} .9M.1 .57C.24 .64 .3 .72 ${.34 + a * .2} ${.84 - a * .3}`); el(c, -.22 + a * .3, .91, .036, .036, 0, f.skin); el(c, .34 + a * .2, .85 - a * .3, .036, .036, 0, f.skin);
    head(.01, .74, Math.PI + a * .3); return;
  }
  const nod = sin(t * 1.3) * .05, munch = abs(sin(t * 7)) * (sin(t * .8) > 0 ? .02 : 0);
  line(c, f.deep, .06, `M-.16 -.08C-.52 -.04 -.6 -.34 -.44 -.46C-.32 -.54 -.22 ${-.42 + nod * .4} -.32 -.36`);
  shape(c, f.coat, "M-.24 -.02C-.28 -.32 -.17 -.6 0 -.62C.19 -.6 .27 -.32 .22 -.02Z"); shape(c, f.belly, "M-.1 -.04C-.13 -.3 -.05 -.5 .03 -.5C.14 -.48 .17 -.28 .14 -.04Z");
  line(c, f.deep, .085, "M-.17 -.1C-.24 -.26 -.02 -.26 -.05 -.05"); line(c, f.coat, .085, "M.17 -.1C.3 -.26 .1 -.27 .11 -.05"); el(c, -.04, -.03, .07, .034, 0, f.skin); el(c, .15, -.03, .07, .034, 0, f.skin);
  // a banana, slowly eaten
  c.save(); c.translate(.24, -.42 - munch); c.rotate(-.35); shape(c, "#ffd544", "M-.02 .1C.08 .06 .1 -.06 .04 -.17L.0 -.165C.02 -.06 -.02 .02 -.08 .06Z"); shape(c, "#fff6d2", "M.0 -.165L.04 -.17L.045 -.22Q.0 -.24 -.008 -.2Z"); c.restore();
  line(c, f.coat, .066, `M.14 -.5C.26 -.46 .29 -.42 .23 ${-.39 - munch}`); line(c, f.coat, .066, "M-.15 -.5C-.26 -.4 -.22 -.28 -.13 -.25"); el(c, .23, -.39 - munch, .036, .034, 0, f.skin); el(c, -.12, -.25, .036, .034, 0, f.skin);
  head(.02, -.76, nod);
}

/** Where any monkey stays. Once there are branches high enough, it swings from one. */
export const MONKEY_PLACE = {
  layer: "front",
  spot: (_t, { limb }) => (limb < 0.4 ? { x: 0.32, down: 0.05, size: 0.25, flip: true } : null),
  beside: { size: 0.32, wide: 0.3 },
} as const satisfies Partial<HabitatAnimalArt>;
