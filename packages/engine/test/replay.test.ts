import { describe, expect, it } from "vitest";
import { addDays, CONFIG, computeProgress, computeTree, DEFAULT_SETTINGS, giftsAt, GUESTS, isDate, leafHealth, replay, surpriseOn, untilReward, type Logs, type SettingsVersion } from "../src/index.ts";

const LA = "America/Los_Angeles";
// 2026-06-01 is a Monday.
const settings = (over: Partial<SettingsVersion> = {}): SettingsVersion => ({
  ...DEFAULT_SETTINGS, calorieTarget: 2000, leafGoals: ["weight"], timezone: "UTC", effectiveFrom: "2026-06-01", ...over,
});
const at = (iso: string) => Date.parse(iso);
const workout = (date: string, minutes = 30) => ({ start: at(`${date}T12:00Z`), minutes });
const june = (day: number) => `2026-06-${String(day).padStart(2, "0")}`;
const logs = (over: Partial<Logs> = {}): Logs => ({ workouts: [], calories: [], weights: [], ...over });
const last = (versions: SettingsVersion[], over: Partial<Logs>, now: string) => replay(versions, logs(over), at(now)).at(-1)!;

describe("the required fixture", () => {
  // Goal 90 kg from 100 kg, so each credited kilogram adds 2.5 leaf health.
  const versions = [settings({ goalWeightKg: 90 })];
  const fixture = logs({
    workouts: [workout(june(1)), workout(june(3)), workout(june(10))],
    weights: [{ date: june(1), kg: 100 }, { date: june(8), kg: 99 }, { date: june(15), kg: 98 }],
  });
  it("grows with workouts and fills out with weight loss", () => {
    const days = replay(versions, fixture, at("2026-06-15T12:00Z"));
    expect([1, 2, 3, 8, 10, 15].map((d) => [days[d - 1]!.growth, days[d - 1]!.health])).toEqual([
      [1, 75], [1, 75], [2, 75], [2, 78], [3, 78], [3, 80],
    ]);
    expect(computeTree(versions, fixture, at("2026-06-15T12:00Z"))).toEqual({
      v: 1, tree: "sequoia", season: "home", stage: 1, cond: "thriving", growth: 3, health: 80, next: 6, asOf: at("2026-06-15T12:00Z") / 1000,
    });
    expect(computeProgress(versions, fixture, at("2026-06-15T12:00Z"))).toEqual({
      week: { done: 0, target: 3 }, weight: { startKg: 100, trendKg: 98, goalKg: 90 }, daily: [], resting: false, welcomeBack: false, movedToday: false, guest: null, activeWeeks: 2, month: 3,
      weeks: [{ start: june(1), workouts: 2, met: false }, { start: june(8), workouts: 1, met: false }, { start: june(15), workouts: 0, met: false }],
    });
  });
});

describe("workouts", () => {
  it("starts as a thriving seed without settings", () => {
    expect(computeTree([], logs(), 0)).toMatchObject({ stage: 0, growth: 0, health: 75, tree: "sequoia" });
    expect(computeProgress([], logs(), 0)).toBeNull();
  });
  it("counts one a day, and only long enough ones", () => {
    const now = "2026-06-01T13:00Z";
    expect(last([settings()], { workouts: [workout(june(1)), workout(june(1), 60)] }, now).growth).toBe(1);
    expect(last([settings()], { workouts: [workout(june(1), 19)] }, now).growth).toBe(0);
    expect(last([settings()], { workouts: [workout(june(1), 20)] }, now).growth).toBe(1);
  });
  it("stops counting past the target plus two, then starts again next week", () => {
    const workouts = [1, 2, 3, 4, 5, 6, 7, 8].map((d) => workout(june(d)));
    const days = replay([settings()], logs({ workouts }), at("2026-06-08T13:00Z"));
    expect(days.map((d) => d.growth)).toEqual([1, 2, 3, 4, 5, 5, 5, 6]);
    expect(days.map((d) => d.weekWorkouts)).toEqual([1, 2, 3, 4, 5, 6, 7, 1]);
  });
  it("never shrinks or loses leaves for missed workouts", () => {
    expect(last([settings()], { workouts: [workout(june(1))] }, "2026-12-01T00:00Z")).toMatchObject({ growth: 1, health: 75 });
  });
  it("ignores workouts from before the start and from the future", () => {
    expect(last([settings()], { workouts: [workout("2026-05-30"), workout(june(2))] }, "2026-06-01T13:00Z").growth).toBe(0);
  });
  it("gives the same result when data arrives twice or late", () => {
    const workouts = [workout(june(1)), workout(june(3))];
    expect(last([settings()], { workouts: [...workouts, ...workouts].reverse() }, "2026-06-20T00:00Z").growth).toBe(2);
  });
});

describe("calories", () => {
  it.each([[1799, "below"], [1800, "in range"], [2200, "in range"], [2201, "above"], [0, "not logged"]])("labels %i kcal %s", (kcal, result) => {
    const day = replay([settings()], logs({ calories: [{ date: june(1), kcal }] }), at("2026-06-02T01:00Z"))[0]!;
    expect(day).toMatchObject({ calories: result, growth: 0, health: 75 });
  });
  it("is pending today, and has no verdict without a target", () => {
    const calories = [{ date: june(1), kcal: 9000 }];
    expect(last([settings()], { calories }, "2026-06-01T13:00Z").calories).toBe("pending");
    expect(last([settings({ calorieTarget: null })], { calories }, "2026-06-01T13:00Z").calories).toBe("no target");
  });
});

describe("leaf health", () => {
  const start = june(1);
  const weeks = (n: number) => addDays(start, n * 7);
  const from100 = (kg: number, week: number) => leafHealth([{ date: start, kg: 100 }, { date: weeks(week), kg }], 90, weeks(week));

  it("runs from 75 at the start to 100 at the goal", () => {
    expect([from100(100, 20), from100(95, 20), from100(90, 20), from100(85, 20)]).toEqual([75, 88, 100, 100]);
  });
  it("gives no extra credit for losing more than 1% a week", () => {
    expect(from100(95, 1)).toBe(from100(99, 1));
    expect(from100(90, 2)).toBe(80);
  });
  it("credits that loss later, once enough time has passed", () => {
    const weighIns = [{ date: start, kg: 100 }, { date: weeks(1), kg: 95 }];
    expect(leafHealth(weighIns, 90, weeks(5))).toBe(88);
  });
  it("drops gently above the starting weight, never below 25, and recovers fully", () => {
    expect([from100(101, 3), from100(103, 3), from100(130, 3)]).toEqual([65, 45, 25]);
    const weighIns = [{ date: start, kg: 100 }, { date: weeks(3), kg: 110 }, { date: weeks(20), kg: 90 }];
    expect(leafHealth(weighIns, 90, weeks(20))).toBe(100);
  });
  it("averages a week, so one heavy day barely matters", () => {
    const steady = [0, 1, 2, 3, 4, 5].map((d) => ({ date: addDays(start, d), kg: 100 }));
    const spike = [...steady, { date: addDays(start, 6), kg: 101.4 }];
    expect(leafHealth(spike, 90, addDays(start, 6))).toBe(73);
  });
  it("stays at 75 without a goal or weigh-ins", () => {
    expect(leafHealth([], 90, start)).toBe(75);
    expect(leafHealth([{ date: start, kg: 100 }], null, start)).toBe(75);
  });
  it("keeps full leaves for someone at or under their goal", () => {
    expect(leafHealth([{ date: start, kg: 60 }], 60, start)).toBe(100);
    expect(leafHealth([{ date: start, kg: 60 }, { date: weeks(2), kg: 63 }], 65, weeks(2))).toBe(100);
    expect(leafHealth([{ date: start, kg: 60 }, { date: weeks(2), kg: 60.6 }], 60, weeks(2))).toBe(90);
  });
  it("never uses a later weigh-in for an earlier day", () => {
    const days = replay([settings({ goalWeightKg: 90 })], logs({ weights: [{ date: june(8), kg: 90 }, { date: june(1), kg: 100 }] }), at("2026-06-08T12:00Z"));
    expect(days[6]!.health).toBe(75);
  });
});

describe("settings changes", () => {
  it("does not recount workouts from before the change", () => {
    const workouts = [workout(june(1), 25), workout(june(5), 25)];
    const versions = [settings({ effectiveFrom: june(3), minWorkoutMinutes: 45 }), settings()];
    expect(replay(versions, logs({ workouts }), at("2026-06-06T00:00Z")).map((d) => d.growth)).toEqual([1, 1, 1, 1, 1, 1]);
  });
  it("keeps the size when the kind of tree changes", () => {
    const versions = [settings(), settings({ effectiveFrom: june(2), tree: "oak", season: "winter" })];
    expect(computeTree(versions, logs({ workouts: [workout(june(1))] }), at("2026-06-03T00:00Z"))).toMatchObject({ tree: "oak", season: "winter", growth: 1 });
  });
});

describe("timezones", () => {
  const night = [{ start: at("2026-06-02T05:30Z"), minutes: 30 }]; // 22:30 on the 1st in Los Angeles
  it("puts a late evening workout on the local day", () => {
    expect(replay([settings({ timezone: LA })], logs({ workouts: night }), at("2026-06-02T12:00Z")).map((d) => d.workout)).toEqual([true, false]);
  });
  it.each([
    ["spring forward", "2026-03-02", "2026-03-09T06:59Z", "2026-03-09T07:00Z"],
    ["fall back", "2026-10-26", "2026-11-02T07:59Z", "2026-11-02T08:00Z"],
  ])("starts the new week at local midnight across %s", (_, effectiveFrom, before, after) => {
    const run = (now: string) => replay([settings({ timezone: LA, effectiveFrom })], logs({ workouts: [workout(effectiveFrom)] }), at(now));
    expect(run(before)).toHaveLength(7);
    expect(run(before).at(-1)!.weekWorkouts).toBe(1);
    expect(run(after)).toHaveLength(8);
    expect(run(after).at(-1)!.weekWorkouts).toBe(0);
  });
  it("keeps old workouts on their old day after moving timezone", () => {
    const versions = [settings({ timezone: LA }), settings({ timezone: "Asia/Tokyo", effectiveFrom: june(5) })];
    expect(replay(versions, logs({ workouts: night }), at("2026-06-06T00:00Z"))[0]!.workout).toBe(true);
  });
});

it("recognizes real dates", () => {
  expect(["2026-02-28", "2028-02-29"].every(isDate)).toBe(true);
  expect(["2026-02-29", "2026-13-01", "2026-6-1", "", null].some(isDate)).toBe(false);
});

describe("weeks", () => {
  const on = (days: string[], versions = [settings()], now = "2026-07-08T13:00Z") => computeProgress(versions, logs({ workouts: days.map((d) => workout(d)) }), at(now))!;
  it("counts active weeks without starting over after a quiet one", () => {
    const progress = on([june(1), june(2), june(3), june(22), "2026-07-07"]);
    expect(progress.weeks.map((w) => [w.workouts, w.met])).toEqual([[3, true], [0, false], [0, false], [1, false], [0, false], [1, false]]);
    expect(progress).toMatchObject({ activeWeeks: 3, month: 1 });
  });
  it("keeps only the latest weeks, but counts them all", () => {
    const progress = on([june(1)], [settings()], "2026-12-01T13:00Z");
    expect(progress.weeks).toHaveLength(CONFIG.vineWeeks);
    expect(progress.activeWeeks).toBe(1);
  });
  it("judges a week by the target of its time", () => {
    const versions = [settings({ weeklyWorkoutTarget: 1 }), settings({ weeklyWorkoutTarget: 5, effectiveFrom: june(8) })];
    expect(on([june(1), june(9)], versions, "2026-06-10T13:00Z").weeks.map((w) => w.met)).toEqual([true, false]);
  });
});

describe("the first weeks", () => {
  it("brings something new with every workout until the sapling", () => {
    const sapling = CONFIG.stages[3];
    for (let growth = 0; growth < sapling; growth++) expect(untilReward(growth)).toBe(1);
    expect(untilReward(80)).toBeNull();
    expect(giftsAt(5)).toEqual(["wateringCan", "stones", "campfire", "birdhouse", "lights"]);
  });
});

describe("later discoveries", () => {
  it("never leaves more than six workouts, two weeks, without something new", () => {
    for (let growth = 14; growth < 80; growth++) expect(untilReward(growth), `after ${growth}`).toBeLessThanOrEqual(6);
  });
  it("never brings a gift and an animal at once", () => {
    const stages: readonly number[] = CONFIG.stages.slice(1);
    expect(CONFIG.gifts.filter((gift) => stages.includes(gift.at))).toEqual([]);
  });
});

describe("small guests", () => {
  const guest = (over: Partial<SettingsVersion>, more: Partial<Logs>, day = 10) => computeProgress([settings(over)], logs(more), at(`${june(day)}T13:00Z`))!.guest;
  const drank = (amount: number, day = 10) => ({ dailies: [{ kind: "water" as const, date: june(day), amount }] });
  it("come for half a day of water or steps, whatever the leaf goal", () => {
    expect(guest({}, drank(999))).toBeNull();
    for (const leafGoals of [[], ["weight"], ["water"], ["steps"]] as const) expect(GUESTS).toContain(guest({ leafGoals }, drank(1000)));
    expect(GUESTS).toContain(guest({}, { dailies: [{ kind: "steps", date: june(10), amount: 4000 }] }));
  });
  it("stay when a workout is logged, and are only for today", () => {
    expect(guest({}, { ...drank(1000), workouts: [workout(june(10))] })).toBe(guest({}, drank(1000)));
    expect(guest({}, drank(1000, 9))).toBeNull();
  });
  it("take turns", () => {
    expect(new Set(Array.from({ length: 28 }, (_, i) => guest({}, drank(1000, i + 1), i + 1))).size).toBe(GUESTS.length);
  });
});

describe("planting a finished tree", () => {
  const workouts = [1, 3, 8, 10].map((d) => workout(june(d)));
  const growthOn = (now: string, plantings: Logs["plantings"], extra: Logs["workouts"] = []) =>
    last([settings()], { workouts: [...workouts, ...extra], plantings }, now).growth;
  it("starts the next tree after the last workout of the finished one", () => {
    expect(growthOn("2026-06-10T13:00Z", [])).toBe(4);
    expect(growthOn("2026-06-10T13:00Z", [{ tree: "oak", through: june(10) }])).toBe(0);
    expect(growthOn("2026-06-12T13:00Z", [{ tree: "oak", through: june(10) }], [workout(june(12))])).toBe(1);
    expect(growthOn("2026-06-10T13:00Z", [{ tree: "oak", through: june(3) }])).toBe(2);
  });
  it("gives a late workout to the tree that was growing then", () => {
    expect(growthOn("2026-06-12T13:00Z", [{ tree: "oak", through: june(10) }], [workout(june(5))])).toBe(0);
  });
});

describe("other leaf goals", () => {
  const now = "2026-06-10T13:00Z";
  const water = (days: number[], amount = 2000) => days.map((d) => ({ kind: "water" as const, date: june(d), amount }));
  const health = (over: Partial<SettingsVersion>, dailies: Logs["dailies"] = []) => last([settings(over)], { dailies }, now).health;
  it("keeps full leaves without a goal", () => {
    expect(health({ leafGoals: [] })).toBe(100);
    expect(last([settings({ leafGoals: [], goalWeightKg: 90 })], { weights: [{ date: june(1), kg: 100 }, { date: june(9), kg: 110 }] }, now).health).toBe(100);
  });
  it("fills out with five good days in the last seven, and never drops below the start", () => {
    const goal = { leafGoals: ["water"], waterTargetMl: 2000 } as const;
    expect(health(goal)).toBe(75);
    expect(health(goal, water([4]))).toBe(80);
    expect(health(goal, water([3]))).toBe(75);
    expect(health(goal, water([4, 5, 6, 7, 8]))).toBe(100);
    expect(health(goal, water([4, 5, 6, 7, 8, 9, 10], 9000))).toBe(100);
    expect(health(goal, water([4, 5], 1000))).toBe(80);
  });
  it("counts only the chosen kind", () => {
    expect(health({ leafGoals: ["steps"], stepTarget: 1000 }, water([4, 5, 6]))).toBe(75);
    expect(health({ leafGoals: ["steps"], stepTarget: 1000 }, [{ kind: "steps", date: june(10), amount: 1200 }])).toBe(80);
  });
  it("adds up several goals, so following more never costs a leaf", () => {
    const both = { leafGoals: ["water", "steps"] } as const;
    expect(health(both)).toBe(75);
    expect(health(both, water([4, 5]))).toBe(health({ leafGoals: ["water"] }, water([4, 5])));
    expect(health(both, [...water([4, 5]), { kind: "steps", date: june(6), amount: 8000 }])).toBe(90);
    expect(health(both, [...water([4, 5, 6, 7, 8]), { kind: "steps", date: june(6), amount: 8000 }])).toBe(100);
  });
  it("lets good days make up for a heavier week, within the usual limits", () => {
    const goal = { leafGoals: ["weight", "water"], goalWeightKg: 90 } as const;
    const run = (kg: number, dailies: Logs["dailies"]) => last([settings(goal)], { dailies, weights: [{ date: june(1), kg: 100 }, { date: june(9), kg }] }, now).health;
    expect([run(101, []), run(101, water([4, 5])), run(130, []), run(130, water([4, 5]))]).toEqual([65, 75, 25, 35]);
  });
  it("reports today's total, and weight only to those who chose it", () => {
    const progress = computeProgress([settings({ leafGoals: ["water"], goalWeightKg: 90 })], logs({ dailies: water([10], 750), weights: [{ date: june(1), kg: 100 }] }), at(now));
    expect(progress).toMatchObject({ weight: null, daily: [{ kind: "water", today: 750, target: 2000 }] });
    expect(computeProgress([settings({ leafGoals: ["steps", "water"] })], logs({ dailies: water([10], 750) }), at(now))!.daily.map((d) => [d.kind, d.today])).toEqual([["water", 750], ["steps", 0]]);
  });
});

describe("coming back after a rest", () => {
  const progress = (days: number[], now: number) => computeProgress([settings()], logs({ workouts: days.map((d) => workout(june(d))) }), at(`${june(now)}T13:00Z`))!;
  it("rests after a week without workouts, and welcomes the next one", () => {
    expect(progress([1], 7)).toMatchObject({ resting: false, welcomeBack: false });
    expect(progress([1], 8)).toMatchObject({ resting: true, welcomeBack: false });
    expect(progress([1, 8], 8)).toMatchObject({ resting: false, welcomeBack: true, movedToday: true });
    expect(progress([1, 8], 9)).toMatchObject({ resting: false, welcomeBack: false });
  });
  it("has nothing to welcome before the first workout or after a normal gap", () => {
    expect(progress([], 20)).toMatchObject({ resting: false, welcomeBack: false });
    expect(progress([9], 9)).toMatchObject({ welcomeBack: false });
    expect(progress([1, 4], 4)).toMatchObject({ welcomeBack: false });
  });
});

it("brings a surprise about one day in six, the same for everyone", () => {
  const year = Array.from({ length: 365 }, (_, i) => surpriseOn(addDays("2027-01-01", i)));
  for (const kind of ["fox", "sky"] as const) expect(year.filter((s) => s === kind).length).toBeGreaterThan(15);
  expect(year.filter(Boolean).length).toBeLessThan(90);
  expect(surpriseOn("2027-01-01")).toBe(year[0]);
});
