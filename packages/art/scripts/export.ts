/** Writes the tree PNGs and app icons that the Worker serves as static files. */
import { mkdirSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { artName, CONDITIONS, renderIcon, renderTree, STAGES } from "../src/index.ts";

const TREE_SIZE = 512;
const ICON_SIZES = [180, 192, 512];

const publicDir = new URL("../../../apps/web/public/", import.meta.url);
const artDir = new URL("art/", publicDir);
const iconDir = new URL("icons/", publicDir);
mkdirSync(artDir, { recursive: true });
mkdirSync(iconDir, { recursive: true });

const png = (svg: string, width: number) =>
  new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();

for (const stage of STAGES) {
  for (const cond of CONDITIONS) {
    writeFileSync(new URL(artName(stage, cond), artDir), png(renderTree(stage, cond), TREE_SIZE));
  }
}
for (const size of ICON_SIZES) {
  writeFileSync(new URL(`${size}.png`, iconDir), png(renderIcon(), size));
}
console.log(`Wrote ${STAGES.length * CONDITIONS.length} trees and ${ICON_SIZES.length} icons`);
