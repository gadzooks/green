/** Animals that belong to one kind of tree. Each is drawn 1 unit tall, feet at 0,0, facing right. */
import { abs, blink, clamp, type Ctx, el, eye, line, shape, sin, TAU } from "./sketch.ts";

/** Fingers, toes or claws in a row. */
const toes = (c: Ctx, x: number, y: number, f: string, gap = .045, r = .024) => { for (const k of [-1, 0, 1]) el(c, x + k * gap, y, r, r * 1.1, 0, f); };

/** A big cat lying down with its paws in front. Its coat is painted by `marks`, inside the outline. */
function bigCat(c: Ctx, t: number, [coat, lit, deep, cream]: readonly [string, string, string, string], marks: (c: Ctx, part: "body" | "head" | "tail") => void) {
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

interface Fur { coat: string; deep: string; belly: string; face: string; skin: string; crest: string }
/** Sitting with its tail curled, or swinging by its tail from a vine. */
function monkey(c: Ctx, t: number, f: Fur, swing: number) {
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

export const LOCAL_ART = {
  cub(c: Ctx, t: number) {
    const a = "#7a4a2c", d = "#573218", l = "#9a643c", m = "#e3bd8c", k = sin(t * 1.2) * .05;
    el(c, -.3, -.13, .07, .07, 0, d); shape(c, a, "M-.31 -.02C-.38 -.36 -.22 -.62 .02 -.62C.26 -.6 .36 -.34 .3 -.02Z"); el(c, .02, -.24, .19, .2, 0, l);
    for (const s of [-1, 1]) { el(c, s * .22 + .01, -.09, .13, .1, 0, d); el(c, s * .22 + .02, -.085, .07, .062, 0, m); toes(c, s * .22 + .02, -.17, m, .042, .019); }
    // berries, eaten one by one
    const up = Math.max(0, sin(t * 1.6)) * .13; line(c, d, .105, "M-.22 -.47C-.33 -.36 -.26 -.24 -.1 -.27"); for (const [x, y] of [[-.1, -.32], [-.03, -.31], [-.06, -.37]] as const) { el(c, x, y, .036, .036, 0, "#c93a4a"); el(c, x - .01, y - .012, .01, .01, 0, "#ffd0cc"); }
    line(c, d, .105, `M.24 -.47C.37 ${-.42 - up * .5} .3 ${-.32 - up} .13 ${-.34 - up}`); el(c, .1, -.38 - up, .036, .036, 0, "#c93a4a");
    c.save(); c.translate(.01, -.74); c.rotate(k); for (const s of [-1, 1]) { el(c, s * .185, -.16, .075, .075, 0, d); el(c, s * .18, -.15, .042, .042, 0, m); }
    el(c, 0, 0, .245, .215, 0, a); el(c, 0, -.11, .15, .07, 0, l); el(c, 0, .075, .12, .092, 0, m); el(c, 0, .03, .045, .032, 0, "#1d1210"); line(c, "#4a2c1a", .015, "M0 .06V.09M-.04 .1Q0 .135 .04 .1"); for (const s of [-1, 1]) eye(c, s * .105, -.03, .033, blink(t, 2.8)); c.restore();
  },
  /** `wave` lifts an arm to say hello. */
  bigfoot(c: Ctx, t: number, wave = 0) {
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
  capuchin(c: Ctx, t: number, swing = 0) { monkey(c, t, { coat: "#8a5630", deep: "#633a1e", belly: "#d6a56c", face: "#f8ddb4", skin: "#e6b186", crest: "#5a341c" }, swing); },
  langur(c: Ctx, t: number, swing = 0) { monkey(c, t, { coat: "#c2bdb2", deep: "#99948b", belly: "#efe9dc", face: "#4a4348", skin: "#6e6266", crest: "#e9e3d4" }, swing); },
  jaguar(c: Ctx, t: number) {
    bigCat(c, t, ["#e8aa45", "#f5cb74", "#b87a2a", "#fff1d6"], (c, part) => {
      const spot = (x: number, y: number, r: number) => { c.strokeStyle = "#4a2a16"; c.lineWidth = r * .55; c.lineCap = "round"; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x, y, r, i * TAU / 4 + x * 9, i * TAU / 4 + x * 9 + .95); c.stroke(); } };
      if (part === "tail") for (const [x, y] of [[-.18, .03], [-.36, -.04], [-.48, -.18], [-.5, -.32]] as const) el(c, x, y, .035, .03, 0, "#4a2a16");
      else if (part === "body") for (const [x, y] of [[-.92, -.5], [-.74, -.56], [-.55, -.5], [-.36, -.52], [-.17, -.56], [.02, -.6], [-.44, -.34], [-.26, -.37], [-.08, -.42], [.1, -.46], [-.3, -.2], [-.1, -.25], [.08, -.3]] as const) spot(x, y, .05);
      else for (const [x, y] of [[0, -.25], [-.1, -.2], [.1, -.2], [-.05, -.14], [.05, -.14], [-.24, -.12], [.24, -.12], [-.28, -.02], [.28, -.02]] as const) el(c, x, y, .02, .023, 0, "#4a2a16");
    });
  },
  tiger(c: Ctx, t: number) {
    const ink = "#3a1d12";
    bigCat(c, t, ["#f08a33", "#ffb05c", "#c4601c", "#fff4e2"], (c, part) => {
      if (part === "tail") line(c, ink, .045, "M-.14 -.03l.02 .09M-.28 -.05l-.02 .1M-.42 -.12l-.08 .05M-.44 -.26l-.12 .01M-.44 -.37l-.12 0");
      else if (part === "body") for (const [x, y, h, k] of [[-.98, -.62, .24, .06], [-.8, -.68, .3, .05], [-.6, -.68, .34, .05], [-.4, -.68, .32, .03], [-.2, -.72, .36, 0], [0, -.76, .34, -.03]] as const) shape(c, ink, `M${x - .035} ${y}Q${x + .05} ${y + h * .5} ${x + k} ${y + h}Q${x} ${y + h * .55} ${x - .075} ${y + .02}Z`);
      else { shape(c, ink, "M-.03 -.34L0 -.17L.03 -.34ZM-.11 -.33L-.06 -.2L-.05 -.33ZM.11 -.33L.06 -.2L.05 -.33Z"); for (const s of [-1, 1]) for (const y of [-.1, .0, .1]) shape(c, ink, `M${s * .37} ${y - .025}L${s * .24} ${y + .012}L${s * .37} ${y + .03}Z`); }
    });
  },
  badger(c: Ctx, t: number, walk = 0) {
    const g = "#8b8f94", d = "#2b2a30", l = "#b9bdc0", w = "#fbf7ee", s = walk ? sin(t * 8) * .1 : 0, sniff = sin(t * 6) * .012;
    shape(c, l, "M-.86 -.42C-1.06 -.4 -1.12 -.24 -1.02 -.18C-.94 -.18 -.86 -.24 -.8 -.32Z");
    for (const [x, k] of [[-.5, -s], [.3, s]] as const) line(c, "#1d1c22", .16, `M${x} -.26L${x + k} -.07`);
    shape(c, g, "M-.88 -.3C-.94 -.72 -.6 -.92 -.2 -.9C.2 -.92 .5 -.8 .56 -.5C.58 -.3 .4 -.2 .2 -.18H-.6C-.78 -.18 -.86 -.22 -.88 -.3Z"); shape(c, l, "M-.78 -.62C-.62 -.86 -.4 -.88 -.16 -.87C.1 -.88 .3 -.82 .42 -.7C.1 -.76 -.4 -.76 -.78 -.62Z"); shape(c, d, "M-.8 -.26C-.4 -.34 .1 -.34 .48 -.3C.4 -.2 .3 -.18 .2 -.18H-.6C-.72 -.18 -.78 -.2 -.8 -.26Z");
    for (let i = 0; i < 12; i++) line(c, i % 2 ? "#787c82" : l, .02, `M${-.68 + i * .09} ${-.62 + (i % 3) * .09}l-.07 .05`);
    for (const [x, k] of [[-.62, s], [.16, -s]] as const) { line(c, d, .17, `M${x} -.26L${x + k} -.08`); el(c, x + k + .05, -.05, .12, .05, 0, d); }
    c.save(); c.translate(.52, -.5); c.rotate(.08 + sniff * 2); el(c, -.02, -.23, .085, .085, 0, d); el(c, -.01, -.24, .045, .045, 0, w);
    shape(c, w, "M-.2 -.12C-.14 -.32 .1 -.32 .26 -.18C.4 -.08 .56 0 .58 .08C.56 .18 .36 .2 .14 .2C-.08 .2 -.22 .08 -.2 -.12Z"); shape(c, d, "M-.14 -.2C0 -.2 .22 -.14 .46 .02C.3 .06 .1 .04 -.14 .04Z"); el(c, .575 + sniff, .07, .058, .048, 0, "#141318"); eye(c, .19, -.05, .036, blink(t, 1.7)); el(c, .18, -.06, .012, .012, 0, w); line(c, "#6b5a52", .016, "M.3 .13Q.4 .16 .5 .12"); c.restore();
  },
  /** A small one, more likely to toast a marshmallow than a village. */
  dragon(c: Ctx, t: number) {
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
  goat(c: Ctx, t: number) {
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
  pegasus(c: Ctx, t: number) {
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
};
export type LocalAnimal = keyof typeof LOCAL_ART;
