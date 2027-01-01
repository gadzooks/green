import { applyD1Migrations, reset } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { addDays, dateIn, type Forest } from "@grow/engine";
import { beforeEach, describe, expect, it } from "vitest";

const OWNER = "test-write";
const SETTINGS = {
  tree: "sequoia", season: "home",
  calorieTarget: 2000, calorieTolerancePct: 10, weeklyWorkoutTarget: 3, minWorkoutMinutes: 20,
  leafGoals: ["weight"], goalWeightKg: null, waterTargetMl: 2000, stepTarget: 8000, units: "lb", weekStartsOn: 1, timezone: "UTC",
};
const today = () => dateIn("UTC", Date.now());

async function call(method: string, path: string, token?: string, body?: unknown) {
  const res = await exports.default.fetch(`http://grow.test/v1${path}`, {
    method,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
}

/** Someone new, invited to the first forest. The owner has to be in it to invite. */
async function join(name: string, forestId = 1, inviter = OWNER) {
  if (inviter === OWNER && forestId === 1) await env.DB.exec("UPDATE members SET sharing = 'growth' WHERE person_id = 1 AND forest_id = 1 AND sharing = 'none'");
  const { body } = await call("POST", "/invites", inviter, { name, forestId });
  return (await call("POST", "/join", undefined, { code: body.code })).body as { readToken: string; writeToken: string };
}

const invite = (name: string) => call("POST", "/invites", OWNER, { name, forestId: 1 });
const ownerJoins = () => env.DB.exec("UPDATE members SET sharing = 'growth' WHERE person_id = 1").then(() => {});

/** Puts a person's start in the past, which the API never allows. */
const startOn = (date: string, personId = 1) =>
  env.DB.prepare("INSERT INTO settings VALUES (?, ?, ?)").bind(personId, date, JSON.stringify(SETTINGS)).run();

beforeEach(async () => {
  await reset();
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
});

describe("auth", () => {
  it.each([
    ["no token", undefined, 401], ["a wrong token", "Bearer nope", 401],
    ["an empty token", "Bearer ", 400], ["the wrong scheme", "Basic test-read", 400],
  ])("rejects %s", async (_, authorization, status) => {
    const res = await exports.default.fetch("http://grow.test/v1/tree", { headers: authorization ? { authorization } : {} });
    expect(res.status).toBe(status);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });

  it("limits the read token to reading the tree", async () => {
    expect((await call("GET", "/tree", "test-read")).status).toBe(200);
    for (const [method, path] of [
      ["GET", "/settings"], ["PUT", "/settings"], ["GET", "/progress"], ["GET", "/history"], ["POST", "/workouts"], ["DELETE", "/workouts/1"],
      ["PUT", `/calories/${today()}`], ["PUT", `/weight/${today()}`], ["PUT", `/daily/water/${today()}`], ["GET", "/people"], ["POST", "/invites"],
      ["POST", "/ingest/health"], ["GET", "/forest"], ["PUT", "/forest"], ["POST", "/plantings"], ["POST", "/cheers"], ["DELETE", "/session"], ["PUT", "/me/apple"],
    ] as const) {
      expect((await call(method, path, "test-read")).status, `${method} ${path}`).toBe(403);
      expect((await call(method, path)).status, `${method} ${path}`).toBe(401);
    }
  });

  it("returns JSON 404 for unknown routes and hides internal errors", async () => {
    expect(await call("GET", "/nope", OWNER)).toMatchObject({ status: 404, body: { error: "Not found" } });
    await env.DB.exec("DROP TABLE workouts");
    expect(await call("GET", "/tree", OWNER)).toMatchObject({ status: 500, body: { error: "Internal error" } });
  });
});

describe("every request", () => {
  it("refuses plain HTTP on the live site only", async () => {
    const ask = (origin: string) => exports.default.fetch(`${origin}/v1/tree`, { headers: { authorization: `Bearer ${OWNER}` } });
    const refused = await ask("http://grow.example.workers.dev");
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: "Use https" });
    expect((await ask("https://grow.example.workers.dev")).status).toBe(200);
    expect((await ask("http://localhost:8797")).status).toBe(200);
  });

  it("refuses a huge body, even without a token", async () => {
    const { status, body } = await call("POST", "/join", undefined, { code: "A".repeat(300_000) });
    expect(status).toBe(413);
    expect(body).toEqual({ error: expect.any(String) });
  });

  it("tells browsers not to guess the type of a reply", async () => {
    expect((await call("GET", "/tree", OWNER)).headers.get("x-content-type-options")).toBe("nosniff");
    expect((await call("GET", "/tree")).headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("the tree", () => {
  it("is a seed before setup", async () => {
    const { body } = await call("GET", "/tree", OWNER);
    expect(body).toEqual({ v: 1, tree: "sequoia", season: "home", stage: 0, cond: "thriving", health: 75, growth: 0, next: 2, asOf: expect.any(Number) });
  });

  it("grows when a workout is logged and goes back when it is deleted", async () => {
    await call("PUT", "/settings", OWNER, SETTINGS);
    const { status, body } = await call("POST", "/workouts", OWNER, { start: new Date().toISOString(), minutes: "42" });
    expect(status).toBe(201);
    expect((await call("GET", "/tree", OWNER)).body).toMatchObject({ growth: 1, health: 75 });
    expect((await call("DELETE", `/workouts/${body.id}`, OWNER)).status).toBe(204);
    expect((await call("GET", "/tree", OWNER)).body).toMatchObject({ growth: 0, health: 75 });
    expect((await call("DELETE", `/workouts/${body.id}`, OWNER)).status).toBe(404);
  });

  const yesterdayInHistory = async () => {
    const yesterday = addDays(today(), -1);
    return (await call("GET", `/history?from=${yesterday}&to=${yesterday}`, OWNER)).body.days[0];
  };

  it("labels calories without moving the tree, and clears them with zero", async () => {
    const yesterday = addDays(today(), -1);
    await startOn(yesterday);
    await call("PUT", `/calories/${yesterday}`, OWNER, { kcal: 3000 });
    expect(await yesterdayInHistory()).toMatchObject({ calories: "above", kcal: 3000, growth: 0, health: 75 });
    await call("PUT", `/calories/${yesterday}`, OWNER, { kcal: 0 });
    expect(await yesterdayInHistory()).toMatchObject({ calories: "not logged", kcal: null });
  });

  it("prefers a manual calorie total over a synced one", async () => {
    const yesterday = addDays(today(), -1);
    await startOn(yesterday);
    await call("PUT", `/calories/${yesterday}`, OWNER, { kcal: 2000 });
    await env.DB.prepare("INSERT INTO calories VALUES (1, ?, 'health', 9000)").bind(yesterday).run();
    expect(await yesterdayInHistory()).toMatchObject({ kcal: 2000 });
  });

  it("fills out as weight comes down, and shares the numbers only with the write token", async () => {
    const start = addDays(today(), -70);
    await startOn(start);
    await call("PUT", "/settings", OWNER, { ...SETTINGS, goalWeightKg: 90 });
    expect((await call("GET", "/progress", OWNER)).body.progress).toMatchObject({ week: { done: 0, target: 3 }, weight: null, daily: [], resting: false, welcomeBack: false });
    await call("PUT", `/weight/${start}`, OWNER, { kg: 100 });
    await call("PUT", `/weight/${today()}`, OWNER, { kg: 95 });
    const tree = (await call("GET", "/tree", "test-read")).body;
    expect(tree).toMatchObject({ health: 88, cond: "thriving" });
    expect(JSON.stringify(tree)).not.toMatch(/kg/i);
    expect((await call("GET", "/progress", OWNER)).body.progress.weight).toEqual({ startKg: 100, trendKg: 95, goalKg: 90 });
  });
});

describe("settings", () => {
  it("saves a version starting today, and keeps earlier ones", async () => {
    expect((await call("GET", "/settings", OWNER)).body).toEqual({ settings: null });
    await startOn("2026-01-05");
    await call("PUT", "/settings", OWNER, { ...SETTINGS, calorieTarget: "1800" });
    await call("PUT", "/settings", OWNER, { ...SETTINGS, calorieTarget: 1900 });
    expect((await call("GET", "/settings", OWNER)).body.settings).toMatchObject({ calorieTarget: 1900, effectiveFrom: today() });
    const { results } = await env.DB.prepare("SELECT effective_from FROM settings ORDER BY 1").all();
    expect(results.map((r) => r.effective_from)).toEqual(["2026-01-05", today()]);
  });

  it("reads versions saved before trees could be chosen", async () => {
    const { tree, season, ...old } = SETTINGS;
    await env.DB.prepare("INSERT INTO settings VALUES (1, '2026-01-05', ?)").bind(JSON.stringify(old)).run();
    expect((await call("GET", "/settings", OWNER)).body.settings).toMatchObject({ tree: "sequoia", season: "home", calorieTarget: 2000 });
  });

  it("saves the chosen tree and allows no calorie target", async () => {
    await call("PUT", "/settings", OWNER, { ...SETTINGS, tree: "oak", season: "winter", calorieTarget: null });
    expect((await call("GET", "/tree", OWNER)).body).toMatchObject({ tree: "oak", season: "winter" });
    expect((await call("GET", "/settings", OWNER)).body.settings.calorieTarget).toBeNull();
  });

  it.each([
    ["tree", "bonsai"], ["season", "monsoon"], ["calorieTarget", "lots"], ["calorieTarget", ""], ["weeklyWorkoutTarget", 8],
    ["weekStartsOn", 1.5], ["units", "stone"], ["timezone", "Mars/Base"], ["goalWeightKg", -1],
  ])("names the bad field for %s = %j", async (field, value) => {
    const { status, body } = await call("PUT", "/settings", OWNER, { ...SETTINGS, [field]: value });
    expect(status).toBe(400);
    expect(body.error).toContain(field);
  });
});

describe("logging", () => {
  it.each([
    ["POST", "/workouts", { start: "2026-12-26T08:00:00", minutes: 30 }, "start"],
    ["POST", "/workouts", { start: "2999-01-01T00:00:00Z", minutes: 30 }, "start"],
    ["POST", "/workouts", { start: "2026-12-26T08:00:00-08:00", minutes: 0 }, "minutes"],
    ["PUT", "/calories/2026-02-30", { kcal: 2000 }, "date"],
    ["PUT", "/calories/2999-01-01", { kcal: 2000 }, "date"],
    ["PUT", "/calories/2026-12-01", {}, "kcal"],
    ["PUT", "/weight/2026-12-01", { kg: 5 }, "kg"],
    ["PUT", "/weight/2026-12-01", [], "JSON object"],
  ])("rejects %s %s %j", async (method, path, body, mention) => {
    const res = await call(method, path, OWNER, body);
    expect(res.status).toBe(400);
    expect(res.body.error).toContain(mention);
  });

  it("returns days, workouts and weights in the range", async () => {
    const [yesterday, day] = [addDays(today(), -1), today()];
    await startOn(yesterday);
    await call("POST", "/workouts", OWNER, { start: new Date().toISOString(), minutes: 30, type: "Run" });
    await call("PUT", `/weight/${day}`, OWNER, { kg: 80 });
    await call("PUT", `/weight/${day}`, OWNER, { kg: 79.5 });
    const { body } = await call("GET", `/history?from=${day}&to=${day}`, OWNER);
    expect(body.days).toEqual([expect.objectContaining({ date: day, workout: true, calories: "not logged", growth: 1 })]);
    expect(body.workouts).toEqual([expect.objectContaining({ date: day, type: "Run", minutes: 30, source: "manual" })]);
    expect(body.weights).toEqual([{ date: day, kg: 79.5 }]);
    expect((await call("GET", "/history?from=x&to=y", OWNER)).status).toBe(400);
  });
});

describe("health ingest", () => {
  const ingest = (body: unknown, token = OWNER) => call("POST", "/ingest/health", token, body);
  const rows = async (table: string) => (await env.DB.prepare(`SELECT * FROM ${table}`).all()).results;

  it("changes nothing when the same data is sent again", async () => {
    const yesterday = addDays(today(), -1);
    await startOn(yesterday);
    const body = {
      calories: [{ date: yesterday, kcal: "1950" }],
      workouts: [{ start: `${yesterday}T08:00:00Z`, minutes: "42.5", type: "Running" }],
    };
    expect(await ingest(body)).toMatchObject({ status: 200, body: { calories: 1, workouts: 1 } });
    const before = [await rows("calories"), await rows("workouts")];
    const tree = (await call("GET", "/tree", OWNER)).body;
    expect(tree).toMatchObject({ growth: 1, health: 75 });
    await ingest(body);
    expect([await rows("calories"), await rows("workouts")]).toEqual(before);
    expect((await call("GET", "/tree", OWNER)).body).toMatchObject({ growth: 1, health: 75 });
  });

  it("recognizes a workout sent with a different timezone offset", async () => {
    await ingest({ workouts: [{ start: "2026-12-26T08:00:00-08:00", minutes: 42 }] });
    await ingest({ workouts: [{ start: "2026-12-26T16:00:00Z", minutes: 45 }] });
    expect(await rows("workouts")).toEqual([expect.objectContaining({ minutes: 45, type: "Workout", source: "health" })]);
  });

  it("replaces a day's total instead of adding to it", async () => {
    await ingest({ calories: [{ date: "2026-12-26", kcal: 900 }] });
    await ingest({ calories: [{ date: "2026-12-26", kcal: 2100 }] });
    expect(await rows("calories")).toEqual([expect.objectContaining({ kcal: 2100 })]);
  });

  it("leaves a manual total in charge", async () => {
    const yesterday = addDays(today(), -1);
    await startOn(yesterday);
    await call("PUT", `/calories/${yesterday}`, OWNER, { kcal: 2000 });
    await ingest({ calories: [{ date: yesterday, kcal: 9000 }] });
    const history = await call("GET", `/history?from=${yesterday}&to=${yesterday}`, OWNER);
    expect(history.body.days[0]).toMatchObject({ kcal: 2000, calories: "in range" });
  });

  it("syncs weigh-ins, but never over one typed in", async () => {
    const day = "2026-12-26";
    const saved = async () => (await rows("weights")).map(({ kg, source }) => [kg, source]);
    await ingest({ weights: [{ date: day, kg: "80.5" }] });
    await ingest({ weights: [{ date: day, kg: 80 }] });
    expect(await saved()).toEqual([[80, "health"]]);
    await call("PUT", `/weight/${day}`, OWNER, { kg: 79 });
    expect((await ingest({ weights: [{ date: day, kg: 85 }] })).body).toMatchObject({ weights: 1 });
    expect(await saved()).toEqual([[79, "manual"]]);
    expect(await ingest({ weights: [{ date: day, kg: 5 }] })).toMatchObject({ status: 400, body: { error: expect.stringContaining("weights[0].kg") } });
  });

  it("treats missing or zero calories as not logged, and accepts empty requests", async () => {
    const calories = [0, "0", "", null, undefined].map((kcal) => ({ date: "2026-12-26", kcal }));
    expect((await ingest({ calories })).body).toEqual({ calories: 0, workouts: 0, weights: 0, water: 0, steps: 0 });
    expect((await ingest({})).status).toBe(200);
  });

  it.each([
    [{ calories: [{ date: "2026-12-26", kcal: 1 }, { date: "26/12/2026", kcal: 1950 }] }, "calories[1].date"],
    [{ calories: [{ date: "2026-12-26", kcal: "lots" }] }, "calories[0].kcal"],
    [{ workouts: [{ start: "yesterday", minutes: 30 }] }, "workouts[0].start"],
    [{ workouts: [{ start: "2026-12-26T08:00:00Z", minutes: "42:10" }] }, "workouts[0].minutes"],
    [{ workouts: ["run"] }, "workouts[0]"],
    [{ calories: "1950" }, "calories must be a list"],
    [{ calories: Array(101).fill({}) }, "at most 100"],
  ])("names the problem and saves nothing for %j", async (body, mention) => {
    const res = await ingest(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toContain(mention);
    expect([...await rows("calories"), ...await rows("workouts")]).toEqual([]);
  });

  it("saves only to the person whose token was used", async () => {
    const sam = await join("Sam");
    await ingest({ workouts: [{ start: "2026-12-26T08:00:00Z", minutes: 30 }] }, sam.writeToken);
    expect(await rows("workouts")).toEqual([expect.objectContaining({ person_id: 2 })]);
  });
});

describe("water and steps", () => {
  const start = () => startOn(addDays(today(), -10)).then(() => call("PUT", "/settings", OWNER, { ...SETTINGS, leafGoals: ["water"] }));
  const drink = (amount: unknown, day = today()) => call("PUT", `/daily/water/${day}`, OWNER, { amount });
  const daily = async () => (await call("GET", "/progress", OWNER)).body.progress.daily[0];

  it("keeps the day's total, replaces it, and clears it with zero", async () => {
    await start();
    expect((await drink(250)).status).toBe(204);
    await drink("2000");
    expect(await daily()).toEqual({ kind: "water", today: 2000, target: 2000 });
    expect((await call("GET", "/tree", OWNER)).body.health).toBe(80);
    await drink(0);
    expect(await daily()).toMatchObject({ today: 0 });
    expect((await call("GET", "/tree", OWNER)).body).toMatchObject({ health: 75, cond: "thriving" });
  });

  it("syncs totals, and leaves a manual one in charge", async () => {
    await start();
    const water = [{ date: today(), amount: 900 }, { date: addDays(today(), -1), amount: 0 }];
    for (let i = 0; i < 2; i++) expect((await call("POST", "/ingest/health", OWNER, { water })).body).toMatchObject({ water: 1, steps: 0 });
    expect(await daily()).toMatchObject({ today: 900 });
    await drink(1500);
    await call("POST", "/ingest/health", OWNER, { water });
    expect(await daily()).toMatchObject({ today: 1500 });
    expect(await call("POST", "/ingest/health", OWNER, { steps: [{ date: today(), amount: -5 }] })).toMatchObject({ status: 400, body: { error: expect.stringContaining("steps[0].amount") } });
  });

  it.each([["juice", 1], ["water", -1], ["water", 20_001], ["water", "lots"], ["steps", null]])("rejects %s of %s", async (kind, amount) => {
    expect((await call("PUT", `/daily/${kind}/${today()}`, OWNER, { amount })).status).toBe(400);
  });
});

describe("stored data", () => {
  it("gives back exactly the settings that were saved", async () => {
    const all = { ...SETTINGS, tree: "oak", season: "winter", leafGoals: ["water", "steps"], stepTarget: 12000, waterTargetMl: 1800, goalWeightKg: 81.4, calorieTarget: null, units: "kg", weekStartsOn: 0, timezone: "Europe/Paris" };
    await call("PUT", "/settings", OWNER, all);
    const { settings } = (await call("GET", "/settings", OWNER)).body;
    const { effectiveFrom, ...saved } = settings;
    expect(saved).toEqual(all);
    expect(effectiveFrom).toBe(dateIn("Europe/Paris", Date.now()));
  });

  it("reads settings from before leaf goals, with weight as the goal only if one was set", async () => {
    const { leafGoals: _, waterTargetMl: __, stepTarget: ___, ...old } = SETTINGS;
    const save = (day: number, data: unknown) => env.DB.prepare("INSERT INTO settings VALUES (1, ?, ?)").bind(addDays(today(), day), JSON.stringify(data)).run();
    await save(-2, old);
    expect((await call("GET", "/settings", OWNER)).body.settings).toMatchObject({ leafGoals: [], waterTargetMl: 2000, stepTarget: 8000 });
    await save(-1, { ...old, goalWeightKg: 80 });
    expect((await call("GET", "/settings", OWNER)).body.settings).toMatchObject({ leafGoals: ["weight"], goalWeightKg: 80 });
  });

  it("reads settings and requests with a single leaf goal", async () => {
    const { leafGoals: _, ...rest } = SETTINGS;
    for (const [leafGoal, goals] of [["steps", ["steps"]], ["none", []]] as const) {
      expect((await call("PUT", "/settings", OWNER, { ...rest, goalWeightKg: 80, leafGoal })).body.settings.leafGoals).toEqual(goals);
    }
    await env.DB.prepare("UPDATE settings SET data = ?").bind(JSON.stringify({ ...rest, leafGoal: "water" })).run();
    const { settings } = (await call("GET", "/settings", OWNER)).body;
    expect(settings.leafGoals).toEqual(["water"]);
    expect(settings).not.toHaveProperty("leafGoal");
    expect((await call("PUT", "/settings", OWNER, { ...rest, leafGoal: "sleep" })).body.error).toContain("leafGoal");
  });

  it("keeps several leaf goals in order without repeats, and rejects others", async () => {
    const save = (leafGoals: unknown) => call("PUT", "/settings", OWNER, { ...SETTINGS, leafGoals });
    expect((await save(["steps", "weight", "steps"])).body.settings.leafGoals).toEqual(["weight", "steps"]);
    for (const bad of [["sleep"], "water", null, [null]]) expect(await save(bad)).toMatchObject({ status: 400, body: { error: expect.stringContaining("leafGoals") } });
  });

  it("fails loudly on damaged settings instead of scoring with them", async () => {
    await env.DB.prepare("INSERT INTO settings VALUES (1, ?, ?)").bind(today(), JSON.stringify({ ...SETTINGS, weeklyWorkoutTarget: "often" })).run();
    expect((await call("GET", "/tree", OWNER)).status).toBe(500);
  });

  it("keeps every planted tree when the banyan is added, and then accepts one", async () => {
    await reset();
    const at = env.TEST_MIGRATIONS.findIndex(({ name }) => name.startsWith("0007"));
    await applyD1Migrations(env.DB, env.TEST_MIGRATIONS.slice(0, at));
    await env.DB.exec("INSERT INTO plantings VALUES (1, '2026-02-01', 'oak'), (1, '2026-05-01', 'sequoia')");
    const rows = async () => (await env.DB.prepare("SELECT * FROM plantings ORDER BY through").all()).results;
    const before = await rows();
    await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
    expect(await rows()).toEqual(before);
    await env.DB.exec("INSERT INTO plantings VALUES (1, '2026-08-01', 'banyan')");
    expect(await rows()).toHaveLength(3);
  });

  it("keeps everyone together, and open invitations working, when forests are separated", async () => {
    await reset();
    const at = env.TEST_MIGRATIONS.findIndex(({ name }) => name.startsWith("0009"));
    await applyD1Migrations(env.DB, env.TEST_MIGRATIONS.slice(0, at));
    const code = "ABCDEFGHJK23";
    const hashed = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code))).toHex();
    await env.DB.exec("INSERT INTO people (name, created_at, sharing) VALUES ('Sam', 1, 'growth'), ('Kim', 1, 'leaves')");
    await env.DB.prepare("INSERT INTO invites (code_hash, name, expires_at) VALUES (?, 'Lee', unixepoch() + 600)").bind(hashed).run();
    const rows = async () => (await env.DB.prepare("SELECT id, name, read_hash, write_hash, created_at, sharing FROM people ORDER BY id").all()).results;
    const before = await rows();
    await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
    expect(await rows()).toEqual(before);
    const lee = await call("POST", "/join", undefined, { code });
    expect(lee.status).toBe(201);
    expect((await call("GET", "/forest", lee.body.writeToken)).body.trees.map((t: { name: string }) => t.name)).toEqual(["Sam", "Kim", "Lee"]);
  });

  it("keeps everyone signed in when each device gets its own tokens", async () => {
    await reset();
    await applyD1Migrations(env.DB, env.TEST_MIGRATIONS.slice(0, env.TEST_MIGRATIONS.findIndex(({ name }) => name.startsWith("0011"))));
    const hashed = async (token: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))).toHex();
    const add = async (name: string) => env.DB.prepare("INSERT INTO people (name, read_hash, write_hash, created_at) VALUES (?, ?, ?, 1)")
      .bind(name, await hashed(`${name}-read`), await hashed(`${name}-write`)).run();
    await add("Sam");
    await add("Kim");
    await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
    for (const name of ["Sam", "Kim"]) {
      expect((await call("GET", "/me", `${name}-read`)).body.name).toBe(name);
      expect((await call("GET", "/settings", `${name}-read`)).status).toBe(403);
      expect((await call("GET", "/settings", `${name}-write`)).status).toBe(200);
    }
    expect((await call("DELETE", "/session", "Sam-write")).status).toBe(204);
    expect((await call("GET", "/tree", "Sam-read")).status).toBe(401);
    expect((await call("GET", "/tree", "Kim-read")).status).toBe(200);
  });

  it.each([
    ["a made-up date", "INSERT INTO plantings VALUES (1, '2026-02-31', 'oak')"],
    ["an unknown tree", "INSERT INTO plantings VALUES (1, '2026-02-01', 'palm')"],
    ["an unknown kind", "INSERT INTO dailies VALUES (1, 'juice', '2026-02-01', 'manual', 5)"],
    ["an unknown source", "INSERT INTO dailies VALUES (1, 'water', '2026-02-01', 'guess', 5)"],
    ["a total of zero", "INSERT INTO dailies VALUES (1, 'water', '2026-02-01', 'manual', 0)"],
    ["a total in words", "INSERT INTO dailies VALUES (1, 'water', '2026-02-01', 'manual', 'lots')"],
    ["an unknown person", "INSERT INTO dailies VALUES (99, 'water', '2026-02-01', 'manual', 5)"],
  ])("refuses to store %s", async (_, sql) => {
    await expect(env.DB.prepare(sql).run()).rejects.toThrow();
  });
});

describe("people", () => {
  beforeEach(ownerJoins);

  it("gives an invited person their own empty tree", async () => {
    await call("PUT", "/settings", OWNER, SETTINGS);
    await call("POST", "/workouts", OWNER, { start: new Date().toISOString(), minutes: 30 });
    const sam = await join("Sam");
    expect((await call("GET", "/me", sam.writeToken)).body).toEqual({ name: "Sam", owner: false, apple: false });
    expect((await call("GET", "/me", OWNER)).body).toEqual({ name: "Owner", owner: true, apple: false });
    expect((await call("GET", "/tree", sam.readToken)).body.growth).toBe(0);
    expect((await call("GET", "/settings", sam.writeToken)).body).toEqual({ settings: null });
    expect((await call("GET", "/settings", sam.readToken)).status).toBe(403);
  });

  it("keeps each person's logs apart", async () => {
    const [sam, kim] = [await join("Sam"), await join("Kim")];
    const start = new Date().toISOString();
    const ids: number[] = [];
    for (const { writeToken } of [sam, kim]) {
      await call("PUT", "/settings", writeToken, SETTINGS);
      ids.push((await call("POST", "/workouts", writeToken, { start, minutes: 30 })).body.id);
    }
    await call("PUT", `/weight/${today()}`, sam.writeToken, { kg: 80 });
    expect((await call("DELETE", `/workouts/${ids[0]}`, kim.writeToken)).status).toBe(404);
    expect((await call("DELETE", `/workouts/${ids[0]}`, OWNER)).status).toBe(404);
    const history = (await call("GET", `/history?from=${today()}&to=${today()}`, kim.writeToken)).body;
    expect(history.workouts.map((w: { id: number }) => w.id)).toEqual([ids[1]]);
    expect(history.weights).toEqual([]);
    expect((await call("GET", "/tree", sam.readToken)).body.growth).toBe(1);
  });

  it("lets anyone invite to their own forest, but only the owner replace access or list people", async () => {
    const sam = await join("Sam");
    expect((await call("POST", "/invites", sam.writeToken, { personId: 2 })).status).toBe(403);
    expect((await call("POST", "/invites", sam.readToken, { name: "Eve", forestId: 1 })).status).toBe(403);
    expect((await call("POST", "/invites", sam.writeToken, { name: "Eve", forestId: 9 })).status).toBe(404);
    expect((await call("POST", "/invites", sam.writeToken, { name: "Eve" })).status).toBe(400);
    expect((await call("POST", "/invites", sam.writeToken, { name: "Eve", forestId: 1 })).status).toBe(201);
    expect((await call("GET", "/people", sam.writeToken)).status).toBe(403);
    expect((await call("GET", "/people", OWNER)).body).toEqual({ people: [{ id: 2, name: "Sam" }] });
  });

  it("makes codes that last two days", async () => {
    const { body } = await invite("Sam");
    expect(Math.abs(body.expiresAt - (Date.now() / 1000 + 2 * 86_400))).toBeLessThan(60);
  });

  it("limits open invitations, and stops new people when full, except for the owner's", async () => {
    const sam = await join("Sam");
    for (let i = 0; i < 10; i++) expect((await call("POST", "/invites", sam.writeToken, { name: "Eve", forestId: 1 })).status).toBe(201);
    expect((await call("POST", "/invites", sam.writeToken, { name: "Eve", forestId: 1 })).body.error).toContain("many invitations");
    await env.DB.exec("DELETE FROM invites");
    await env.DB.batch(Array.from({ length: 48 }, () => env.DB.prepare("INSERT INTO people (name, created_at) VALUES ('Crowd', 1)")));
    expect((await call("POST", "/invites", sam.writeToken, { name: "Eve", forestId: 1 })).body.error).toContain("full");
    expect((await invite("Eve")).status).toBe(201);
  });

  it("accepts a code once, however it is typed", async () => {
    const { body } = await invite("Sam");
    expect(body.code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    const typed = ` ${body.code.toLowerCase().replaceAll("-", " ")} `;
    expect((await call("POST", "/join", undefined, { code: typed })).status).toBe(201);
    expect((await call("POST", "/join", undefined, { code: body.code })).status).toBe(400);
    expect((await call("GET", "/people", OWNER)).body.people).toHaveLength(1);
  });

  it("creates one person when a code is used twice at once", async () => {
    const { body } = await invite("Sam");
    const tries = await Promise.all([1, 2, 3].map(() => call("POST", "/join", undefined, { code: body.code })));
    expect(tries.map((t) => t.status).sort()).toEqual([201, 400, 400]);
    expect((await call("GET", "/people", OWNER)).body.people).toHaveLength(1);
  });

  it("refuses wrong and expired codes", async () => {
    expect((await call("POST", "/join", undefined, { code: "AAAA-AAAA-AAAA" })).status).toBe(400);
    const { body } = await invite("Sam");
    await env.DB.exec("UPDATE invites SET expires_at = unixepoch() - 1");
    expect((await call("POST", "/join", undefined, { code: body.code })).status).toBe(400);
  });

  it("replaces lost tokens without losing the tree", async () => {
    const old = await join("Sam");
    await call("PUT", "/settings", old.writeToken, SETTINGS);
    await call("POST", "/workouts", old.writeToken, { start: new Date().toISOString(), minutes: 30 });
    const { body } = await call("POST", "/invites", OWNER, { personId: 2 });
    expect((await call("GET", "/tree", old.readToken)).status).toBe(200);
    const fresh = (await call("POST", "/join", undefined, { code: body.code })).body;
    expect((await call("GET", "/tree", old.readToken)).status).toBe(401);
    expect((await call("GET", "/tree", old.writeToken)).status).toBe(401);
    expect((await call("GET", "/tree", fresh.readToken)).body.growth).toBe(1);
    expect((await call("POST", "/invites", OWNER, { personId: 99 })).status).toBe(404);
    expect((await call("POST", "/invites", OWNER, { personId: 1 })).status).toBe(400);
  });

  describe("deleting", () => {
    /** Every row in the database, by table. */
    async function dump() {
      const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT GLOB '_*' AND name NOT GLOB 'sqlite_*' AND name != 'd1_migrations'").all<{ name: string }>();
      const rows = await Promise.all(results.map(async ({ name }) => [name, (await env.DB.prepare(`SELECT * FROM "${name}"`).all()).results] as const));
      return Object.fromEntries(rows);
    }
    /** Someone with at least one row in every table. */
    async function fill(name: string, id: number) {
      const tokens = await join(name);
      await call("PUT", "/settings", tokens.writeToken, SETTINGS);
      await call("POST", "/workouts", tokens.writeToken, { start: new Date().toISOString(), minutes: 30 });
      await call("PUT", `/calories/${today()}`, tokens.writeToken, { kcal: 2000 });
      await call("PUT", `/weight/${today()}`, tokens.writeToken, { kg: 80 });
      await call("PUT", `/daily/water/${today()}`, tokens.writeToken, { amount: 900 });
      await env.DB.prepare("INSERT INTO plantings VALUES (?, ?, 'oak')").bind(id, today()).run();
      await env.DB.prepare("INSERT INTO cheers VALUES (?1, 1, ?2, unixepoch()), (1, ?1, ?2, unixepoch())").bind(id, today()).run();
      await call("POST", "/invites", OWNER, { personId: id });
      await call("POST", "/forests", tokens.writeToken, { name: `${name}'s friends` });
      return tokens;
    }

    it("leaves no trace of someone, and nobody else loses anything", async () => {
      await fill("Kim", 2);
      const before = await dump();
      const sam = await fill("Sam", 3);
      for (const [table, rows] of Object.entries(await dump())) expect(rows.length, table).toBeGreaterThan(before[table]!.length);
      expect((await call("DELETE", "/me", sam.writeToken)).status).toBe(204);
      const after = await dump();
      expect(JSON.stringify(after)).not.toContain("Sam");
      // Kim's spent invite goes too. The unused one stays.
      expect({ ...after, invites: [] }).toEqual({ ...before, invites: [] });
      expect(after.invites).toEqual(before.invites!.filter((invite) => invite.used_at === null));
      expect((await call("GET", "/tree", sam.readToken)).status).toBe(401);
      expect((await call("GET", "/tree", sam.writeToken)).status).toBe(401);
    });

    it("needs the write token, and never deletes the owner", async () => {
      const sam = await join("Sam");
      expect((await call("DELETE", "/me", sam.readToken)).status).toBe(403);
      expect((await call("DELETE", "/me", OWNER)).status).toBe(403);
      expect((await call("DELETE", "/people/1", OWNER, { name: "Owner" })).status).toBe(400);
      expect((await call("GET", "/me", OWNER)).status).toBe(200);
    });

    it("lets only the owner remove someone else, by id and name", async () => {
      const [sam] = [await join("Sam"), await join("Kim")];
      expect((await call("DELETE", "/people/3", sam.writeToken, { name: "Kim" })).status).toBe(403);
      expect((await call("DELETE", "/people/3", OWNER, { name: "Sam" })).status).toBe(404);
      expect((await call("GET", "/people", OWNER)).body.people).toHaveLength(2);
      expect((await call("DELETE", "/people/3", OWNER, { name: "Kim" })).status).toBe(204);
      expect((await call("GET", "/people", OWNER)).body).toEqual({ people: [{ id: 2, name: "Sam" }] });
    });
  });

  describe("signed in on several devices", () => {
    /** What Sign in with Apple does on another phone, without Apple. */
    async function addDevice(personId: number, name: string) {
      const hashed = async (token: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))).toHex();
      const tokens = { readToken: `${name}-read`, writeToken: `${name}-write` };
      const device = await hashed(tokens.writeToken);
      await env.DB.prepare("INSERT INTO tokens VALUES (?1, ?3, 1, ?1, 0), (?2, ?3, 0, ?1, 0)").bind(device, await hashed(tokens.readToken), personId).run();
      return tokens;
    }
    const status = async (token: string) => (await call("GET", "/tree", token)).status;

    it("disconnects one, with its widget, and leaves the others connected", async () => {
      const phone = await join("Sam");
      const tablet = await addDevice(2, "tablet");
      const kim = await join("Kim");
      expect((await call("DELETE", "/session", phone.readToken)).status).toBe(403);
      expect((await call("DELETE", "/session", phone.writeToken)).status).toBe(204);
      for (const gone of [phone.writeToken, phone.readToken]) expect(await status(gone)).toBe(401);
      for (const kept of [tablet.writeToken, tablet.readToken, kim.writeToken, kim.readToken]) expect(await status(kept)).toBe(200);
      expect((await call("GET", "/me", tablet.writeToken)).body.name).toBe("Sam");
      // Nothing that undoing this release would bring back.
      expect(await env.DB.prepare("SELECT read_hash, write_hash FROM people WHERE id = 2").first()).toEqual({ read_hash: null, write_hash: null });
    });

    it("stops every one when lost access is replaced", async () => {
      const phone = await join("Sam");
      const tablet = await addDevice(2, "tablet");
      const kim = await join("Kim");
      const { body } = await call("POST", "/invites", OWNER, { personId: 2 });
      const fresh = (await call("POST", "/join", undefined, { code: body.code })).body;
      for (const gone of [phone.writeToken, phone.readToken, tablet.writeToken, tablet.readToken]) expect(await status(gone)).toBe(401);
      for (const kept of [fresh.writeToken, fresh.readToken, kim.writeToken]) expect(await status(kept)).toBe(200);
    });

    it("never signs out the owner's own tokens", async () => {
      expect((await call("DELETE", "/session", OWNER)).status).toBe(204);
      expect(await status(OWNER)).toBe(200);
      expect(await status("test-read")).toBe(200);
    });
  });

  it("stores no usable tokens or codes", async () => {
    const { body } = await invite("Sam");
    const tokens = (await call("POST", "/join", undefined, { code: body.code })).body;
    const dump = JSON.stringify([(await env.DB.prepare("SELECT * FROM people").all()).results, (await env.DB.prepare("SELECT * FROM invites").all()).results, (await env.DB.prepare("SELECT * FROM tokens").all()).results]);
    for (const secret of [body.code, body.code.replaceAll("-", ""), tokens.readToken, tokens.writeToken]) expect(dump).not.toContain(secret);
  });
});

describe("forests", () => {
  beforeEach(ownerJoins);
  const share = (token: string, name: string, sharing: string, id = 1) => call("PUT", "/forest", token, { id, name, sharing });
  const leave = (token: string, id = 1) => call("DELETE", `/forests/${id}/me`, token);
  const look = async (token: string, id?: number) => (await call("GET", id ? `/forest?id=${id}` : "/forest", token)).body as Forest;
  const names = async (token: string, id?: number) => (await look(token, id)).trees.map((t) => t.name);

  it("includes invited people from the start, and shows members only to members", async () => {
    const [sam, kim] = [await join("Sam"), await join("Kim")];
    await leave(OWNER);
    expect(await look(OWNER)).toEqual({ id: null, title: null, mine: false, forests: [], invitations: [], known: [], name: "Owner", sharing: "none", trees: [], cheers: [], planted: [] });
    expect(await look(kim.writeToken)).toMatchObject({ id: 1, title: "Family forest", mine: false, name: "Kim", sharing: "growth", forests: [{ id: 1, name: "Family forest", mine: false, people: [{ id: 2, invited: false }] }] });
    expect((await look(kim.writeToken)).trees.map((t) => [t.name, t.you])).toEqual([["Sam", false], ["Kim", true]]);
    expect((await leave(sam.writeToken)).status).toBe(204);
    expect(await names(sam.writeToken)).toEqual([]);
    expect(await names(kim.writeToken)).toEqual(["Kim"]);
  });

  it("doesn't put someone back in the forest when their lost access is replaced", async () => {
    const sam = await join("Sam");
    await leave(sam.writeToken);
    const { body } = await call("POST", "/invites", OWNER, { personId: 2 });
    const again = (await call("POST", "/join", undefined, { code: body.code })).body;
    expect((await look(again.writeToken)).id).toBeNull();
  });

  it("matches each person's own tree, and hides leaves unless they are shared", async () => {
    const sam = await join("Sam");
    await startOn(addDays(today(), -20));
    await startOn(addDays(today(), -20), 2);
    for (const [token, name, sharing] of [[OWNER, "Alex", "growth"], [sam.writeToken, "Sam", "leaves"]] as const) {
      await call("PUT", "/settings", token, { ...SETTINGS, goalWeightKg: 90 });
      await call("PUT", `/weight/${addDays(today(), -14)}`, token, { kg: 100 });
      await call("PUT", `/weight/${today()}`, token, { kg: 98 });
      await share(token, name, sharing);
    }
    await call("POST", "/workouts", sam.writeToken, { start: new Date().toISOString(), minutes: 30 });
    const own = (await call("GET", "/tree", sam.writeToken)).body;
    expect(own.health).toBeGreaterThan(75);
    const { trees } = (await call("GET", "/forest", OWNER)).body;
    // The exact shape, so nothing private is ever added by accident.
    expect(trees).toEqual([
      { id: 1, name: "Alex", you: true, tree: "sequoia", season: "home", stage: 0, growth: 0, health: null, planted: [], cheered: false },
      { id: 2, name: "Sam", you: false, tree: "sequoia", season: "home", stage: own.stage, growth: 1, health: own.health, planted: [], cheered: false },
    ]);
  });

  it("plants a fully grown tree for good and starts a new seed", async () => {
    await startOn(addDays(today(), -400));
    await share(OWNER, "Alex", "growth");
    const logWorkouts = (from: number, count: number) => env.DB.batch(Array.from({ length: count }, (_, i) =>
      env.DB.prepare("INSERT INTO workouts (person_id, source, start, minutes, type) VALUES (1, 'health', ?, 30, 'Run')")
        .bind(Date.parse(`${addDays(today(), -from + i * 3)}T12:00Z`))));
    await logWorkouts(399, 79);
    expect(await call("POST", "/plantings", OWNER, { tree: "oak" })).toMatchObject({ status: 400, body: { error: expect.stringContaining("fully grown") } });
    await logWorkouts(100, 1);
    expect((await call("GET", "/tree", OWNER)).body).toMatchObject({ stage: 6, growth: 80 });
    expect((await call("POST", "/plantings", OWNER, { tree: "palm" })).status).toBe(400);
    expect((await call("POST", "/plantings", OWNER, { tree: "oak" })).status).toBe(204);
    expect((await call("GET", "/tree", OWNER)).body).toMatchObject({ tree: "oak", stage: 0, growth: 0 });
    expect((await call("GET", "/forest", OWNER)).body.trees[0]).toMatchObject({ tree: "oak", growth: 0, planted: ["sequoia"] });
    // A second tap must not plant the new seed.
    expect((await call("POST", "/plantings", OWNER, { tree: "oak" })).status).toBe(400);
    await call("POST", "/workouts", OWNER, { start: new Date().toISOString(), minutes: 30 });
    expect((await call("GET", "/tree", OWNER)).body.growth).toBe(1);
  });

  describe("cheering", () => {
    const cheer = (token: string, personId: unknown) => call("POST", "/cheers", token, { personId });
    const cheersFor = async (token: string) => (await call("GET", "/forest", token)).body.cheers;
    const cheeredBy = async (token: string) => (await call("GET", "/forest", token)).body.trees.filter((t: { cheered: boolean }) => t.cheered).map((t: { name: string }) => t.name);

    it("reaches only the person cheered, once a day, however often it is tapped", async () => {
      const [sam, kim, lee] = [await join("Sam"), await join("Kim"), await join("Lee")];
      for (let i = 0; i < 3; i++) expect((await cheer(sam.writeToken, 3)).status).toBe(204);
      expect(await cheersFor(kim.writeToken)).toEqual([{ name: "Sam", date: today() }]);
      expect(await cheeredBy(sam.writeToken)).toEqual(["Kim"]);
      for (const other of [sam, lee]) expect(await cheersFor(other.writeToken)).toEqual([]);
      for (const other of [kim, lee]) expect(await cheeredBy(other.writeToken)).toEqual([]);
    });

    it("can be sent again the next day, fades after two, and is deleted after a week", async () => {
      const [sam, kim] = [await join("Sam"), await join("Kim")];
      const age = (days: number) => env.DB.prepare("UPDATE cheers SET date = ?, sent_at = unixepoch() - ? WHERE date = ?").bind(addDays(today(), -days), days * 86_400, today()).run();
      await cheer(sam.writeToken, 3);
      await age(1);
      expect(await cheeredBy(sam.writeToken)).toEqual([]);
      await cheer(sam.writeToken, 3);
      expect(await cheersFor(kim.writeToken)).toHaveLength(2);
      await age(8);
      expect(await cheersFor(kim.writeToken)).toHaveLength(1);
      await cheer(kim.writeToken, 2);
      expect((await env.DB.prepare("SELECT * FROM cheers").all()).results).toHaveLength(2);
    });

    it("works only between members, without revealing who exists", async () => {
      const [sam, kim] = [await join("Sam"), await join("Kim")];
      const missing = await cheer(sam.writeToken, 99);
      expect(missing.status).toBe(404);
      await leave(OWNER);
      expect(await cheer(sam.writeToken, 1)).toMatchObject({ status: 404, body: missing.body });
      expect((await cheer(OWNER, 2)).status).toBe(404);
      expect((await cheer(sam.writeToken, 2)).status).toBe(400);
      expect((await cheer(sam.writeToken, "Kim")).status).toBe(400);
      await cheer(sam.writeToken, 3);
      await leave(sam.writeToken);
      expect(await cheersFor(kim.writeToken)).toEqual([]);
    });
  });

  describe("in several forests", () => {
    const start = async (token: string, name: string): Promise<number> => (await call("POST", "/forests", token, { name })).body.id;
    const ask = (token: string, forestId: number, personId: number) => call("POST", `/forests/${forestId}/members`, token, { personId });

    /** Sam (2) is in Family with Kim (3), and in Friends with Lee (4). Kim and Lee have nothing in common. The owner has left. */
    async function overlap() {
      const [sam, kim] = [await join("Sam"), await join("Kim")];
      await leave(OWNER);
      const friends = await start(sam.writeToken, "Friends");
      const lee = await join("Lee", friends, sam.writeToken);
      return { sam, kim, lee, friends };
    }

    it("shows each forest only to the people in it", async () => {
      const { sam, kim, lee, friends } = await overlap();
      expect(await names(sam.writeToken, 1)).toEqual(["Sam", "Kim"]);
      expect(await names(sam.writeToken, friends)).toEqual(["Sam", "Lee"]);
      expect((await look(sam.writeToken)).forests).toEqual([
        { id: 1, name: "Family forest", mine: true, people: [{ id: 3, invited: false }] }, { id: friends, name: "Friends", mine: true, people: [{ id: 4, invited: false }] },
      ]);
      // Asking for someone else's forest shows your own.
      expect(await look(kim.writeToken, friends)).toMatchObject({ id: 1, forests: [{ id: 1 }] });
      expect(JSON.stringify(await look(kim.writeToken, friends))).not.toMatch(/Lee|Friends/);
      expect(JSON.stringify(await look(lee.writeToken, 1))).not.toMatch(/Kim|Family/);
    });

    it("keeps what someone shares apart for each forest", async () => {
      const { sam, kim, lee, friends } = await overlap();
      await share(sam.writeToken, "Sammy", "leaves", 1);
      const seen = async (token: string) => (await look(token)).trees.find((t) => t.name === "Sammy")!.health;
      expect(await seen(kim.writeToken)).toEqual(expect.any(Number));
      expect(await seen(lee.writeToken)).toBeNull();
      expect((await look(sam.writeToken, friends)).sharing).toBe("growth");
    });

    it("shows nothing either way until an invitation is accepted", async () => {
      const { sam, kim, lee, friends } = await overlap();
      expect((await look(sam.writeToken, friends)).known).toEqual([{ id: 3, name: "Kim", invited: false }]);
      for (let i = 0; i < 2; i++) expect((await ask(sam.writeToken, friends, 3)).status).toBe(204);
      expect((await look(sam.writeToken, friends)).known).toEqual([{ id: 3, name: "Kim", invited: true }]);
      expect(await look(kim.writeToken, friends)).toMatchObject({ id: 1, invitations: [{ id: friends, name: "Friends", from: "Sam", people: ["Sam", "Lee"] }] });
      expect((await look(lee.writeToken)).forests[0]!.people).toEqual([{ id: 2, invited: false }, { id: 3, invited: true }]);
      expect(await names(lee.writeToken)).toEqual(["Sam", "Lee"]);
      // Being invited gives no other rights.
      expect((await call("POST", "/cheers", kim.writeToken, { personId: 4 })).status).toBe(404);
      expect((await call("POST", "/invites", kim.writeToken, { name: "Eve", forestId: friends })).status).toBe(404);
      expect((await ask(kim.writeToken, friends, 2)).status).toBe(404);
      expect((await share(kim.writeToken, "Kim", "growth", friends)).status).toBe(204);
      expect(await names(lee.writeToken)).toEqual(["Sam", "Kim", "Lee"]);
      expect((await look(kim.writeToken, friends)).invitations).toEqual([]);
      expect((await call("POST", "/cheers", kim.writeToken, { personId: 4 })).status).toBe(204);
    });

    it("can turn an invitation down", async () => {
      const { sam, kim, friends } = await overlap();
      await ask(sam.writeToken, friends, 3);
      expect((await leave(kim.writeToken, friends)).status).toBe(204);
      expect((await look(kim.writeToken)).invitations).toEqual([]);
      expect((await share(kim.writeToken, "Kim", "growth", friends)).status).toBe(404);
    });

    it("invites only people you share a forest with, without revealing who exists", async () => {
      const { kim, lee, friends } = await overlap();
      const missing = await ask(lee.writeToken, friends, 99);
      expect(missing.status).toBe(404);
      expect(await ask(lee.writeToken, friends, 3)).toMatchObject({ status: 404, body: missing.body });
      expect(await ask(kim.writeToken, friends, 2)).toMatchObject({ status: 404, body: (await ask(kim.writeToken, 99, 2)).body });
    });

    it("turns a link into an invitation for someone who already has a tree, once", async () => {
      const { sam, kim, lee, friends } = await overlap();
      const use = (token: string, code: string) => call("POST", "/forests/code", token, { code });
      const { body: { code } } = await call("POST", "/invites", sam.writeToken, { name: "Kim", forestId: friends });
      // Someone already there can't waste it.
      expect((await use(lee.writeToken, code)).status).toBe(400);
      expect((await use(kim.writeToken, code)).status).toBe(204);
      expect((await look(kim.writeToken)).invitations).toMatchObject([{ id: friends, from: "Sam" }]);
      expect(await names(lee.writeToken)).toEqual(["Sam", "Lee"]);
      expect((await use(kim.writeToken, code)).status).toBe(400);
      expect((await call("POST", "/join", undefined, { code })).status).toBe(400);
      const lost = (await call("POST", "/invites", OWNER, { personId: 2 })).body.code;
      expect((await use(kim.writeToken, lost)).status).toBe(400);
    });

    it("lets only the person who started a forest rename it or remove people, by id and name", async () => {
      const { sam, kim, lee, friends } = await overlap();
      const remove = (token: string, id: number, name: string) => call("DELETE", `/forests/${friends}/members/${id}`, token, { name });
      const { body: { code } } = await call("POST", "/invites", lee.writeToken, { name: "Eve", forestId: friends });
      expect((await call("PUT", `/forests/${friends}`, lee.writeToken, { name: "Mine" })).status).toBe(403);
      expect((await call("PUT", `/forests/${friends}`, kim.writeToken, { name: "Mine" })).status).toBe(404);
      expect((await call("PUT", `/forests/${friends}`, sam.writeToken, { name: "Runners" })).status).toBe(204);
      expect(await look(lee.writeToken)).toMatchObject({ title: "Runners", mine: false });
      expect((await remove(lee.writeToken, 2, "Sam")).status).toBe(403);
      expect((await remove(sam.writeToken, 2, "Sam")).status).toBe(400);
      expect((await remove(sam.writeToken, 4, "Kim")).status).toBe(404);
      expect((await remove(sam.writeToken, 4, "Lee")).status).toBe(204);
      expect(await names(sam.writeToken, friends)).toEqual(["Sam"]);
      expect((await look(lee.writeToken)).id).toBeNull();
      // Nor can they come back with a code they made earlier.
      expect((await call("POST", "/forests/code", lee.writeToken, { code })).status).toBe(400);
    });

    it("passes a forest on when its starter leaves, and deletes it after the last person", async () => {
      const { sam, lee, friends } = await overlap();
      await leave(sam.writeToken, friends);
      expect(await look(lee.writeToken)).toMatchObject({ id: friends, mine: true });
      await call("POST", "/invites", lee.writeToken, { name: "Eve", forestId: friends });
      await leave(lee.writeToken, friends);
      expect((await env.DB.prepare("SELECT id FROM forests").all()).results).toEqual([{ id: 1 }]);
      expect((await env.DB.prepare("SELECT * FROM invites WHERE forest_id = ?").bind(friends).all()).results).toEqual([]);
      // Its number is never used again.
      expect(await start(lee.writeToken, "New")).toBeGreaterThan(friends);
    });

    it("passes a forest on when its starter is deleted, and keeps their invitations", async () => {
      const { sam, kim, lee, friends } = await overlap();
      await ask(sam.writeToken, friends, 3);
      expect((await call("DELETE", "/me", sam.writeToken)).status).toBe(204);
      expect(await look(lee.writeToken)).toMatchObject({ id: friends, mine: true });
      expect((await look(kim.writeToken)).invitations).toEqual([{ id: friends, name: "Friends", from: null, people: ["Lee"] }]);
    });

    it("lets nobody cheer across, and hides earlier cheers once nothing is shared", async () => {
      const { sam, kim, lee, friends } = await overlap();
      const cheer = (token: string, personId: number) => call("POST", "/cheers", token, { personId });
      const missing = await cheer(kim.writeToken, 99);
      expect(await cheer(kim.writeToken, 4)).toMatchObject({ status: 404, body: missing.body });
      expect((await cheer(sam.writeToken, 4)).status).toBe(204);
      expect((await look(lee.writeToken)).cheers).toHaveLength(1);
      await leave(sam.writeToken, friends);
      expect((await look(sam.writeToken)).id).toBe(1);
      expect((await look(lee.writeToken)).cheers).toEqual([]);
    });

    it("has room for 20 people in a forest and 10 forests for a person", async () => {
      const { sam, friends } = await overlap();
      await env.DB.batch(Array.from({ length: 18 }, (_, i) => env.DB.prepare("INSERT INTO people (id, name, created_at) VALUES (?, 'Crowd', 1)").bind(100 + i)));
      await env.DB.batch(Array.from({ length: 18 }, (_, i) => env.DB.prepare("INSERT INTO members (person_id, forest_id, sharing, since) VALUES (?, ?, 'none', 1)").bind(100 + i, friends)));
      expect((await ask(sam.writeToken, friends, 3)).body.error).toContain("room for 20");
      expect((await call("POST", "/invites", sam.writeToken, { name: "Eve", forestId: friends })).status).toBe(400);
      await env.DB.batch(Array.from({ length: 8 }, (_, i) => env.DB.prepare("INSERT INTO forests (id, created_at, name, owner_id) VALUES (?, 1, 'More', 3)").bind(50 + i)));
      await env.DB.batch(Array.from({ length: 8 }, (_, i) => env.DB.prepare("INSERT INTO members (person_id, forest_id, sharing, since) VALUES (2, ?, 'growth', 1)").bind(50 + i)));
      expect((await call("POST", "/forests", sam.writeToken, { name: "Too many" })).body.error).toContain("be in 10");
    });

    it("lets someone start three forests, and another after deleting one", async () => {
      const { sam, friends } = await overlap();
      // The family forest passed to Sam when its starter left, so it counts too.
      await start(sam.writeToken, "Three");
      const again = () => call("POST", "/forests", sam.writeToken, { name: "Four" });
      expect(await again()).toMatchObject({ status: 400, body: { error: expect.stringContaining("start 3") } });
      expect((await look(sam.writeToken)).forests.map((one) => one.mine)).toEqual([true, true, true]);
      expect((await call("DELETE", `/forests/${friends}`, sam.writeToken)).status).toBe(204);
      expect((await again()).status).toBe(201);
      // Being in someone else's doesn't count.
      const theirs = await join("Max", (await look(sam.writeToken)).forests[1]!.id, sam.writeToken);
      for (const name of ["One", "Two", "Three"]) expect((await call("POST", "/forests", theirs.writeToken, { name })).status).toBe(201);
    });

    it("lets only its starter delete a forest, with its invitations and nobody's tree", async () => {
      const { sam, kim, lee, friends } = await overlap();
      await ask(sam.writeToken, friends, 3);
      const { body: { code } } = await call("POST", "/invites", lee.writeToken, { name: "Eve", forestId: friends });
      const remove = (token: string) => call("DELETE", `/forests/${friends}`, token);
      expect((await remove(lee.writeToken)).status).toBe(403);
      expect((await remove(kim.writeToken)).status).toBe(404);
      expect((await remove(sam.readToken)).status).toBe(403);
      expect((await remove(sam.writeToken)).status).toBe(204);
      expect((await remove(sam.writeToken)).status).toBe(404);
      expect((await look(lee.writeToken)).id).toBeNull();
      expect((await look(kim.writeToken)).invitations).toEqual([]);
      expect(await names(sam.writeToken)).toContain("Kim");
      expect((await call("GET", "/tree", lee.writeToken)).status).toBe(200);
      expect((await call("POST", "/join", undefined, { code })).status).toBe(400);
    });
  });

  it("moves everyone into the new table, and leaves a way back for those who had left", async () => {
    await reset();
    await applyD1Migrations(env.DB, env.TEST_MIGRATIONS.slice(0, 9));
    await env.DB.exec("INSERT INTO people (id, name, created_at, sharing, forest_id) VALUES (2, 'Sam', 5, 'leaves', 1), (3, 'Kim', 6, 'growth', 1), (4, 'Lee', 7, 'growth', NULL)");
    await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
    expect((await env.DB.prepare("SELECT person_id, forest_id, sharing FROM members").all()).results).toEqual([
      { person_id: 1, forest_id: 1, sharing: "none" }, { person_id: 2, forest_id: 1, sharing: "leaves" }, { person_id: 3, forest_id: 1, sharing: "growth" },
    ]);
    expect((await look(OWNER)).invitations).toEqual([{ id: 1, name: "Family forest", from: null, people: ["Sam", "Kim"] }]);
  });

  it("rejects a missing name or an unknown choice", async () => {
    expect(await share(OWNER, " ", "growth")).toMatchObject({ status: 400, body: { error: expect.stringContaining("name") } });
    expect((await share(OWNER, "Alex", "none")).status).toBe(400);
    expect(await share(OWNER, "Alex", "everything")).toMatchObject({ status: 400, body: { error: expect.stringContaining("sharing") } });
    expect((await call("PUT", "/forest", OWNER, { id: 1, name: "Alex" })).status).toBe(400);
  });
});
