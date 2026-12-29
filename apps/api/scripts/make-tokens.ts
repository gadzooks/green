/**
 * Creates .dev.vars with random tokens. Never prints them or overwrites the file.
 * Pass a suffix to create another set: `tokens production` writes .dev.vars.production.
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const suffix = process.argv[2];
const name = suffix ? `.dev.vars.${suffix}` : ".dev.vars";
const file = join(import.meta.dirname, "..", name);
const token = () => randomBytes(32).toString("base64url");

try {
  writeFileSync(file, `READ_TOKEN=${token()}\nWRITE_TOKEN=${token()}\n`, { flag: "wx", mode: 0o600 });
  console.log(`Wrote apps/api/${name}`);
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  console.log(`apps/api/${name} already exists, left unchanged`);
}
