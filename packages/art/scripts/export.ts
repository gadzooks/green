/** Writes the images the Worker serves as static files, and the ones built into the watch app. */
import { mkdirSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { artName, CONDITIONS, renderIcon, renderTree, STAGES } from "../src/index.ts";

const TREE_SIZE = 512;
const ICON_SIZES = [180, 192, 512];
/** A bit over half of the 454 px watch screen. */
const WATCH_TREE_SIZE = 250;
const WATCH_ICON_SIZE = 65;

const publicDir = new URL("../../../apps/web/public/", import.meta.url);
const artDir = new URL("art/", publicDir);
const iconDir = new URL("icons/", publicDir);
mkdirSync(artDir, { recursive: true });
mkdirSync(iconDir, { recursive: true });
const watchDir = new URL("../../../garmin/resources/generated/", import.meta.url);
mkdirSync(watchDir, { recursive: true });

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
const watchBitmaps = [`<bitmap id="LauncherIcon" filename="icon.png"/>`];
writeFileSync(new URL("icon.png", watchDir), png(renderIcon(), WATCH_ICON_SIZE));
for (const stage of STAGES) {
  for (const cond of CONDITIONS) {
    writeFileSync(new URL(artName(stage, cond), watchDir), png(renderTree(stage, cond), WATCH_TREE_SIZE));
    watchBitmaps.push(`<bitmap id="tree_${stage}_${cond}" filename="${artName(stage, cond)}" packingFormat="png"/>`);
  }
}
writeFileSync(new URL("drawables.xml", watchDir), `<drawables>\n${watchBitmaps.join("\n")}\n</drawables>\n`);

console.log(`Wrote ${STAGES.length * CONDITIONS.length} trees and ${ICON_SIZES.length} icons`);
