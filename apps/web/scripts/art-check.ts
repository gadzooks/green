/**
 * Lists which pictures look different from another version of the code, without anyone looking at them.
 * Both versions are drawn here and now. Saved fingerprints would not do, because the same code can
 * smooth edges a little differently on a Mac than on Linux.
 */
import { execFile, execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, lstatSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { parseArgs, promisify } from "node:util";
import { saveSheet } from "./sheet.ts";

const HELP = `pnpm art:check [options]    Which pictures changed since the branch left master

  --base HEAD               Compare with another commit
  --sheet                   Also save before and after, side by side, to shots/changed.jpg

It exits with 0 whether or not something changed, and 1 if a picture can't be drawn.`;
/** Pairs on the sheet. The names of the rest are still listed. */
const MOST_PAIRS = 8;

const { values: ask } = parseArgs({ args: process.argv.slice(2).filter((arg) => arg !== "--"), options: { base: { type: "string" }, sheet: { type: "boolean" }, help: { type: "boolean" } } });
if (ask.help) {
  console.log(HELP);
  process.exit();
}
const root = resolve(import.meta.dirname, "../../..");
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const base = git("rev-parse", "--verify", `${ask.base ?? git("merge-base", "HEAD", "origin/master")}^{commit}`);

const temporary = mkdtempSync(join(tmpdir(), "fitgrove-art-"));
/** The old code next to today's installed packages, so nothing has to be installed. */
function checkOut(): string {
  const copy = join(temporary, "base");
  mkdirSync(copy);
  const archive = execFileSync("git", ["archive", base, "apps/web/src", "packages/art", "packages/engine"], { cwd: root, maxBuffer: 1 << 28 });
  execFileSync("tar", ["-x", "-C", copy], { input: archive });
  symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
  for (const folder of ["apps/web", "packages/art", "packages/engine"]) {
    const modules = join(root, folder, "node_modules");
    if (!existsSync(modules)) continue;
    // These links are relative, so in the copy they lead to the copy's own packages.
    const linked = (path: string): boolean => lstatSync(path).isSymbolicLink() || readdirSync(modules).some((name) => name.startsWith("@") && path === join(modules, name));
    cpSync(modules, join(copy, folder, "node_modules"), { recursive: true, verbatimSymlinks: true, filter: (path) => path === modules || linked(path) });
  }
  return copy;
}
const run = promisify(execFile);
async function render(repo: string, name: string): Promise<Record<string, string>> {
  const out = join(temporary, name);
  await run(process.execPath, [join(import.meta.dirname, "art-render.ts"), repo, out]);
  return JSON.parse(readFileSync(join(out, "found.json"), "utf8"));
}

let failed = false;
try {
  const [before, after] = await Promise.all([render(checkOut(), "before"), render(root, "after")]);
  const names = Object.keys(after);
  const broken = names.filter((name) => after[name]!.startsWith("failed"));
  const unknown = names.filter((name) => !broken.includes(name) && (!before[name] || before[name].startsWith("failed")));
  const changed = names.filter((name) => !broken.includes(name) && !unknown.includes(name) && before[name] !== after[name]);
  const show = (title: string, list: string[]) => list.length > 0 && console.log(`${title}:\n${list.map((name) => `- ${name}`).join("\n")}`);
  console.log(`${changed.length} of ${names.length} pictures changed since ${base.slice(0, 7)}.`);
  show("Changed", changed);
  show("Not in the old version, or it can't be drawn there", unknown);
  show("Can't be drawn", broken.map((name) => `${name} (${after[name]})`));
  failed = broken.length > 0;
  if (ask.sheet && changed.length > 0) {
    // Spread over the list, so one tree doesn't fill the sheet.
    const step = Math.max(1, changed.length / MOST_PAIRS);
    const chosen = Array.from({ length: Math.min(MOST_PAIRS, changed.length) }, (_, i) => changed[Math.floor(i * step)]!);
    const pictures = chosen.flatMap((name) => ["before", "after"].map((when) => ({ label: `${when}: ${name}`, image: readFileSync(join(temporary, when, `${name}.png`)) })));
    const file = join(root, "shots/changed.jpg");
    const size = await saveSheet(file, pictures, 4, 240);
    console.log(`Saved ${chosen.length} pairs to ${relative(process.cwd(), file)} (${size})`);
  }
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
