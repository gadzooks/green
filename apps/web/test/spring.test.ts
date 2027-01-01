import { expect, it } from "vitest";
import { type Motion, pace, project, rubber, settle } from "../src/spring.ts";

/** Every frame until it rests. */
function run(one: Motion): number[] {
  const path = [one.at];
  while (!settle([one], 1 / 60)) path.push(one.at);
  path.push(one.at);
  return path;
}

it("settles exactly in place, without passing it", () => {
  const path = run({ at: 0, to: 100, speed: 0, pace: pace(100, 0), near: 0.5 });
  expect(path.at(-1)).toBe(100);
  expect(Math.max(...path)).toBe(100);
  expect(path.length).toBeLessThan(60);
});

it("glides on from a flick without ever speeding up", () => {
  for (const speed of [1200, -1200]) {
    const to = project(speed);
    const path = run({ at: 0, to, speed, pace: pace(to, speed), near: 0.5 });
    const steps = path.slice(1).map((at, i) => Math.abs(at - path[i]!));
    // The first frame goes about as far as the finger did in one.
    expect(steps[0]!).toBeCloseTo(1200 / 60, -1);
    for (let i = 1; i < steps.length - 1; i++) expect(steps[i]!).toBeLessThanOrEqual(steps[i - 1]! + 1e-9);
  }
});

it("turns back when it was going the other way", () => {
  const path = run({ at: 0, to: -50, speed: 500, pace: pace(-50, 500), near: 0.5 });
  expect(Math.max(...path)).toBeGreaterThan(0);
  expect(path.at(-1)).toBe(-50);
});

it("follows less the further it is past a limit", () => {
  const [near, far] = [rubber(20, 300), rubber(200, 300)];
  expect(near).toBeLessThan(20);
  expect(far / 200).toBeLessThan(near / 20);
  expect(rubber(-20, 300)).toBe(-near);
});

it("comes to rest within two and a half seconds, however it was let go", () => {
  for (const speed of [90, 400, 3000]) for (const to of [project(speed), 100, 5]) expect(run({ at: 0, to, speed, pace: pace(to, speed), near: 0.5 }).length).toBeLessThan(150);
});
