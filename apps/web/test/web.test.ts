import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, CONFIG, dateIn, type Day, TREE_KINDS, type TreeState } from "@grow/engine";
import { age } from "../src/age.ts";
import { appInviteLink, client, codeFromHash, inviteLink, readCredential, type Result } from "../src/api.ts";
import { MOST_STEPS, sinceSummary, stepsBetween } from "../src/comeback.ts";
import { workoutStart } from "../src/LogButtons.tsx";
import { hintFor, reminderLines, REWARD_HINTS } from "../src/hints.ts";
import { GIFT_NAMES } from "../src/gifts.ts";
import { ANIMAL_NAMES } from "../src/wildlife.ts";
import { hang, memoriesOf } from "../src/memories.ts";
import { createSandbox, type Sandbox } from "../src/sandbox.ts";
import { fromKg, fromMl, toKg, toMl } from "../src/units.ts";
import { cheerSummary, dailySummary, healthSummary, leafSummary, newCheers, newsFrom, nextStep, vineSummary, weightSummary } from "../src/words.ts";

afterEach(() => vi.unstubAllGlobals());

describe("the API client", () => {
  const stub = (impl: () => Promise<Response>) => {
    const fetch = vi.fn(impl);
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };

  it("sends the token in a header, not the URL", async () => {
    const fetch = stub(async () => Response.json({ v: 1 }));
    expect(await client("secret").tree()).toEqual({ kind: "ok", data: { v: 1 } });
    expect(fetch).toHaveBeenCalledWith("/v1/tree", { method: "GET", headers: { authorization: "Bearer secret" } });
  });

  it.each([
    ["a rejected token", async () => new Response("{}", { status: 401 }), { kind: "unauthorized" }],
    ["a read token", async () => new Response("{}", { status: 403 }), { kind: "forbidden" }],
    ["an explained error", async () => Response.json({ error: "kcal is wrong" }, { status: 400 }), { kind: "failed", message: "kcal is wrong" }],
    ["a reply that isn't JSON", async () => new Response("<html>"), { kind: "failed" }],
    ["an empty success", async () => new Response(null, { status: 204 }), { kind: "ok" }],
    ["being offline", async () => { throw new TypeError("offline"); }, { kind: "failed" }],
  ])("handles %s", async (_, impl, expected) => {
    stub(impl);
    expect(await client("t").tree()).toMatchObject(expected);
  });
});

it("asks the server for exactly the right thing", async () => {
  const fetch = vi.fn(async (..._: unknown[]) => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  const api = client("t");
  const settings = { units: "kg" } as never;
  const calls: [() => Promise<unknown>, string, unknown?][] = [
    [() => api.saveSettings(settings), "PUT /settings", settings],
    [() => api.history("2026-01-01", "2026-01-31"), "GET /history?from=2026-01-01&to=2026-01-31"],
    [() => api.addWorkout({ start: "s", minutes: 30, type: "Run" }), "POST /workouts", { start: "s", minutes: 30, type: "Run" }],
    [() => api.deleteWorkout(7), "DELETE /workouts/7"],
    [() => api.setCalories("2026-01-01", 1900), "PUT /calories/2026-01-01", { kcal: 1900 }],
    [() => api.setWeight("2026-01-01", 80.5), "PUT /weight/2026-01-01", { kg: 80.5 }],
    [() => api.setDaily("water", "2026-01-01", 500), "PUT /daily/water/2026-01-01", { amount: 500 }],
    [() => api.saveForest(3, "Alex", "leaves"), "PUT /forest", { id: 3, name: "Alex", sharing: "leaves" }],
    [() => api.cheer(2), "POST /cheers", { personId: 2 }],
    [() => api.forest(3), "GET /forest?id=3"],
    [() => api.deleteForest(2), "DELETE /forests/2"],
    [() => api.startForest("Friends"), "POST /forests", { name: "Friends" }],
    [() => api.renameForest(3, "Runners"), "PUT /forests/3", { name: "Runners" }],
    [() => api.leaveForest(3), "DELETE /forests/3/me"],
    [() => api.inviteMember(3, 2), "POST /forests/3/members", { personId: 2 }],
    [() => api.removeMember(3, { id: 2, name: "Sam" }), "DELETE /forests/3/members/2", { name: "Sam" }],
    [() => api.plant("oak"), "POST /plantings", { tree: "oak" }],
    // The name goes too, because ids can be used again.
    [() => api.removePerson({ id: 2, name: "Sam" }), "DELETE /people/2", { name: "Sam" }],
    [() => api.invite({ personId: 2 }), "POST /invites", { personId: 2 }],
  ];
  for (const [ask, expected, body] of calls) {
    await ask();
    const [path, init] = fetch.mock.lastCall as [string, { method: string; body?: string }];
    expect(`${init.method} ${path.replace("/v1", "")}`).toBe(expected);
    expect(init.body && JSON.parse(init.body)).toEqual(body);
  }
});

it.each([
  ["ABCD-EFGH-JK23", { code: "ABCDEFGHJK23" }],
  [" abcd efgh jk23 ", { code: "abcdefghjk23" }],
  ["aB3_-x0123456789", { token: "aB3_-x0123456789" }],
  ["two words", null], ["“quoted”", null], ["", null],
])("reads %j as a code or token", (typed, expected) => {
  expect(readCredential(typed)).toEqual(expected);
});

it("converts weights without drift", () => {
  expect(fromKg(toKg(180.5, "lb"), "lb")).toBe(180.5);
  expect(fromKg(toKg(80, "kg"), "kg")).toBe(80);
  expect(fromKg(100, "lb")).toBe(220.5);
});

it("starts today's workout now and a past one around noon", () => {
  const now = new Date("2026-06-05T09:08:07.006");
  expect(workoutStart("2026-06-05", "2026-06-05", now)).toBe(now.toISOString());
  expect(new Date(workoutStart("2026-06-03", "2026-06-05", now))).toEqual(new Date("2026-06-03T12:00:07.006"));
});

it.each([
  [30_000, "just now"],
  [5 * 60_000, "5 minutes ago"],
  [3 * 3_600_000, "3 hours ago"],
  [50 * 3_600_000, "2 days ago"],
])("describes an age of %i ms", (ms, text) => {
  expect(age(0, ms)).toBe(text);
});

const tree = (over: Partial<TreeState> = {}): TreeState =>
  ({ v: 1, tree: "sequoia", season: "home", stage: 0, cond: "thriving", health: 75, growth: 1, next: 2, asOf: 0, ...over });

describe("encouragement", () => {
  it("says what comes next", () => {
    expect(nextStep(tree())).toBe("1 more workout to become a sprout");
    expect(nextStep(tree({ stage: 5, growth: 50, next: 80 }))).toBe("30 more workouts to become General Sherman");
    expect(nextStep(tree({ tree: "oak", stage: 5, growth: 50, next: 80 }))).toBe("30 more workouts to become an ancient oak");
    expect(nextStep(tree({ stage: 6, growth: 90, next: null }))).toMatch(/^Fully grown/);
  });
  it("never calls a banyan finished", () => {
    const old = tree({ tree: "banyan", stage: 6, growth: 90, next: null });
    expect(nextStep(old)).toMatch(/never stops/);
    expect(newsFrom(old, { ...old, growth: 91 })).toMatch(/banyan spread/);
  });
  it("celebrates only what got better", () => {
    expect(newsFrom(tree(), tree({ stage: 1, growth: 2, next: 6 }))).toBe("Your tree is now a sprout! Butterflies moved in.");
    expect(newsFrom(tree({ stage: 5 }), tree({ stage: 6 }))).toBe("Your tree is now General Sherman! An owl moved in.");
    expect(newsFrom(tree(), tree({ growth: 2, next: 6 }))).toBe("Your tree grew, and a new flower opened.");
    expect(newsFrom(tree({ growth: 2 }), tree({ growth: 3 }))).toBe("A campfire for your clearing!");
    expect(newsFrom(tree({ growth: 16 }), tree({ growth: 17 }))).toBe("A tiny door in the trunk just appeared!");
    expect(vineSummary(0, 0)).toBe("Your first leaf is one workout away");
    expect(vineSummary(6, 1)).toBe("6 weeks growing, 1 workout this month");
    expect(vineSummary(6, 0)).toBe("6 weeks growing");
    expect(newsFrom(tree(), tree({ health: 80 }))).toBe("Your leaves are filling in.");
    expect(newsFrom(tree(), tree({ health: 60 }))).toBeNull();
    expect(newsFrom(tree(), tree())).toBeNull();
    expect(newsFrom(tree(), tree({ growth: 2 }), true)).toMatch(/^Welcome back/);
    expect(newsFrom(tree({ stage: 6, growth: 81, next: null }), tree({ growth: 0 }))).toMatch(/^Planted/);
  });
});

describe("animals", () => {
  it("announces them together", () => {
    expect(newsFrom(tree({ stage: 3, growth: 27 }), tree({ stage: 4, growth: 28 }))).toMatch(/A squirrel and Bigfoot moved in\.$/);
    expect(sinceSummary({ before: tree({ tree: "banyan", stage: 3, growth: 27 }), after: tree({ tree: "banyan", stage: 4, growth: 28 }) }).brought).toContain("a tiger");
  });
});

describe("hints", () => {
  it("never name what is coming", () => {
    const small = new Set(["a", "an", "the", "in", "of", "on", "up", "like", "shaped", "baby", "tiny", "lit", "ring"]);
    for (const [key, name] of Object.entries({ ...GIFT_NAMES, ...ANIMAL_NAMES })) {
      const said = REWARD_HINTS[key as keyof typeof REWARD_HINTS].toLowerCase();
      for (const word of name.toLowerCase().split(/[^a-z]+/).filter((w) => w && !small.has(w))) expect(said).not.toMatch(new RegExp(`\\b${word}s?\\b`));
    }
  });
  it("move on with each tap, and come around again", () => {
    const seed = { tree: "oak", growth: 0, stage: 0 } as const;
    expect(hintFor(seed, 0, false)).toMatch(/One more workout/);
    expect(hintFor({ tree: "oak", growth: 14, stage: 3 }, 0, false)).toMatch(/3 workouts to go/);
    expect(hintFor(seed, 1, false)).not.toBe(hintFor(seed, 0, false));
    expect(hintFor(seed, 2, true)).toMatch(/lantern/);
    expect(hintFor(seed, 2, false)).toBe(hintFor(seed, 0, false));
    expect(hintFor({ tree: "oak", growth: 200, stage: 6 }, 0, false)).toBeTruthy();
  });
});

describe("coming back to a tree that grew", () => {
  const sized = (growth: number, stage: number, over: Partial<TreeState> = {}) => tree({ growth, stage, ...over });
  it("shows every workout after a short time, and ends at the real tree", () => {
    const after = sized(6, 2, { health: 100 });
    const steps = stepsBetween(sized(2, 1, { health: 80 }), after);
    expect(steps.map((s) => [s.growth, s.stage, s.next, s.health])).toEqual([[3, 1, 6, 85], [4, 1, 6, 90], [5, 1, 6, 95], [6, 2, 2, 100]]);
    expect(steps.at(-1)).toBe(after);
  });
  it("keeps it short after a long time, and never skips a new animal", () => {
    const steps = stepsBetween(sized(1, 0), sized(60, 5));
    expect(steps).toHaveLength(MOST_STEPS);
    expect(steps.map((s) => s.growth)).toEqual([2, 6, 14, 28, 50, 60]);
  });
  it("goes straight there for one workout, or a new seed", () => {
    for (const [from, to] of [[4, 5], [5, 5], [80, 0]] as const) expect(stepsBetween(sized(from, 1), sized(to, 1))).toEqual([sized(to, 1)]);
  });
  it("sums up what arrived without mentioning time or missed days", () => {
    const { grew, brought } = sinceSummary({ before: sized(4, 1), after: sized(7, 2, { health: 90 }) });
    expect(grew).toBe("3 workouts grew your tree. It's now a seedling.");
    expect(brought).toEqual(["a rabbit", "fairy lights", "sunflowers", "fuller leaves", "3 new flowers"]);
    expect(sinceSummary({ before: sized(70, 5), after: sized(71, 5) })).toEqual({ grew: "1 workout grew your tree.", brought: ["a new flower"] });
  });
});

it.each([
  [{ startKg: 100, trendKg: 96, goalKg: 90 }, "4 of 10 kg", 0.4],
  [{ startKg: 100, trendKg: 100, goalKg: 90 }, "0 of 10 kg", 0],
  [{ startKg: 100, trendKg: 101.5, goalKg: 90 }, "1.5 kg above your start", 0],
  [{ startKg: 100, trendKg: 89, goalKg: 90 }, "Goal reached, 11 kg lost", 1],
  [{ startKg: 60, trendKg: 60, goalKg: 60 }, "At your goal", 1],
  [{ startKg: 60, trendKg: 62, goalKg: 60 }, "2 kg over goal", 0],
])("sums up weight progress %j", (weight, detail, share) => {
  const summary = weightSummary(weight, "kg");
  expect(summary.detail).toBe(detail);
  expect(summary.value / summary.max).toBeCloseTo(share);
});

it.each([[25, "Above starting weight"], [75, "At starting weight"], [80, "20% of the way to goal"], [100, "At goal weight"]])(
  "explains leaf health %i as %s", (health, words) => expect(leafSummary(health, ["weight"])).toBe(words));

it("explains leaf health for other goals, and for several", () => {
  expect(leafSummary(80, ["water", "steps"])).toBe("20% of a great week");
  expect(leafSummary(80, ["weight", "water"])).toBe("20% of the way to full");
  expect(leafSummary(60, ["weight", "water"])).toBe("Fewer than at the start");
});

it("carries an invite code in a link, where the server never sees it", () => {
  const link = new URL(inviteLink("https://grow.test", "ABCD-EFGH-JK23"));
  expect(codeFromHash(link.hash)).toBe("ABCD-EFGH-JK23");
  expect(link.pathname + link.search).toBe("/");
  expect(codeFromHash("")).toBeNull();
  expect(codeFromHash("#join=no")).toBeNull();
  expect(appInviteLink("ABCD-EFGH-JK23")).toBe("grow://join?code=ABCD-EFGH-JK23");
});

it("names everyone who cheered once, and notices only new cheers", () => {
  const [maya, theo, again] = [{ name: "Maya", date: "2026-06-02" }, { name: "Theo", date: "2026-06-02" }, { name: "Maya", date: "2026-06-03" }];
  expect(cheerSummary([maya])).toBe("Maya cheered for you");
  expect(cheerSummary([again, maya, theo])).toBe("Maya and Theo cheered for you");
  expect(newCheers([maya, theo], [again, maya])).toEqual([again]);
});

it("shows water in the person's units", () => {
  expect(fromMl(toMl(64, "lb"), "lb")).toBe(64);
  expect(dailySummary({ kind: "water", today: 750, target: 2000 }, "kg").detail).toBe("750 of 2,000 ml");
  expect(dailySummary({ kind: "water", today: 250, target: 2000 }, "lb").detail).toBe("8 of 68 oz");
  expect(dailySummary({ kind: "steps", today: 9000, target: 8000 }, "lb")).toEqual({ detail: "9,000, goal met", value: 8000, max: 8000 });
});

describe("memories", () => {
  const w = (id: number, date: string) => ({ id, date, minutes: 30, type: "Run" });
  const day = (date: string, growth: number) => ({ date, growth }) as Day;
  it("groups this tree's workouts by week, leaving out the last tree's", () => {
    const days = [day("2026-06-01", 0), day("2026-06-03", 1), day("2026-06-08", 2)];
    const memories = memoriesOf({ days, workouts: [w(3, "2026-06-08"), w(1, "2026-06-01"), w(2, "2026-06-03")] }, 1);
    expect(memories.map((m) => [m.week, m.workouts.map((x) => x.id)])).toEqual([["2026-06-01", [2]], ["2026-06-08", [3]]]);
  });
  it("hangs lanterns apart, clear of the edges, and no more than needed", () => {
    const spots = [{ x: 0.5, y: 0.5 }, { x: 0.52, y: 0.5 }, { x: 0.01, y: 0.5 }, { x: 0.3, y: 0.4 }, { x: 0.7, y: 0.4 }];
    expect(hang(spots, 2, 390, 470)).toEqual([spots[0], spots[3]]);
    expect(hang(spots, 9, 390, 470)).toEqual([spots[0], spots[3], spots[4]]);
  });
});

describe("reminders", () => {
  it("always have something to say, each on one line, starting with the same tease as the tree", () => {
    for (const growth of [0, 1, 13, 79, 80]) {
      const lines = reminderLines({ tree: "oak", growth, stage: growth === 80 ? 6 : 0 });
      expect(new Set(lines).size).toBe(4);
      expect(lines.join("")).not.toContain("\n");
    }
    expect(reminderLines({ tree: "oak", growth: 0, stage: 0 })[0]).toBe(REWARD_HINTS.stones);
  });
});

describe("the phone apps", () => {
  it("are recognized by their message handlers, and get the token through them", async () => {
    const { healthSource, tellApp } = await import("../src/native.ts");
    expect(healthSource()).toBe(null);
    tellApp({ type: "sync" });
    const postMessage = vi.fn();
    vi.stubGlobal("webkit", { messageHandlers: { grow: { postMessage } } });
    expect(healthSource()).toBe("Apple Health");
    tellApp({ type: "connect", token: "secret" });
    expect(postMessage).toHaveBeenCalledWith({ type: "connect", token: "secret" });
    vi.stubGlobal("webkit", undefined);
    vi.stubGlobal("growAndroid", { postMessage });
    expect(healthSource()).toBe("Health Connect");
    tellApp({ type: "sync" });
    expect(postMessage).toHaveBeenLastCalledWith('{"type":"sync"}');
  });

  it("says what a sync found, and hints at permission when it found nothing", () => {
    const none = { workouts: 0, steps: 0, water: 0, calories: 0, weights: 0 };
    expect(healthSummary({ state: "ok", at: 0, found: { ...none, workouts: 1, steps: 7 } })).toMatch(/: 1 workout, 7 days of steps\.$/);
    expect(healthSummary({ state: "ok", at: 0, found: none })).toContain("permission");
    expect(healthSummary({ state: "failed", message: "Offline" })).toBe("Couldn't sync. Offline");
  });
});

describe("admin mode", () => {
  const data = async <T>(reply: Promise<Result<T>>) => {
    const result = await reply;
    if (result.kind !== "ok") throw new Error(JSON.stringify(result));
    return result.data;
  };
  const drink = (sandbox: Sandbox, daysAgo: number) =>
    sandbox.api.setDaily("water", addDays(dateIn(Intl.DateTimeFormat().resolvedOptions().timeZone, Date.now()), -daysAgo), 5000);

  it("never contacts the server", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    const { api } = createSandbox();
    await Promise.all([api.tree(), api.me(), api.settings(), api.progress(), api.forest(null), api.people(), api.history("2000-01-01", "2100-01-01"),
      api.addWorkout({ start: new Date().toISOString(), minutes: 30, type: "Run" }), api.setWeight("2026-01-01", 80), api.setCalories("2026-01-01", 2000), api.deleteMe(), api.removePerson({ id: 2, name: "Maya" })]);
    expect(fetch).not.toHaveBeenCalled();
    fetch.mockRestore();
  });

  it("reaches every size exactly, and today's workout still counts", async () => {
    const sandbox = createSandbox();
    for (let count = 0; count <= 80; count++) {
      sandbox.grow(count);
      expect(sandbox.growth()).toBe(count);
    }
    sandbox.grow(12);
    await sandbox.api.addWorkout({ start: new Date().toISOString(), minutes: 30, type: "Run" });
    expect(sandbox.growth()).toBe(13);
  });

  it("adds one workout at a time, as often as you like", () => {
    const sandbox = createSandbox();
    for (let count = 1; count <= 30; count++) {
      sandbox.addOne();
      expect(sandbox.growth()).toBe(count);
    }
  });

  it("brings a guest for a day of water, and none the next morning", async () => {
    const sandbox = createSandbox();
    const guest = async () => (await data(sandbox.api.progress())).progress!.guest;
    expect(await guest()).toBeNull();
    sandbox.drink();
    expect(await guest()).not.toBeNull();
    sandbox.pass(1);
    expect(await guest()).toBeNull();
  });

  it("lets friends cheer both ways, afresh each day", async () => {
    const sandbox = createSandbox();
    sandbox.setFriends(2);
    await sandbox.api.cheer(2);
    sandbox.getCheered();
    sandbox.getCheered();
    const forest = () => data(sandbox.api.forest(null));
    expect((await forest()).trees.map((t) => t.cheered)).toEqual([false, true, false]);
    expect((await forest()).cheers.map((c) => c.name)).toEqual(["Theo", "Maya"]);
    sandbox.pass(1);
    expect((await forest()).trees.some((t) => t.cheered)).toBe(false);
    expect((await forest()).cheers).toHaveLength(2);
    sandbox.pass(1);
    expect((await forest()).cheers).toEqual([]);
  });

  it("can come back to synced workouts, which only that button replays", () => {
    const sandbox = createSandbox();
    sandbox.grow(4);
    expect(sandbox.away()).toBe(false);
    sandbox.comeBack();
    expect([sandbox.growth(), sandbox.away()]).toEqual([8, true]);
    sandbox.addOne();
    expect(sandbox.away()).toBe(false);
  });

  it("lets time pass, rests the tree and welcomes you back", async () => {
    const sandbox = createSandbox();
    sandbox.grow(5);
    sandbox.pass(7);
    expect((await data(sandbox.api.progress())).progress).toMatchObject({ resting: true, welcomeBack: false });
    sandbox.addOne();
    expect((await data(sandbox.api.progress())).progress).toMatchObject({ resting: false, welcomeBack: true });
    expect(sandbox.growth()).toBe(6);
  });

  it("shows all three kinds of leaves, and real progress on them", async () => {
    const sandbox = createSandbox();
    sandbox.leaves("full");
    expect(sandbox.health()).toBe(100);
    sandbox.leaves("thin");
    expect(sandbox.health()).toBe(25);
    sandbox.leaves("starting");
    expect(sandbox.health()).toBe(75);
    for (let day = 0; day < 5; day++) await drink(sandbox, day);
    expect(sandbox.health()).toBe(100);
  });

  it("plants a finished tree and keeps it while the next one grows", async () => {
    const sandbox = createSandbox();
    sandbox.setFriends(2);
    sandbox.grow(79);
    expect((await sandbox.api.plant("oak")).kind).toBe("failed");
    sandbox.addOne();
    await data(sandbox.api.plant("oak"));
    expect(await data(sandbox.api.tree())).toMatchObject({ tree: "oak", growth: 0, stage: 0 });
    sandbox.grow(9);
    const { trees } = await data(sandbox.api.forest(null));
    expect(trees).toHaveLength(3);
    expect(trees[0]).toMatchObject({ you: true, growth: 9, planted: ["sequoia"] });
  });

  it("grows every kind of tree side by side", async () => {
    const sandbox = createSandbox();
    sandbox.setLook({ tree: "oak", season: "winter" });
    sandbox.setLineup(true);
    sandbox.grow(40);
    const forest = async () => (await data(sandbox.api.forest(null))).trees;
    expect((await forest()).map((t) => t.tree).sort()).toEqual([...TREE_KINDS].sort());
    expect((await forest()).every((t) => t.growth === 40 && t.season === "winter")).toBe(true);
    expect((await forest()).filter((t) => t.you).map((t) => t.tree)).toEqual(["oak"]);
    sandbox.setFriends(2);
    expect((await forest()).map((t) => t.name)).toEqual(["You", "Maya", "Theo"]);
  });

  it("can start over before first-run setup", async () => {
    const sandbox = createSandbox();
    sandbox.newcomer();
    expect((await data(sandbox.api.settings())).settings).toBeNull();
  });
});
