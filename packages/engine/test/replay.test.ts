import { describe, expect, it } from "vitest";
import { computeTree, DEFAULT_SETTINGS, isDate, replay, type Logs, type SettingsVersion } from "../src/index.ts";

const LA = "America/Los_Angeles";
// 2026-06-01 is a Monday.
const settings = (over: Partial<SettingsVersion> = {}): SettingsVersion => ({
  ...DEFAULT_SETTINGS, calorieTarget: 2000, timezone: "UTC", effectiveFrom: "2026-06-01", ...over,
});
const at = (iso: string) => Date.parse(iso);
const workout = (date: string, minutes = 30) => ({ start: at(`${date}T12:00Z`), minutes });
const june = (day: number) => `2026-06-${String(day).padStart(2, "0")}`;

const fixture: Logs = {
  workouts: [workout(june(1)), workout(june(3))],
  calories: [
    [1, 1900], [2, 2200], [3, 2000], [4, 2600], [5, 1800], [7, 2000],
  ].map(([day, kcal]) => ({ date: june(day!), kcal: kcal! })),
};
const settledSunday = at("2026-06-08T00:00Z");

describe("the required fixture", () => {
  it("matches every settled day", () => {
    const days = replay([settings()], fixture, settledSunday).slice(0, 7);
    expect(days.map((d) => [d.growth, d.health])).toEqual([
      [15, 90], [20, 95], [35, 100], [35, 92], [40, 97], [40, 97], [45, 90],
    ]);
    expect(days[6]!.missedWorkouts).toBe(1);
  });
  it("ends as a thriving sprout", () => {
    expect(computeTree([settings()], fixture, settledSunday)).toMatchObject({
      stage: 1, cond: "thriving", growth: 45, health: 90, next: 60, asOf: settledSunday / 1000,
    });
  });
});

describe("scoring", () => {
  const last = (versions: SettingsVersion[], logs: Partial<Logs>, now: string) =>
    replay(versions, { workouts: [], calories: [], ...logs }, at(now)).at(-1)!;

  it("starts as a seed without settings", () => {
    expect(computeTree([], fixture, 0)).toMatchObject({ stage: 0, growth: 0, health: 80 });
  });
  it("scores a workout at once but keeps today's calories pending", () => {
    const today = last([settings()], { workouts: [workout(june(1))], calories: [{ date: june(1), kcal: 2000 }] }, "2026-06-01T13:00Z");
    expect(today).toMatchObject({ growth: 10, health: 85, calories: "pending" });
  });
  it("scores one workout a day, and only long enough ones", () => {
    expect(last([settings()], { workouts: [workout(june(1)), workout(june(1), 60)] }, "2026-06-01T13:00Z").growth).toBe(10);
    expect(last([settings()], { workouts: [workout(june(1), 19)] }, "2026-06-01T13:00Z").growth).toBe(0);
    expect(last([settings()], { workouts: [workout(june(1), 20)] }, "2026-06-01T13:00Z").growth).toBe(10);
  });
  it("stops scoring workouts past the target plus two", () => {
    const workouts = [1, 2, 3, 4, 5, 6, 7].map((d) => workout(june(d)));
    expect(last([settings()], { workouts }, "2026-06-08T01:00Z").growth).toBe(50);
    expect(last([settings()], { workouts: [...workouts, workout(june(8))] }, "2026-06-08T13:00Z").growth).toBe(60);
  });
  it.each([[1799, "below"], [1800, "in range"], [2200, "in range"], [2201, "above"], [0, "not logged"]])(
    "calls %i kcal %s", (kcal, result) => {
      expect(replay([settings()], { workouts: [], calories: [{ date: june(1), kcal }] }, at("2026-06-02T01:00Z"))[0]!.calories).toBe(result);
    });
  it("skips the shortfall in a partial first week, then applies it", () => {
    const midweek = [settings({ effectiveFrom: june(3) })];
    expect(last(midweek, {}, "2026-06-08T01:00Z").health).toBe(80);
    expect(last(midweek, {}, "2026-06-15T01:00Z").health).toBe(50);
  });
  it("does not settle the week while its last day is running", () => {
    expect(last([settings()], {}, "2026-06-07T23:59Z").health).toBe(80);
    expect(last([settings()], {}, "2026-06-08T00:00Z").health).toBe(50);
  });
  it("never drops health below 10 or growth at all", () => {
    expect(last([settings()], { workouts: [workout(june(1))] }, "2026-12-01T00:00Z")).toMatchObject({ growth: 10, health: 10 });
  });
  it("ignores logs from before the start and from the future", () => {
    const workouts = [workout("2026-05-30"), workout(june(2))];
    expect(last([settings()], { workouts }, "2026-06-01T13:00Z").growth).toBe(0);
  });
});

describe("late and repeated data", () => {
  it("gives the same result when the same data arrives twice", () => {
    const twice = { workouts: [...fixture.workouts, ...fixture.workouts], calories: [...fixture.calories, ...fixture.calories] };
    expect(replay([settings()], twice, settledSunday)).toEqual(replay([settings()], fixture, settledSunday));
  });
  it("removes a shortfall when a workout syncs after the week settled", () => {
    const late = { ...fixture, workouts: [...fixture.workouts, workout(june(6))] };
    expect(computeTree([settings()], late, settledSunday)).toMatchObject({ growth: 55, health: 100 });
  });
});

describe("settings changes", () => {
  it("does not rescore days before the change", () => {
    const versions = [settings(), settings({ effectiveFrom: june(5), calorieTarget: 3000 })];
    const days = replay(versions, fixture, settledSunday);
    const before = replay([settings()], fixture, settledSunday);
    expect(days.slice(0, 4)).toEqual(before.slice(0, 4));
    expect(days[4]!.calories).toBe("below");
  });
  it("accepts versions in any order", () => {
    const versions = [settings(), settings({ effectiveFrom: june(5), calorieTarget: 3000 })];
    expect(replay(versions.toReversed(), fixture, settledSunday)).toEqual(replay(versions, fixture, settledSunday));
  });
  it("has no penalty for a week cut short by moving its start", () => {
    const versions = [settings(), settings({ effectiveFrom: june(3), weekStartsOn: 0 })];
    expect(replay(versions, { workouts: [], calories: [] }, at("2026-06-07T12:00Z")).at(-1)!.health).toBe(80);
  });
});

describe("timezones", () => {
  it("puts a late evening workout on the local day", () => {
    // 05:30 UTC on the 2nd is 22:30 on the 1st in Los Angeles.
    const logs = { workouts: [{ start: at("2026-06-02T05:30Z"), minutes: 30 }], calories: [] };
    const days = replay([settings({ timezone: LA })], logs, at("2026-06-02T12:00Z"));
    expect(days.map((d) => d.workout)).toEqual([true, false]);
  });
  it("ends the day at local midnight", () => {
    const logs = { workouts: [], calories: [{ date: june(1), kcal: 2000 }] };
    const growth = (now: string) => computeTree([settings({ timezone: LA })], logs, at(now)).growth;
    expect(growth("2026-06-02T06:59Z")).toBe(0);
    expect(growth("2026-06-02T07:00Z")).toBe(5);
  });
  it.each([
    ["spring forward", "2026-03-02", "2026-03-09T06:59Z", "2026-03-09T07:00Z"],
    ["fall back", "2026-10-26", "2026-11-02T07:59Z", "2026-11-02T08:00Z"],
  ])("settles the week at local midnight across %s", (_, effectiveFrom, before, after) => {
    const run = (now: string) => replay([settings({ timezone: LA, effectiveFrom })], { workouts: [], calories: [] }, at(now));
    expect(run(before)).toHaveLength(7);
    expect(run(before).at(-1)!.health).toBe(80);
    expect(run(after)).toHaveLength(8);
    expect(run(after).at(-1)!.health).toBe(50);
  });
  it("keeps old workouts on their old day after moving timezone", () => {
    const logs = { workouts: [{ start: at("2026-06-02T05:30Z"), minutes: 30 }], calories: [] };
    const versions = [settings({ timezone: LA }), settings({ timezone: "Asia/Tokyo", effectiveFrom: june(5) })];
    expect(replay(versions, logs, at("2026-06-06T00:00Z"))[0]!.workout).toBe(true);
  });
});

it("recognizes real dates", () => {
  expect(["2026-02-28", "2028-02-29"].every(isDate)).toBe(true);
  expect(["2026-02-29", "2026-13-01", "2026-6-1", "", null].some(isDate)).toBe(false);
});
