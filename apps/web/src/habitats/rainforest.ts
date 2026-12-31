/** Animals that only live by the rainforest tree. */
import { type Ctx, el, TAU } from "../sketch.ts";
import { type HabitatAnimalArt } from "./animal.ts";
import { bigCat } from "./bigCat.ts";
import { monkey, MONKEY_PLACE } from "./monkey.ts";

export const rainforest = {
  capuchin: {
    name: "a monkey",
    hint: "Who keeps dropping banana peels?",
    ...MONKEY_PLACE,
    draw(c: Ctx, t: number, swing = 0) { monkey(c, t, { coat: "#8a5630", deep: "#633a1e", belly: "#d6a56c", face: "#f8ddb4", skin: "#e6b186", crest: "#5a341c" }, swing); },
  },
  jaguar: {
    name: "a jaguar",
    hint: "Two golden eyes are watching from the ferns.",
    layer: "back",
    spot: () => ({ x: -0.36, down: 0.036, size: 0.25 }),
    beside: { size: 0.25, wide: 0.9 },
    draw(c: Ctx, t: number) {
      bigCat(c, t, ["#e8aa45", "#f5cb74", "#b87a2a", "#fff1d6"], (c, part) => {
        const spot = (x: number, y: number, r: number) => { c.strokeStyle = "#4a2a16"; c.lineWidth = r * .55; c.lineCap = "round"; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x, y, r, i * TAU / 4 + x * 9, i * TAU / 4 + x * 9 + .95); c.stroke(); } };
        if (part === "tail") for (const [x, y] of [[-.18, .03], [-.36, -.04], [-.48, -.18], [-.5, -.32]] as const) el(c, x, y, .035, .03, 0, "#4a2a16");
        else if (part === "body") for (const [x, y] of [[-.92, -.5], [-.74, -.56], [-.55, -.5], [-.36, -.52], [-.17, -.56], [.02, -.6], [-.44, -.34], [-.26, -.37], [-.08, -.42], [.1, -.46], [-.3, -.2], [-.1, -.25], [.08, -.3]] as const) spot(x, y, .05);
        else for (const [x, y] of [[0, -.25], [-.1, -.2], [.1, -.2], [-.05, -.14], [.05, -.14], [-.24, -.12], [.24, -.12], [-.28, -.02], [.28, -.02]] as const) el(c, x, y, .02, .023, 0, "#4a2a16");
      });
    },
  },
} satisfies Record<string, HabitatAnimalArt>;
