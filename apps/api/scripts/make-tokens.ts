/** Creates .dev.vars with random local tokens. Never prints them or overwrites the file. */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const file = join(import.meta.dirname, "../.dev.vars");
const token = () => randomBytes(32).toString("base64url");

try {
  writeFileSync(file, `READ_TOKEN=${token()}\nWRITE_TOKEN=${token()}\n`, { flag: "wx", mode: 0o600 });
  console.log("Wrote apps/api/.dev.vars");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  console.log("apps/api/.dev.vars already exists, left unchanged");
}
