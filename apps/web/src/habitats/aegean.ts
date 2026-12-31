/** Animals that only live by the cypress. */
import { blink, type Ctx, el, eye, line, shape, sin } from "../sketch.ts";
import { type HabitatAnimalArt } from "./animal.ts";

export const aegean = {
  goat: {
    name: "a wild goat",
    hint: "You can hear hooves on the rocks.",
    layer: "front",
    spot: () => ({ x: -0.66, down: 0.155, size: 0.32 }),
    beside: { size: 0.36, wide: 0.4 },
    draw(c: Ctx, t: number) {
      const a = "#b98650", d = "#5d3c22", l = "#d9ad78", w = "#f8ead0", nod = sin(t * .9) * .04;
      // It always finds something to stand on.
      shape(c, "#a39c8e", "M-.56 0L-.5 -.13L-.3 -.2H.32L.5 -.12L.56 0Z"); shape(c, "#e6dfd0", "M-.5 -.13L-.3 -.2H.32L.5 -.12L.2 -.14L-.1 -.11Z");
      for (const [x, f] of [[-.24, d], [.2, d], [-.31, a], [.13, a]] as const) { line(c, f, .062, `M${x} -.42L${x + .01} -.2`); line(c, "#2e1d12", .06, `M${x + .01} -.21V-.185`); }
      shape(c, d, "M-.38 -.6L-.47 -.68L-.36 -.68Z"); shape(c, a, "M-.4 -.52C-.42 -.68 -.26 -.71 -.1 -.68C.04 -.67 .14 -.72 .26 -.7C.36 -.62 .32 -.42 .2 -.39C.02 -.35 -.18 -.36 -.3 -.37C-.38 -.4 -.4 -.46 -.4 -.52Z"); shape(c, w, "M-.24 -.375C-.1 -.43 .08 -.43 .2 -.4C.06 -.35 -.12 -.36 -.24 -.375Z"); line(c, d, .035, "M-.36 -.64C-.2 -.7 .02 -.68 .18 -.7M.25 -.66C.3 -.56 .27 -.46 .2 -.42");
      c.save(); c.translate(.26, -.66); c.rotate(nod); shape(c, a, "M-.1 .06C-.04 -.02 0 -.1 .02 -.16L.14 -.12C.12 -.02 .1 .06 .02 .14Z");
      // horns that sweep right back, with their rings
      for (const [f, k] of [["#6b5236", -.03], ["#8f7350", 0]] as const) line(c, f, .05, `M${.05 + k} -.22C${-.02 + k} -.44 ${-.28 + k} -.4 ${-.34 + k} -.14`); for (const [x, y] of [[.0, -.31], [-.07, -.36], [-.15, -.36], [-.23, -.32], [-.29, -.25]] as const) line(c, "#d6bc92", .012, `M${x - .014} ${y - .018}L${x + .014} ${y + .022}`);
      shape(c, a, "M-.01 -.2C.02 -.27 .1 -.27 .15 -.23L.28 -.11C.29 -.07 .25 -.05 .21 -.055C.14 -.05 .03 -.08 -.01 -.2Z"); shape(c, w, "M.28 -.11C.29 -.07 .25 -.05 .21 -.055L.17 -.06C.21 -.08 .24 -.1 .25 -.135Z"); shape(c, d, "M.13 -.065L.13 .06L.2 -.056Z"); shape(c, l, "M.0 -.2C-.07 -.21 -.13 -.18 -.15 -.13C-.08 -.12 -.03 -.14 .02 -.17Z"); el(c, .272, -.105, .012, .01, 0, "#2e1d12"); eye(c, .11, -.185, .02, blink(t, 1.1)); c.restore();
    },
  },
  pegasus: {
    name: "a winged horse",
    hint: "A white feather just floated down.",
    layer: "back",
    spot: () => ({ x: -0.36, down: 0.024, size: 0.5 }),
    beside: { size: 0.55, wide: 0.4 },
    draw(c: Ctx, t: number) {
      const a = "#fdfbff", s = "#cfd3ea", d = "#aab0d2", mane = "#f4c98a", hoof = "#c9a15a", flap = sin(t * 1.8) * .16, tail = sin(t * 1.2) * .04;
      shape(c, mane, `M-.33 -.56C-.5 -.56 -.56 -.4 ${-.52 + tail} -.14C-.46 -.22 ${-.42 + tail} -.2 -.4 -.1C-.36 -.24 -.36 -.4 -.29 -.48Z`);
      const wing = (x: number, back: boolean) => { c.save(); c.translate(x, -.6); c.rotate(.5 + flap * (back ? .8 : 1)); if (back) c.scale(.92, .92); for (const [r, L, f] of [[-.98, .5, d], [-.74, .52, s], [-.5, .5, a], [-.26, .44, s], [-.02, .36, a]] as const) { c.save(); c.rotate(-r * .72); shape(c, back ? s : f, `M.03 .03C-.08 -.1 ${-L} -.12 ${-L - .02} -.02C${-L * .8} .06 -.1 .08 .03 .03Z`); line(c, "rgba(120,128,175,.35)", .008, `M0 .02C-.1 -.05 ${-L * .8} -.07 ${-L} -.03`); c.restore(); } el(c, -.02, 0, .085, .07, 0, back ? s : a); c.restore(); };
      wing(.09, true);
      for (const [x, f] of [[-.2, s], [.2, s], [-.28, a], [.13, a]] as const) { line(c, f, .055, `M${x} -.42L${x + .012} -.22L${x} -.05`); line(c, hoof, .058, `M${x} -.045V-.022`); }
      shape(c, a, "M-.36 -.52C-.36 -.66 -.22 -.67 -.08 -.64C.06 -.62 .14 -.68 .25 -.66C.33 -.58 .28 -.42 .18 -.39C.04 -.35 -.1 -.38 -.2 -.36C-.32 -.36 -.36 -.44 -.36 -.52Z"); shape(c, s, "M-.22 -.365C-.08 -.42 .06 -.42 .18 -.39C.04 -.345 -.1 -.38 -.22 -.365Z");
      c.save(); c.translate(.2, -.6); c.rotate(sin(t * .7) * .035); shape(c, a, "M-.1 .06C-.02 -.06 .02 -.18 .06 -.29L.18 -.24C.17 -.12 .14 .02 .05 .14Z"); shape(c, mane, "M.06 -.33C-.02 -.3 -.06 -.18 -.08 -.1C-.12 -.06 -.13 0 -.1 .06C-.03 0 .04 -.12 .08 -.24Z"); shape(c, a, "M.07 -.3L.075 -.4L.13 -.32Z");
      shape(c, a, "M.05 -.27C.06 -.35 .15 -.36 .2 -.31L.33 -.18C.35 -.13 .31 -.1 .26 -.11C.18 -.11 .07 -.15 .05 -.27Z"); shape(c, "#efd3d8", "M.33 -.18C.35 -.13 .31 -.1 .26 -.11C.27 -.14 .29 -.17 .305 -.2Z"); el(c, .315, -.155, .009, .008, 0, "#8d7a92"); shape(c, mane, "M.07 -.34C.12 -.36 .16 -.34 .17 -.28C.13 -.29 .1 -.3 .07 -.34Z"); eye(c, .17, -.255, .022, blink(t, 2)); c.restore();
      wing(.02, false);
    },
  },
} satisfies Record<string, HabitatAnimalArt>;
