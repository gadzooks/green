/** Writes the pictures the Worker serves as static files, and the ones built into the watch app. */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { CONFIG, SEASONS, TREE_KINDS } from "@grow/engine";
import { createCanvas } from "@napi-rs/canvas";
import { AT, draw, type DrawOptions, PICTURE_HEALTH, useCanvas } from "../src/index.ts";

const TREE_SIZE = 480;
const ICON_SIZES = [180, 192, 512];
/** A bit over half of the 454 px watch screen. */
const WATCH_TREE_SIZE = 270;
const WATCH_ICON_SIZE = 65;

useCanvas(createCanvas);

const folder = (path: string) => {
  const url = new URL(`../../../${path}/`, import.meta.url);
  rmSync(url, { recursive: true, force: true });
  mkdirSync(url, { recursive: true });
  return url;
};

function picture(size: number, options: DrawOptions) {
  const canvas = createCanvas(size, size);
  draw(canvas, options);
  return canvas;
}

const art = folder("apps/web/public/art");
const watch = folder("garmin/resources/generated");
const watchBitmaps = [`<bitmap id="LauncherIcon" filename="icon.png"/>`];
let count = 0;

for (const tree of TREE_KINDS) {
  for (const season of SEASONS) {
    AT.forEach((growth, stage) => {
      for (const { name } of CONFIG.conditions) {
        const options = { tree, season, growth, health: PICTURE_HEALTH[name] };
        writeFileSync(new URL(`${tree}-${season}-${stage}-${name}.jpg`, art), picture(TREE_SIZE, options).toBuffer("image/jpeg", 82));
        count += 1;
        if (season !== "home") continue;

        // The watch screen is black, so its pictures are round.
        const round = createCanvas(WATCH_TREE_SIZE, WATCH_TREE_SIZE);
        const c = round.getContext("2d");
        c.fillRect(0, 0, WATCH_TREE_SIZE, WATCH_TREE_SIZE);
        c.beginPath();
        c.arc(WATCH_TREE_SIZE / 2, WATCH_TREE_SIZE / 2, WATCH_TREE_SIZE / 2, 0, Math.PI * 2);
        c.clip();
        c.drawImage(picture(WATCH_TREE_SIZE, options), 0, 0);
        const id = `${tree}_${stage}_${name}`;
        writeFileSync(new URL(`${id}.jpg`, watch), round.toBuffer("image/jpeg", 85));
        watchBitmaps.push(`<bitmap id="${id}" filename="${id}.jpg" packingFormat="jpg"/>`);
      }
    });
  }
}

const icon = (size: number) => picture(size, { tree: "oak", season: "home", growth: 1, health: 1 }).toBuffer("image/png");
const icons = folder("apps/web/public/icons");
for (const size of ICON_SIZES) writeFileSync(new URL(`${size}.png`, icons), icon(size));
writeFileSync(new URL("icon.png", watch), icon(WATCH_ICON_SIZE));
writeFileSync(new URL("drawables.xml", watch), `<drawables>\n${watchBitmaps.join("\n")}\n</drawables>\n`);
console.log(`Wrote ${count} pictures, ${watchBitmaps.length - 1} for the watch`);
