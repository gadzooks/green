/** Animals that only live by the sequoia. */
import { blink, clamp, type Ctx, el, eye, line, shape, sin, sm } from "../sketch.ts";
import { type HabitatAnimalArt, toes } from "./animal.ts";

/** A wave now and then. */
const hello = (t: number) => sm(5, 5.6, t % 14) * (1 - sm(8.6, 9.2, t % 14));

export const sierra = {
  cub: {
    name: "a bear cub",
    hint: "Something has been at the berries again.",
    layer: "front",
    // Bears find picnics.
    spot: () => ({ x: -0.04, down: 0.126, size: 0.24 }),
    beside: { size: 0.32, wide: 0.3 },
    draw(c: Ctx, t: number) {
      const a = "#7a4a2c", d = "#573218", l = "#9a643c", m = "#e3bd8c", k = sin(t * 1.2) * .05;
      el(c, -.3, -.13, .07, .07, 0, d); shape(c, a, "M-.31 -.02C-.38 -.36 -.22 -.62 .02 -.62C.26 -.6 .36 -.34 .3 -.02Z"); el(c, .02, -.24, .19, .2, 0, l);
      for (const s of [-1, 1]) { el(c, s * .22 + .01, -.09, .13, .1, 0, d); el(c, s * .22 + .02, -.085, .07, .062, 0, m); toes(c, s * .22 + .02, -.17, m, .042, .019); }
      // berries, eaten one by one
      const up = Math.max(0, sin(t * 1.6)) * .13; line(c, d, .105, "M-.22 -.47C-.33 -.36 -.26 -.24 -.1 -.27"); for (const [x, y] of [[-.1, -.32], [-.03, -.31], [-.06, -.37]] as const) { el(c, x, y, .036, .036, 0, "#c93a4a"); el(c, x - .01, y - .012, .01, .01, 0, "#ffd0cc"); }
      line(c, d, .105, `M.24 -.47C.37 ${-.42 - up * .5} .3 ${-.32 - up} .13 ${-.34 - up}`); el(c, .1, -.38 - up, .036, .036, 0, "#c93a4a");
      c.save(); c.translate(.01, -.74); c.rotate(k); for (const s of [-1, 1]) { el(c, s * .185, -.16, .075, .075, 0, d); el(c, s * .18, -.15, .042, .042, 0, m); }
      el(c, 0, 0, .245, .215, 0, a); el(c, 0, -.11, .15, .07, 0, l); el(c, 0, .075, .12, .092, 0, m); el(c, 0, .03, .045, .032, 0, "#1d1210"); line(c, "#4a2c1a", .015, "M0 .06V.09M-.04 .1Q0 .135 .04 .1"); for (const s of [-1, 1]) eye(c, s * .105, -.03, .033, blink(t, 2.8)); c.restore();
    },
  },
  bigfoot: {
    name: "Bigfoot",
    hint: "Those are very large footprints.",
    layer: "back",
    // It only says hello once it has settled in.
    spot: (t, { settled }) => ({ x: -0.32, down: 0.02, size: 0.56, pose: settled ? hello(t) : 0 }),
    beside: { size: 0.6, wide: 0.3, pose: hello },
    draw(c: Ctx, t: number, wave = 0) {
      const a = "#7b5638", d = "#573a24", l = "#9f7650", skin = "#c79b74", sway = sin(t * 1.1) * .008;
      const shag = (x: number, y: number, n: number, w: number, col: string) => { for (let i = 0; i < n; i++) line(c, col, .012, `M${x + (i / (n - 1) - .5) * w} ${y}q.008 .025 -.004 .045`); };
      // legs and big feet
      for (const s of [-1, 1]) { shape(c, s < 0 ? d : a, `M${s * .1 - .085} -.4L${s * .1 - .075} -.05H${s * .1 + .075}L${s * .1 + .09} -.4Z`); el(c, s * .115, -.03, .105, .035, 0, skin); toes(c, s * .115 + s * .06, -.045, "#dcb48c", .032, .015); shag(s * .1, -.13, 5, .13, d); }
      // the arm behind
      line(c, d, .1, `M-.19 -.7C-.31 -.6 -.31 -.46 ${-.27 + sway * 2} -.31`); el(c, -.27 + sway * 2, -.28, .045, .052, 0, skin);
      shape(c, a, "M-.2 -.33C-.27 -.5 -.27 -.74 -.13 -.8H.13C.27 -.74 .27 -.5 .2 -.33L.15 -.36L.1 -.31L.05 -.35L0 -.3L-.05 -.35L-.1 -.31L-.15 -.36Z"); shape(c, l, "M-.1 -.74C-.16 -.62 -.12 -.48 0 -.45C.12 -.48 .16 -.62 .1 -.74Z"); shag(-.03, -.62, 6, .16, a); shag(.02, -.54, 5, .13, a);
      // the arm in front, down or waving
      const up = clamp(wave), k = sin(t * 7) * .035 * up, hx = .28 + .06 * up + k, hy = -.31 - .64 * up;
      line(c, a, .1, `M.18 -.72C${.32 + .03 * up} ${-.62 - .05 * up} ${.32 + .06 * up} ${-.48 - .24 * up} ${hx} ${hy}`); line(c, l, .03, `M.2 -.71C${.34 + .02 * up} ${-.62 - .05 * up} ${.335 + .06 * up} ${-.5 - .22 * up} ${hx + .02} ${hy + .02 * up}`); el(c, hx, hy - .03 * (up * 2 - 1), .05, .055, 0, skin); if (up > .5) for (const q of [-.6, -.2, .2, .6]) line(c, skin, .022, `M${hx} ${hy - .05}l${sin(q) * .06} ${-Math.cos(q) * .06}`);
      // head low between the shoulders
      c.save(); c.translate(sway, -.83); c.rotate(sway * 3); shape(c, a, "M-.15 .08C-.18 -.06 -.1 -.17 .01 -.175C.12 -.17 .18 -.06 .15 .08Q0 .15 -.15 .08Z"); for (const x of [-.05, .01, .06]) line(c, a, .02, `M${x} -.16l${x * .3 + .006} -.03`);
      shape(c, skin, "M0 -.075C.05 -.11 .115 -.07 .1 .0C.11 .06 .06 .1 0 .1C-.06 .1 -.11 .06 -.1 0C-.115 -.07 -.05 -.11 0 -.075Z"); line(c, d, .022, "M-.085 -.055Q-.045 -.075 -.018 -.055M.018 -.055Q.045 -.075 .085 -.055");
      for (const s of [-1, 1]) eye(c, s * .046, -.018, .019, blink(t, .8)); el(c, 0, .022, .024, .015, 0, "#8f6245"); line(c, "#5a3422", .012, "M-.04 .052Q0 .085 .04 .052"); shag(0, .085, 7, .2, d); c.restore();
    },
  },
} satisfies Record<string, HabitatAnimalArt>;
