/** Animals that only live by the oak. */
import { abs, blink, type Ctx, el, eye, line, shape, sin, TAU } from "../sketch.ts";
import { type HabitatAnimalArt, toes } from "./animal.ts";

export const meadow = {
  badger: {
    name: "a badger",
    hint: "Somebody has been digging in the bluebells.",
    layer: "front",
    // It trots back and forth.
    spot: (t, { settled }) => ({ x: -0.5 + sin(t * 0.16) * 0.3, down: 0.158, size: 0.16, flip: settled && Math.cos(t * 0.16) < 0, pose: 1 }),
    beside: { size: 0.2, wide: 0.8 },
    draw(c: Ctx, t: number, walk = 0) {
      const g = "#8b8f94", d = "#2b2a30", l = "#b9bdc0", w = "#fbf7ee", s = walk ? sin(t * 8) * .1 : 0, sniff = sin(t * 6) * .012;
      shape(c, l, "M-.86 -.42C-1.06 -.4 -1.12 -.24 -1.02 -.18C-.94 -.18 -.86 -.24 -.8 -.32Z");
      for (const [x, k] of [[-.5, -s], [.3, s]] as const) line(c, "#1d1c22", .16, `M${x} -.26L${x + k} -.07`);
      shape(c, g, "M-.88 -.3C-.94 -.72 -.6 -.92 -.2 -.9C.2 -.92 .5 -.8 .56 -.5C.58 -.3 .4 -.2 .2 -.18H-.6C-.78 -.18 -.86 -.22 -.88 -.3Z"); shape(c, l, "M-.78 -.62C-.62 -.86 -.4 -.88 -.16 -.87C.1 -.88 .3 -.82 .42 -.7C.1 -.76 -.4 -.76 -.78 -.62Z"); shape(c, d, "M-.8 -.26C-.4 -.34 .1 -.34 .48 -.3C.4 -.2 .3 -.18 .2 -.18H-.6C-.72 -.18 -.78 -.2 -.8 -.26Z");
      for (let i = 0; i < 12; i++) line(c, i % 2 ? "#787c82" : l, .02, `M${-.68 + i * .09} ${-.62 + (i % 3) * .09}l-.07 .05`);
      for (const [x, k] of [[-.62, s], [.16, -s]] as const) { line(c, d, .17, `M${x} -.26L${x + k} -.08`); el(c, x + k + .05, -.05, .12, .05, 0, d); }
      c.save(); c.translate(.52, -.5); c.rotate(.08 + sniff * 2); el(c, -.02, -.23, .085, .085, 0, d); el(c, -.01, -.24, .045, .045, 0, w);
      shape(c, w, "M-.2 -.12C-.14 -.32 .1 -.32 .26 -.18C.4 -.08 .56 0 .58 .08C.56 .18 .36 .2 .14 .2C-.08 .2 -.22 .08 -.2 -.12Z"); shape(c, d, "M-.14 -.2C0 -.2 .22 -.14 .46 .02C.3 .06 .1 .04 -.14 .04Z"); el(c, .575 + sniff, .07, .058, .048, 0, "#141318"); eye(c, .19, -.05, .036, blink(t, 1.7)); el(c, .18, -.06, .012, .012, 0, w); line(c, "#6b5a52", .016, "M.3 .13Q.4 .16 .5 .12"); c.restore();
    },
  },
  dragon: {
    name: "a small dragon",
    hint: "Was that a puff of smoke?",
    layer: "back",
    spot: () => ({ x: -0.34, down: 0.026, size: 0.36 }),
    beside: { size: 0.42, wide: 0.5 },
    draw(c: Ctx, t: number) {
      const a = "#4fae6a", d = "#2f7f4c", l = "#86d58a", b = "#ffe7a8", o = "#ff9d5c", flap = sin(t * 2.2) * .14, tail = sin(t * 1.5) * .05;
      shape(c, d, `M-.1 -.18C-.4 -.02 -.66 -.02 -.76 -.2C-.82 -.34 -.74 -.44 ${-.68 + tail} -.5C-.7 -.34 -.62 -.26 -.5 -.26C-.36 -.26 -.24 -.34 -.14 -.42Z`); shape(c, o, `M${-.68 + tail} -.47L${-.82 + tail} -.56L${-.7 + tail} -.66L${-.58 + tail} -.56Z`);
      // wings
      for (const [x, f, e] of [[-.02, d, "#e27f45"], [-.12, a, o]] as const) { c.save(); c.translate(x, -.5); c.rotate(-.25 - flap); shape(c, e, "M0 0C-.1 -.24 -.3 -.4 -.56 -.42C-.5 -.32 -.52 -.24 -.58 -.16C-.46 -.18 -.4 -.12 -.38 -.03C-.28 -.08 -.2 -.04 -.16 .04Z"); line(c, f, .035, "M0 0C-.1 -.24 -.3 -.4 -.56 -.42M-.12 -.18L-.57 -.17M-.08 -.1L-.37 -.04"); c.restore(); }
      shape(c, a, "M-.24 -.02C-.32 -.3 -.2 -.56 0 -.58C.22 -.58 .3 -.3 .22 -.02Z"); shape(c, b, "M-.02 -.04C-.08 -.28 0 -.5 .1 -.52C.22 -.46 .25 -.24 .2 -.04Z"); for (const y of [-.4, -.3, -.2, -.1]) line(c, "#e9bd6c", .014, `M${-.01 + abs(y + .25) * .08} ${y}Q.1 ${y + .03} .2 ${y}`);
      el(c, -.12, -.1, .16, .12, 0, d); el(c, -.13, -.11, .14, .1, 0, a); el(c, -.02, -.03, .13, .042, 0, a); el(c, .17, -.03, .1, .038, 0, d); toes(c, .07, -.025, b, .035, .016);
      line(c, a, .06, "M.14 -.4C.22 -.36 .26 -.34 .28 -.38"); el(c, .285, -.39, .034, .03, 0, l);
      c.save(); c.translate(.08, -.74); c.rotate(sin(t * .9) * .05);
      for (const [x, y] of [[-.21, .1], [-.21, -.02], [-.16, -.13]] as const) shape(c, o, `M${x + .05} ${y - .05}L${x - .07} ${y - .02}L${x + .05} ${y + .06}Z`); for (const [x, r] of [[-.06, -.35], [.06, -.12]] as const) { c.save(); c.translate(x, -.15); c.rotate(r); shape(c, b, "M-.035 .02Q-.03 -.09 .0 -.13Q.03 -.08 .035 .02Z"); c.restore(); }
      shape(c, a, "M-.2 .06C-.22 -.12 -.1 -.19 .04 -.18C.16 -.17 .2 -.09 .24 -.04C.34 -.03 .39 .02 .37 .08C.34 .16 .16 .17 .04 .17C-.1 .17 -.19 .15 -.2 .06Z"); shape(c, l, "M-.12 -.08C-.08 -.16 .04 -.17 .11 -.13C.04 -.12 -.04 -.11 -.12 -.08Z"); shape(c, b, "M.02 .165C.14 .17 .34 .16 .37 .085C.26 .11 .12 .1 .02 .165Z"); el(c, .325, .005, .014, .011, 0, d); line(c, d, .015, "M.14 .1Q.26 .115 .36 .075"); el(c, .02, .06, .035, .024, 0, "rgba(255,140,110,.55)");
      eye(c, .08, -.03, .045, blink(t, 3.1)); c.restore();
      // a smoke ring instead of a flame
      const k = (t * .28) % 1; if (k < .6) { c.save(); c.globalAlpha *= .75 * sin(Math.PI * k / .6); c.strokeStyle = "#fffaf0"; c.lineWidth = .025; c.beginPath(); c.ellipse(.5 + k * .55, -.74 - k * .5, .04 + k * .09, .05 + k * .1, .3, 0, TAU); c.stroke(); c.restore(); }
    },
  },
} satisfies Record<string, HabitatAnimalArt>;
