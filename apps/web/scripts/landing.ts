/**
 * Takes the pictures for the landing page, and for previews of links to it, from the real screens, on made-up data. Run `pnpm landing`
 * after a change to how those screens look, and commit what it saves in public/landing.
 */
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const web = resolve(import.meta.dirname, "..");
const out = join(web, "public/landing");
/** For the animals to settle and the text to load. */
const SETTLE_MS = 2000;

interface Picture {
  name: string;
  size: [width: number, height: number];
  /** As in shots.tsx. */
  scene: Record<string, string>;
  /** Only this part of the screen. */
  only?: string;
}
const FOREST = { tree: "sequoia", workouts: "27", friends: "3", hour: "15.75" };
const PICTURES: Picture[] = [
  { name: "progress", size: [390, 760], scene: { tree: "rainforest", workouts: "25", leaves: "starting", water: "", hour: "9" } },
  // Just narrower than the desktop layout, so the forest gets the full width.
  { name: "forest", size: [860, 800], scene: FOREST, only: ".stage" },
];

mkdirSync(out, { recursive: true });
const server = await createServer({ root: web, logLevel: "error", server: { port: 5192, strictPort: false, proxy: {}, hmr: false } });
const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
try {
  await server.listen();
  // One at a time, because Chrome can tile pictures of pages it draws together.
  for (const { name, size: [width, height], scene, only } of PICTURES) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    page.on("pageerror", (error) => {
      throw error;
    });
    await page.goto(`${server.resolvedUrls!.local[0]}shots.html?${new URLSearchParams(scene)}`);
    await page.locator(".visit.mine").waitFor();
    await page.waitForTimeout(SETTLE_MS);
    await (only ? page.locator(only) : page).screenshot({ path: join(out, `${name}.jpg`), type: "jpeg", quality: 80 });
    await page.close();
    console.log(`Saved public/landing/${name}.jpg`);
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(0);
