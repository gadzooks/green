import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { securityHeaders } from "../headers.ts";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");

it("allows the page's own inline script and no other", () => {
  const code = page.split("<script>")[1]!.split("</script>")[0]!;
  const scripts = /script-src ([^;]+)/.exec(securityHeaders(page))![1];
  expect(scripts).toBe(`'self' 'sha256-${createHash("sha256").update(code).digest("base64")}'`);
});

it("fits Cloudflare's limit of 2,000 characters a line", () => {
  expect(Math.max(...securityHeaders(page).split("\n").map((line) => line.length))).toBeLessThan(2000);
});

it("allows the small fonts that Vite builds into the styles", () => {
  expect(securityHeaders(page)).toContain("font-src 'self' data:");
});
