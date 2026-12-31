/**
 * Takes phone-size pictures of the real screens on made-up data, and puts them on one labeled sheet.
 * It needs no server, account or token. `pnpm shots --help` lists the options.
 */
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { type Browser, chromium } from "playwright-core";
import { SEASONS, TREE_KINDS } from "@grow/engine";
import { createServer } from "vite";
import { saveSheet } from "./sheet.ts";

const HELP = `pnpm shots [options]     One sheet with a picture for every combination

  --tree banyan,oak       Kinds of tree. Default: all five
  --workouts 0,14,28      Default: 14,28 (the first and second animals of its own)
  --season home,winter    home, golden or winter. Default: home
  --time midday,night     morning, midday, afternoon, evening, night, or an hour. Default: midday
  --view tree             tree (up close) or forest. Default: tree
  --leaves full           full, starting or thin. Default: full
  --friends 3             Made-up friends in the forest, 0 to 5
  --lineup                All five trees side by side in the forest
  --water                 A day of water, which brings a guest
  --size 390x844          Default: 375x667, the smallest phone
  --scene                 Only the picture, without the panel below it
  --width 240             Of each picture on the sheet. Smaller is cheaper for Claude to look at
  --out file.jpg          Default: shots/sheet.jpg, which git ignores`;
const HOURS: Record<string, number> = { morning: 6.75, midday: 12.5, afternoon: 15.75, evening: 18, night: 22 };
/** More than this is too small to judge, and slow. */
const MOST = 30;
/** Pages open together. More would slow each other down. */
const AT_ONCE = 3;
/** For the animals to settle and the text to load. */
const SETTLE_MS = 1500;

/** A page behind another may have paused, so it gets a moment to catch up. */
const FRONT_MS = 250;
/** Runs in the page. Animations that never end, such as a wiggle, are left alone. */
const FADES_DONE = "Promise.allSettled(document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished))";

const root = resolve(import.meta.dirname, "../../..");
const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};
const { values: ask } = parseArgs({
  // pnpm passes its own separator along.
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    tree: { type: "string", default: TREE_KINDS.join() }, workouts: { type: "string", default: "14,28" }, season: { type: "string", default: "home" },
    time: { type: "string", default: "midday" }, view: { type: "string", default: "tree" }, leaves: { type: "string", default: "full" },
    friends: { type: "string" }, lineup: { type: "boolean" }, water: { type: "boolean" }, size: { type: "string", default: "375x667" },
    scene: { type: "boolean" }, width: { type: "string", default: "240" }, out: { type: "string", default: join("shots", "sheet.jpg") }, help: { type: "boolean" },
  },
});
if (ask.help) {
  console.log(HELP);
  process.exit();
}

/** A comma-separated list, where each item must be allowed. */
const list = (name: string, value: string, allowed: (item: string) => boolean) =>
  value.split(",").map((item) => (allowed(item) ? item : stop(`--${name} doesn't take "${item}". See pnpm shots --help`)));
const oneOf = (items: readonly string[]) => (item: string) => items.includes(item);
const upTo = (most: number) => (item: string) => item !== "" && Number(item) >= 0 && Number(item) <= most;
const trees = list("tree", ask.tree, oneOf(TREE_KINDS));
const workouts = list("workouts", ask.workouts, (item) => /^\d+$/.test(item));
const seasons = list("season", ask.season, oneOf(SEASONS));
const times = list("time", ask.time, (item) => item in HOURS || upTo(24)(item));
list("view", ask.view, oneOf(["tree", "forest"]));
list("leaves", ask.leaves, oneOf(["full", "starting", "thin"]));
if (ask.friends) list("friends", ask.friends, oneOf(["0", "1", "2", "3", "4", "5"]));
const [width, height] = (/^(\d+)x(\d+)$/.exec(ask.size) ?? stop("--size looks like 375x667")).slice(1).map(Number) as [number, number];
const cell = Number(ask.width);
if (!(cell >= 60 && cell <= 1200)) stop("--width goes from 60 to 1200");

const wanted = seasons.flatMap((season) => times.flatMap((time) => workouts.flatMap((count) => trees.map((tree) => ({ tree, season, time, workouts: count })))));
if (wanted.length > MOST) stop(`That's ${wanted.length} pictures. Ask for at most ${MOST}, such as one tree at a time.`);

/** Uses Playwright's own browser if there is one, otherwise the Chrome that is installed. */
const open = (): Promise<Browser> => chromium.launch().catch(() => chromium.launch({ channel: "chrome" })).catch(() => stop("No browser found. Install Google Chrome, or run: pnpm dlx playwright install chromium"));

// Its own port, so it never gets in the way of `pnpm dev`. Without the proxy, nothing can reach a server.
const server = await createServer({ root: join(root, "apps/web"), logLevel: "error", server: { port: 5190, strictPort: false, proxy: {}, hmr: false } });
const problems = new Set<string>();
let browser: Browser | undefined;
try {
  await server.listen();
  const address = server.resolvedUrls!.local[0]!;
  browser = await open();
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  // Chrome sometimes tiles a picture when it takes two at once, so pages load together but wait their turn.
  let turn: Promise<unknown> = Promise.resolve();
  const alone = <T>(work: () => Promise<T>): Promise<T> => {
    const mine = turn.then(work);
    turn = mine.catch(() => {});
    return mine;
  };
  const take = async ({ tree, season, time, workouts: count }: (typeof wanted)[number]) => {
    const label = [tree, `${count} workouts`, seasons.length > 1 || season !== "home" ? season : "", times.length > 1 || time !== "midday" ? time : ""].filter(Boolean).join(", ");
    const page = await context.newPage();
    page.on("pageerror", (error) => problems.add(`${label}: ${error.message}`));
    page.on("console", (message) => message.type() === "error" && problems.add(`${label}: ${message.text()}`));
    const query = new URLSearchParams({ tree, season, workouts: count, hour: String(HOURS[time] ?? time), leaves: ask.leaves });
    if (ask.friends) query.set("friends", ask.friends);
    if (ask.lineup) query.set("lineup", "");
    if (ask.water) query.set("water", "");
    await page.goto(`${address}shots.html?${query}`);
    const mine = page.locator(".visit.mine");
    await mine.waitFor();
    if (ask.view === "tree") {
      await mine.click();
      await page.locator(".near canvas").first().waitFor();
    }
    await page.waitForTimeout(SETTLE_MS);
    const tall = await page.evaluate("document.documentElement.scrollHeight - innerHeight") as number;
    if (tall > 0) problems.add(`${label}: scrolls by ${tall}px at ${ask.size}. The forest and tree screens should fit`);
    const image = await alone(async () => {
      await page.bringToFront();
      await page.waitForTimeout(FRONT_MS);
      await page.evaluate(FADES_DONE);
      const shot = await (ask.scene ? page.locator(".stage") : page).screenshot();
      await page.close();
      return shot;
    });
    return { label, image };
  };
  const pictures: Awaited<ReturnType<typeof take>>[] = [];
  for (let i = 0; i < wanted.length; i += AT_ONCE) pictures.push(...await Promise.all(wanted.slice(i, i + AT_ONCE).map(take)));
  const file = resolve(process.env.INIT_CWD ?? process.cwd(), ask.out);
  const size = await saveSheet(file, pictures, trees.length > 1 ? trees.length : Math.min(5, wanted.length), cell);
  console.log(`Saved ${wanted.length} ${wanted.length === 1 ? "picture" : "pictures"} to ${relative(process.cwd(), file)} (${size})`);
  console.log(problems.size > 0 ? `Problems:\n${[...problems].map((problem) => `- ${problem}`).join("\n")}` : "No errors, and nothing scrolls.");
} finally {
  await browser?.close();
  await server.close();
}
process.exit(problems.size > 0 ? 1 : 0);
