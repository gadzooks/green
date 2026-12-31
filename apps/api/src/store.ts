import { type DailyTotal, type Logs, localDate, type Planting, type Settings, type SettingsVersion, type Sharing, type WeighIn } from "@grow/engine";
import { settings } from "./validate.ts";

export interface Workout {
  id: number;
  source: string;
  start: number;
  minutes: number;
  type: string;
}

export interface PersonData {
  versions: SettingsVersion[];
  logs: Logs & { workouts: Workout[]; plantings: Planting[] };
}

/**
 * Settings are the only data stored as JSON, which the database can't check. So they pass the same
 * checks on the way out as on the way in. Those also fill in settings that didn't exist yet.
 */
function parseVersion(row: { effective_from: string; data: string }): SettingsVersion {
  try {
    return { ...settings(JSON.parse(row.data)), effectiveFrom: row.effective_from };
  } catch (cause) {
    throw new Error(`Stored settings from ${row.effective_from} are not valid`, { cause });
  }
}

/** Manual rows come last, so they win when both exist for a date. */
function latestTotals(rows: DailyTotal[]): DailyTotal[] {
  return [...new Map(rows.map(({ kind, date, amount }) => [`${kind} ${date}`, { kind, date, amount }])).values()];
}

const versionsQuery = (db: D1Database, personId: number) =>
  db.prepare("SELECT effective_from, data FROM settings WHERE person_id = ? ORDER BY effective_from").bind(personId);

export async function loadVersions(db: D1Database, personId: number): Promise<SettingsVersion[]> {
  const { results } = await versionsQuery(db, personId).all<{ effective_from: string; data: string }>();
  return results.map(parseVersion);
}

/**
 * Settings that start today, so past days keep the ones they were scored with. After moving west,
 * today can be earlier than the latest version, which is then replaced.
 */
export function newVersion(db: D1Database, personId: number, next: Settings, latest: SettingsVersion | undefined) {
  const today = localDate([{ ...next, effectiveFrom: "" }], Date.now());
  const effectiveFrom = latest && latest.effectiveFrom > today ? latest.effectiveFrom : today;
  const saved: SettingsVersion = { ...next, effectiveFrom };
  const save = db.prepare(`INSERT INTO settings (person_id, effective_from, data) VALUES (?, ?, ?)
    ON CONFLICT DO UPDATE SET data = excluded.data`).bind(personId, effectiveFrom, JSON.stringify(next));
  return { saved, save };
}

/** Everything the engine needs for one person, in one round trip. */
export async function loadPerson(db: D1Database, personId: number): Promise<PersonData> {
  const [versions, workouts, calories, weights, plantings, dailies] = await db.batch([
    versionsQuery(db, personId),
    db.prepare("SELECT id, source, start, minutes, type FROM workouts WHERE person_id = ? ORDER BY start").bind(personId),
    // Manual rows come last, so they win when both exist for a date.
    db.prepare("SELECT date, kcal FROM calories WHERE person_id = ? ORDER BY source = 'manual'").bind(personId),
    db.prepare("SELECT date, kg FROM weights WHERE person_id = ? ORDER BY date").bind(personId),
    db.prepare("SELECT tree, through FROM plantings WHERE person_id = ? ORDER BY through").bind(personId),
    db.prepare("SELECT kind, date, amount FROM dailies WHERE person_id = ? ORDER BY source = 'manual'").bind(personId),
  ]);
  const totals = new Map((calories!.results as { date: string; kcal: number }[]).map((c) => [c.date, c.kcal]));
  return {
    versions: (versions!.results as { effective_from: string; data: string }[]).map(parseVersion),
    logs: {
      workouts: workouts!.results as Workout[],
      calories: Array.from(totals, ([date, kcal]) => ({ date, kcal })),
      weights: weights!.results as unknown as WeighIn[],
      plantings: plantings!.results as unknown as Planting[],
      dailies: latestTotals(dailies!.results as unknown as DailyTotal[]),
    },
  };
}

export interface Member extends PersonData {
  id: number;
  name: string;
  sharing: Sharing;
}

/** Everyone who shares in one forest, in one round trip. Weigh-ins, water and steps are read only for those who share leaves. */
export async function loadMembers(db: D1Database, forestId: number): Promise<Member[]> {
  const members = "(SELECT person_id FROM members WHERE forest_id = ?1 AND sharing != 'none')";
  const leafSharers = "(SELECT person_id FROM members WHERE forest_id = ?1 AND sharing = 'leaves')";
  const [people, versions, workouts, weights, plantings, dailies] = await db.batch([
    db.prepare("SELECT id, name, members.sharing FROM members JOIN people ON id = person_id WHERE members.forest_id = ?1 AND members.sharing != 'none' ORDER BY id"),
    db.prepare(`SELECT person_id, effective_from, data FROM settings WHERE person_id IN ${members} ORDER BY effective_from`),
    db.prepare(`SELECT person_id, id, source, start, minutes, type FROM workouts WHERE person_id IN ${members} ORDER BY start`),
    db.prepare(`SELECT person_id, date, kg FROM weights WHERE person_id IN ${leafSharers} ORDER BY date`),
    db.prepare(`SELECT person_id, tree, through FROM plantings WHERE person_id IN ${members} ORDER BY through`),
    db.prepare(`SELECT person_id, kind, date, amount FROM dailies WHERE person_id IN ${leafSharers} ORDER BY source = 'manual'`),
  ].map((query) => query.bind(forestId)));
  type Row<T> = T & { person_id: number };
  const of = <T>(result: D1Result | undefined, id: number) => (result!.results as Row<T>[]).filter((row) => row.person_id === id);
  return (people!.results as Pick<Member, "id" | "name" | "sharing">[]).map((person) => ({
    ...person,
    versions: of<{ effective_from: string; data: string }>(versions, person.id).map(parseVersion),
    // Calories never change a tree.
    logs: {
      workouts: of<Workout>(workouts, person.id),
      calories: [],
      weights: of<WeighIn>(weights, person.id),
      plantings: of<Planting>(plantings, person.id).map(({ tree, through }) => ({ tree, through })),
      dailies: latestTotals(of<DailyTotal>(dailies, person.id)),
    },
  }));
}
