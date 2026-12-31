import { blink, type Ctx, el, eye, line, shape, sin } from "../sketch.ts";
import { toes } from "./animal.ts";

/** A big cat lying down with its paws in front. Its coat is painted by `marks`, inside the outline. */
export function bigCat(c: Ctx, t: number, [coat, lit, deep, cream]: readonly [string, string, string, string], marks: (c: Ctx, part: "body" | "head" | "tail") => void) {
  const flick = sin(t * 1.4) * .12, breath = sin(t * 1.5) * .012, ear = sin(t * 9) * (sin(t * .7) > .85 ? .12 : 0);
  // tail
  c.save(); c.translate(-1.02, -.16); c.rotate(flick * .5); line(c, deep, .15, `M0 0C-.34 .06 -.52 -.06 ${-.5 + flick * .4} -.4`); line(c, coat, .115, `M0 0C-.34 .06 -.52 -.06 ${-.5 + flick * .4} -.4`); marks(c, "tail"); c.restore();
  // body and haunch
  const body = new Path2D(`M-1.1 -.02C-1.24 -.42 -.98 ${-.66 - breath} -.6 ${-.62 - breath}C-.3 ${-.6 - breath} -.06 -.76 .22 -.7C.5 -.62 .56 -.3 .5 0Z`);
  c.fillStyle = coat; c.fill(body); c.save(); c.clip(body);
  el(c, -.5, -.72, .8, .26, 0, lit); marks(c, "body"); el(c, .12, 0, .5, .16, 0, cream); c.restore();
  shape(c, coat, "M-1.12 0C-1.2 -.34 -.98 -.5 -.76 -.46C-.52 -.4 -.46 -.2 -.5 0Z"); line(c, deep, .018, "M-.98 -.44C-.66 -.52 -.44 -.3 -.5 -.04"); shape(c, coat, "M-.94 -.13H-.42C-.32 -.12 -.32 0 -.42 0H-.94Z"); toes(c, -.4, -.03, cream, .035, .022);
  // front paws
  for (const [x, f] of [[.02, deep], [.16, coat]] as const) { shape(c, f, `M${x} -.24C${x + .02} -.18 ${x + .3} -.2 ${x + .56} -.18C${x + .68} -.16 ${x + .68} 0 ${x + .56} 0H${x + .02}Z`); line(c, "rgba(60,25,10,.4)", .014, `M${x + .57} -.03v-.055M${x + .5} -.03v-.055`); }
  // head, turned to look at you
  c.save(); c.translate(.44, -.68); c.rotate(sin(t * .6) * .05);
  for (const s of [-1, 1]) { c.save(); c.translate(s * .23, -.22); c.rotate(s * (.3 + ear)); el(c, 0, 0, .105, .11, 0, deep); el(c, 0, .01, .06, .066, 0, "#f3b9a0"); c.restore(); }
  const head = new Path2D("M-.35 .02C-.36 -.22 -.2 -.32 0 -.32C.2 -.32 .36 -.22 .35 .02C.34 .22 .18 .31 0 .31C-.18 .31 -.34 .22 -.35 .02Z");
  c.fillStyle = coat; c.fill(head); c.save(); c.clip(head); el(c, 0, -.24, .3, .14, 0, lit); marks(c, "head"); el(c, -.31, .15, .13, .13, 0, cream); el(c, .31, .15, .13, .13, 0, cream); c.restore();
  for (const s of [-1, 1]) { el(c, s * .145, -.085, .062, .04, 0, cream); el(c, s * .08, .125, .115, .095, 0, cream); }
  el(c, 0, .22, .08, .06, 0, cream);
  for (const s of [-1, 1]) { eye(c, s * .14, -.02, .045, blink(t, 1.2)); for (const y of [.1, .14]) line(c, "rgba(255,255,255,.75)", .009, `M${s * .14} ${y}L${s * .42} ${y - .04 + (y - .1)}`); }
  shape(c, "#d9707a", "M-.055 .045Q0 .015 .055 .045Q.03 .1 0 .105Q-.03 .1 -.055 .045Z"); line(c, "#4a2418", .016, "M0 .105V.14M-.075 .16Q-.03 .195 0 .14Q.03 .195 .075 .16");
  c.restore();
}
