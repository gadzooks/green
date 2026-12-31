import assert from "node:assert/strict";
import { test } from "node:test";
import { type Day, problems, table } from "./usage.ts";

const day = (change: Partial<Day> = {}): Day => ({ date: "2026-12-30", rowsRead: 18_625, rowsWritten: 139, slow: 2, ...change });

test("says nothing on normal days, or without any use", () => {
  assert.deepEqual(problems([]), []);
  assert.deepEqual(problems([day(), day({ rowsRead: 2_499_999, rowsWritten: 49_999, slow: 99 })]), []);
});

test("names the worst day once use reaches half of a limit", () => {
  const found = problems([day({ rowsRead: 2_500_000 }), day({ date: "2026-12-31", rowsRead: 4_000_000 }), day()]);
  assert.equal(found.length, 1);
  assert.match(found[0]!, /4,000,000 on 2026-12-31, which is 80\.0%/);
});

test("reports writes and slow queries too", () => {
  assert.equal(problems([day({ rowsWritten: 60_000, slow: 140 })]).length, 2);
});

test("lists every day", () => {
  assert.equal(table([day(), day()]).split("\n").length, 4);
});
