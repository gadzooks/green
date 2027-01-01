import {
  addDays, canPlant, type Cheer, CONFIG, ENDLESS_TREE, computeProgress, computeTree, type DailyTotal, dateIn, daysBetween, DEFAULT_SETTINGS, type Forest, type ForestTree,
  type Planting, replay, type Settings, type SettingsVersion, type Sharing, type Season, stageFor, type Surprise, TREE_KINDS, type TreeKind, type WeighIn, MAX_STARTED,
} from "@grow/engine";
import { TREES } from "@grow/art";
import type { Client, Result } from "./api.ts";

/** Made-up friends at very different sizes, so the forest can be checked with a crowd. */
const FRIENDS: ForestTree[] = ([
  ["Maya", "oak", 34, ["cypress"]], ["Theo", "cypress", 9, []], ["Priya", "rainforest", 62, []], ["Sam", "sequoia", 1, []], ["Lena", "banyan", 95, []],
] as [string, TreeKind, number, TreeKind[]][]).map(([name, tree, growth, planted], i) =>
  ({ id: i + 2, name, you: false, tree, season: "home", stage: stageFor(growth), growth, health: null, planted, cheered: false }));
export const MOST_FRIENDS = FRIENDS.length;

interface Workout {
  id: number;
  start: number;
  minutes: number;
  type: string;
}
interface World {
  versions: SettingsVersion[];
  workouts: Workout[];
  weights: WeighIn[];
  calories: { date: string; kcal: number }[];
  dailies: DailyTotal[];
  plantings: Planting[];
  friends: number;
  /** Friends cheered today, by id. */
  cheered: number[];
  cheers: Cheer[];
  /** Every kind of tree side by side, all the size of yours. */
  lineup: boolean;
  /** What you share in the family forest. With "none" you aren't in it. */
  sharing: Sharing;
  /** Forests started here, with the made-up friends who joined, by id. */
  groups: { id: number; name: string; sharing: Sharing; friends: number[] }[];
  family: string;
  name: string;
}
const FAMILY = 1;

const DAY_MS = 86_400_000;
const KINDS = ["Run", "Yoga", "Lift", "Walk", "Ride"];
const ok = <T>(data: T): Promise<Result<T>> => Promise.resolve({ kind: "ok", data });
const failed = (message: string): Promise<Result<never>> => Promise.resolve({ kind: "failed", message });
/** Later entries replace earlier ones for the same day, like the server does. */
const put = <T extends { date: string }>(list: T[], item: T, same = (a: T) => a.date === item.date) => [...list.filter((a) => !same(a)), item];

/**
 * A whole pretend account in memory for admin mode. It answers like the server and scores with the
 * real engine, so every screen behaves as it would. It never sends anything, and is gone on leaving.
 */
export function createSandbox() {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  let world: World = { versions: [], workouts: [], weights: [], calories: [], dailies: [], plantings: [], friends: 0, cheered: [], cheers: [], lineup: false, sharing: "none", groups: [], family: "Family forest", name: "You" };
  let ids = 0;
  let version = 0;
  let away = false;
  let surprise: Surprise | null | undefined;
  const listeners = new Set<() => void>();

  const settings = (): Settings => {
    const latest = world.versions.at(-1);
    if (!latest) return { ...DEFAULT_SETTINGS, timezone };
    const { effectiveFrom: _, ...rest } = latest;
    return rest;
  };
  const today = () => dateIn(settings().timezone, Date.now());
  const tree = () => computeTree(world.versions, world, Date.now());
  const change = (next: Partial<World>, wasAway = false) => {
    away = wasAway;
    world = { ...world, ...next };
    version += 1;
    for (const listener of listeners) listener();
  };
  const workout = (start: number): Workout => ({ id: ++ids, start, minutes: 30, type: KINDS[ids % KINDS.length]! });
  /** Moving the past back is the same as time passing, without a pretend clock. */
  const shifted = (days: number) => {
    const back = (date: string) => addDays(date, -days);
    return {
      versions: world.versions.map((v) => ({ ...v, effectiveFrom: back(v.effectiveFrom) })),
      workouts: world.workouts.map((w) => ({ ...w, start: w.start - days * DAY_MS })),
      weights: world.weights.map((w) => ({ ...w, date: back(w.date) })),
      calories: world.calories.map((c) => ({ ...c, date: back(c.date) })),
      dailies: world.dailies.map((d) => ({ ...d, date: back(d.date) })),
      plantings: world.plantings.map((p) => ({ ...p, through: back(p.through) })),
      cheered: [],
      cheers: world.cheers.map((c) => ({ ...c, date: back(c.date) })).filter((c) => daysBetween(c.date, today()) < CONFIG.cheers.shownDays),
    };
  };
  /** The other kinds have ids of their own, so a cheer never lands on a friend instead. */
  const others = (you: ForestTree): ForestTree[] => (world.lineup
    ? TREE_KINDS.filter((kind) => kind !== you.tree).map((kind) => ({ ...you, id: 100 + TREE_KINDS.indexOf(kind), name: TREES[kind].name, you: false, tree: kind, planted: [] }))
    : FRIENDS.slice(0, world.friends));
  const pass = (days: number) => change(shifted(days));
  const save = (next: Settings): SettingsVersion => {
    const saved = { ...next, effectiveFrom: dateIn(next.timezone, Date.now()) };
    change({ versions: put(world.versions.map((v) => ({ ...v, date: v.effectiveFrom })), { ...saved, date: saved.effectiveFrom }).map(({ date: _, ...v }) => v) });
    return saved;
  };

  const api: Client = {
    tree: () => ok(tree()),
    me: () => ok({ name: world.name, owner: false, apple: false }),
    linkApple: () => failed("There is no account in admin mode"),
    disconnect: () => failed("There is no account in admin mode"),
    settings: () => ok({ settings: world.versions.at(-1) ?? null }),
    progress: () => ok({ progress: computeProgress(world.versions, world, Date.now()) }),
    saveSettings: (next) => ok({ settings: save(next) }),
    history: (from, to) => {
      const inRange = (day: { date: string }) => day.date >= from && day.date <= to;
      return ok({
        days: replay(world.versions, world, Date.now()).filter(inRange),
        workouts: world.workouts.map(({ start, ...w }) => ({ ...w, date: dateIn(settings().timezone, start) })).filter(inRange),
        weights: world.weights.filter(inRange).sort((a, b) => (a.date < b.date ? -1 : 1)),
      });
    },
    addWorkout: ({ start, minutes, type }) => {
      const added = { ...workout(Date.parse(start)), minutes, type };
      change({ workouts: [...world.workouts, added] });
      return ok({ id: added.id });
    },
    deleteWorkout: (id) => ok(change({ workouts: world.workouts.filter((w) => w.id !== id) })),
    setCalories: (date, kcal) => {
      const others = world.calories.filter((c) => c.date !== date);
      return ok(change({ calories: kcal > 0 ? [...others, { date, kcal }] : others }));
    },
    setWeight: (date, kg) => ok(change({ weights: put(world.weights, { date, kg }) })),
    setDaily: (kind, date, amount) => {
      const others = world.dailies.filter((d) => d.kind !== kind || d.date !== date);
      return ok(change({ dailies: amount > 0 ? [...others, { kind, date, amount }] : others }));
    },
    forest: (id) => {
      const inFamily = world.sharing !== "none";
      const inThem = (ids: number[]) => ids.map((id) => ({ id, invited: false }));
      const forests = [
        ...(inFamily ? [{ id: FAMILY, name: world.family, mine: true, people: inThem(FRIENDS.slice(0, world.friends).map((f) => f.id)) }] : []),
        ...world.groups.map(({ id, name, friends }) => ({ id, name, mine: true, people: inThem(friends) })),
      ];
      const here = forests.find((one) => one.id === id) ?? forests[0];
      const group = world.groups.find((one) => one.id === here?.id);
      const { growth, stage, season, tree: kind, health } = tree();
      const planted = world.plantings.map((p) => p.tree);
      const you: ForestTree = { id: 1, name: world.name, you: true, tree: kind, season, stage, growth, health, planted, cheered: false };
      const everyone = inFamily ? others(you) : [];
      const present = group ? FRIENDS.filter((f) => group.friends.includes(f.id)) : everyone;
      const reply: Forest = {
        id: here?.id ?? null, title: here?.name ?? null, mine: here !== undefined, forests, invitations: [],
        known: group ? everyone.filter((f) => !group.friends.includes(f.id)).map(({ id, name }) => ({ id, name, invited: false })) : [],
        name: world.name, sharing: group?.sharing ?? world.sharing, planted, cheers: here ? world.cheers : [],
        trees: here ? [you, ...present.map((f) => ({ ...f, cheered: world.cheered.includes(f.id) }))] : [],
      };
      return ok(reply);
    },
    saveForest: (id, name, sharing) => ok(change(id === FAMILY ? { name, sharing } : { name, groups: world.groups.map((g) => (g.id === id ? { ...g, sharing } : g)) })),
    startForest: (name) => {
      if (world.groups.length + Number(world.sharing !== "none") >= MAX_STARTED) return failed(`You can start ${MAX_STARTED} forests. Delete one to start another`);
      const id = Math.max(FAMILY, ...world.groups.map((g) => g.id)) + 1;
      change({ groups: [...world.groups, { id, name, sharing: "growth", friends: [] }] });
      return ok({ id });
    },
    renameForest: (id, name) => ok(change(id === FAMILY ? { family: name } : { groups: world.groups.map((g) => (g.id === id ? { ...g, name } : g)) })),
    leaveForest: (id) => ok(change(id === FAMILY ? { sharing: "none", friends: 0, lineup: false } : { groups: world.groups.filter((g) => g.id !== id) })),
    deleteForest: (id) => ok(change(id === FAMILY ? { sharing: "none", friends: 0, lineup: false } : { groups: world.groups.filter((g) => g.id !== id) })),
    // Made-up friends accept at once.
    inviteMember: (id, personId) => ok(change({ groups: world.groups.map((g) => (g.id === id ? { ...g, friends: [...g.friends, personId] } : g)) })),
    removeMember: (id, person) => (id === FAMILY ? failed("Choose the number of friends below instead")
      : ok(change({ groups: world.groups.map((g) => (g.id === id ? { ...g, friends: g.friends.filter((f) => f !== person.id) } : g)) }))),
    useCode: () => failed("Invitations don't work in admin mode"),
    cheer: (id) => ok(change({ cheered: [...world.cheered, id] })),
    plant: (next) => {
      const days = replay(world.versions, world, Date.now());
      const last = days.findLast((day) => day.workoutScored);
      if (!last || !canPlant(days.at(-1)!.growth)) return failed("Only a fully grown tree can be planted");
      change({ plantings: [...world.plantings, { tree: settings().tree, through: last.date }] });
      save({ ...settings(), tree: next });
      return ok(undefined);
    },
    people: () => ok({ people: [] }),
    removePerson: () => failed("There is nobody to remove in admin mode"),
    // Its screen is hidden too, so nobody can think they are deleting pretend data.
    deleteMe: () => failed("Nothing can be deleted in admin mode"),
    invite: () => failed("There is nobody to invite in admin mode"),
  };

  const sandbox = {
    api,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    version: () => version,
    growth: () => tree().growth,
    /** The most workouts worth trying. A banyan keeps changing after the last stage. */
    most: () => (settings().tree === ENDLESS_TREE ? 240 : CONFIG.stages.at(-1)!),
    health: () => tree().health,
    friends: () => world.friends,
    /** Undefined follows the calendar. */
    surprise: () => surprise,
    setSurprise: (next: Surprise | null | undefined) => {
      surprise = next;
      change({});
    },
    /** A tree with exactly this many workouts, about three a week. The last was yesterday, so today's still counts. */
    grow: (count: number) => {
      const at = Date.now();
      const workouts = Array.from({ length: count }, (_, i) => workout(at - (1 + Math.floor((i * 7) / 3)) * DAY_MS)).reverse();
      const start = workouts[0]?.start ?? at;
      change({ workouts, plantings: world.plantings.map((p, i) => ({ ...p, through: addDays("2000-01-01", i) })), versions: [{ ...settings(), effectiveFrom: dateIn(settings().timezone, start) }] });
    },
    /** Lets just enough time pass for one more workout to count. */
    addOne: () => {
      const last = world.workouts.reduce((latest, w) => Math.max(latest, w.start), 0);
      const since = last ? daysBetween(dateIn(settings().timezone, last), today()) : 2;
      if (since < 2) pass(2 - since);
      change({ workouts: [...world.workouts, workout(Date.now())] });
    },
    pass,
    /** Whether the last change was `comeBack`, so the app replays it. Other controls jump straight there. */
    away: () => away,
    /** Opening the app after a week in which Apple Health brought in four workouts. */
    comeBack: () => {
      const at = Date.now();
      const before = shifted(8);
      change({ ...before, workouts: [...before.workouts, ...[6, 5, 3, 1].map((days) => workout(at - days * DAY_MS))] }, true);
    },
    /** A full day of water, which also brings a small guest. */
    drink: () => void api.setDaily("water", today(), settings().waterTargetMl),
    leaves: (how: "full" | "starting" | "thin") => {
      const day = today();
      change({
        dailies: [],
        weights: how === "thin" ? [{ date: addDays(day, -8), kg: 90 }, { date: day, kg: 96 }] : [],
        versions: world.versions.map((v) => ({ ...v, leafGoals: how === "full" ? [] : how === "thin" ? ["weight"] : ["water"], goalWeightKg: how === "thin" ? 80 : null })),
      });
    },
    setFriends: (friends: number) => change({ friends, lineup: false, sharing: friends > 0 ? "growth" : "none" }),
    look: (): { tree: TreeKind; season: Season } => settings(),
    /** Changes your tree as if it had always been this kind, so nothing is replayed. */
    setLook: (look: { tree?: TreeKind; season?: Season }) => change({ versions: world.versions.map((v) => ({ ...v, ...look })) }),
    lineup: () => world.lineup,
    setLineup: (lineup: boolean) => change({ lineup, friends: 0, sharing: lineup ? "growth" : "none" }),
    /** The next friend who hasn't cheered today does. */
    getCheered: () => {
      const friends = Math.max(1, world.friends);
      const next = FRIENDS.slice(0, friends).find((f) => !world.cheers.some((c) => c.name === f.name && c.date === today()));
      change({ friends, lineup: false, sharing: world.sharing === "none" ? "growth" : world.sharing, cheers: next ? [{ name: next.name, date: today() }, ...world.cheers] : world.cheers });
    },
    /** Someone who just joined, before first-run setup. */
    newcomer: () => change({ versions: [], workouts: [], weights: [], calories: [], dailies: [], plantings: [], friends: 0, cheered: [], cheers: [], lineup: false, sharing: "none", groups: [], family: "Family forest" }),
  };
  sandbox.grow(0);
  return sandbox;
}
export type Sandbox = ReturnType<typeof createSandbox>;
