/** Animals that only live by the banyan. */
import { type Ctx, line, shape } from "../sketch.ts";
import { type HabitatAnimalArt } from "./animal.ts";
import { bigCat } from "./bigCat.ts";
import { monkey, MONKEY_PLACE } from "./monkey.ts";

export const monsoon = {
  langur: {
    name: "a monkey",
    hint: "Who keeps dropping banana peels?",
    ...MONKEY_PLACE,
    draw(c: Ctx, t: number, swing = 0) { monkey(c, t, { coat: "#c2bdb2", deep: "#99948b", belly: "#efe9dc", face: "#4a4348", skin: "#6e6266", crest: "#e9e3d4" }, swing); },
  },
  tiger: {
    name: "a tiger",
    hint: "The reeds have stripes today. Or do they?",
    layer: "back",
    spot: () => ({ x: -0.36, down: 0.036, size: 0.25 }),
    beside: { size: 0.25, wide: 0.9 },
    draw(c: Ctx, t: number) {
      const ink = "#3a1d12";
      bigCat(c, t, ["#f08a33", "#ffb05c", "#c4601c", "#fff4e2"], (c, part) => {
        if (part === "tail") line(c, ink, .045, "M-.14 -.03l.02 .09M-.28 -.05l-.02 .1M-.42 -.12l-.08 .05M-.44 -.26l-.12 .01M-.44 -.37l-.12 0");
        else if (part === "body") for (const [x, y, h, k] of [[-.98, -.62, .24, .06], [-.8, -.68, .3, .05], [-.6, -.68, .34, .05], [-.4, -.68, .32, .03], [-.2, -.72, .36, 0], [0, -.76, .34, -.03]] as const) shape(c, ink, `M${x - .035} ${y}Q${x + .05} ${y + h * .5} ${x + k} ${y + h}Q${x} ${y + h * .55} ${x - .075} ${y + .02}Z`);
        else { shape(c, ink, "M-.03 -.34L0 -.17L.03 -.34ZM-.11 -.33L-.06 -.2L-.05 -.33ZM.11 -.33L.06 -.2L.05 -.33Z"); for (const s of [-1, 1]) for (const y of [-.1, .0, .1]) shape(c, ink, `M${s * .37} ${y - .025}L${s * .24} ${y + .012}L${s * .37} ${y + .03}Z`); }
      });
    },
  },
} satisfies Record<string, HabitatAnimalArt>;
