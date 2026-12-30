import { DEFAULT_SETTINGS, type Logs, type Settings, type SettingsVersion, type WeighIn } from "@grow/engine";

export interface Workout {
  id: number;
  source: string;
  start: number;
  minutes: number;
  type: string;
}

export interface PersonData {
  versions: SettingsVersion[];
  logs: Logs & { workouts: Workout[] };
}

/** Versions saved before a setting existed get its default. */
const parseVersion = (row: { effective_from: string; data: string }): SettingsVersion =>
  ({ ...DEFAULT_SETTINGS, ...(JSON.parse(row.data) as Settings), effectiveFrom: row.effective_from });

const versionsQuery = (db: D1Database, personId: number) =>
  db.prepare("SELECT effective_from, data FROM settings WHERE person_id = ? ORDER BY effective_from").bind(personId);

export async function loadVersions(db: D1Database, personId: number): Promise<SettingsVersion[]> {
  const { results } = await versionsQuery(db, personId).all<{ effective_from: string; data: string }>();
  return results.map(parseVersion);
}

/** Everything the engine needs for one person, in one round trip. */
export async function loadPerson(db: D1Database, personId: number): Promise<PersonData> {
  const [versions, workouts, calories, weights] = await db.batch([
    versionsQuery(db, personId),
    db.prepare("SELECT id, source, start, minutes, type FROM workouts WHERE person_id = ? ORDER BY start").bind(personId),
    // Manual rows come last, so they win when both exist for a date.
    db.prepare("SELECT date, kcal FROM calories WHERE person_id = ? ORDER BY source = 'manual'").bind(personId),
    db.prepare("SELECT date, kg FROM weights WHERE person_id = ? ORDER BY date").bind(personId),
  ]);
  const totals = new Map((calories!.results as { date: string; kcal: number }[]).map((c) => [c.date, c.kcal]));
  return {
    versions: (versions!.results as { effective_from: string; data: string }[]).map(parseVersion),
    logs: {
      workouts: workouts!.results as Workout[],
      calories: Array.from(totals, ([date, kcal]) => ({ date, kcal })),
      weights: weights!.results as unknown as WeighIn[],
    },
  };
}

/** What a person lets the other forest members see. Leaves reveal progress toward a goal weight. */
export const SHARING = ["none", "growth", "leaves"] as const;
export type Sharing = (typeof SHARING)[number];

export interface Member extends PersonData {
  id: number;
  name: string;
  sharing: Sharing;
}

/** Everyone in the forest, in one round trip. Weigh-ins are read only for those who share leaves. */
export async function loadMembers(db: D1Database): Promise<Member[]> {
  const members = "(SELECT id FROM people WHERE sharing != 'none')";
  const [people, versions, workouts, weights] = await db.batch([
    db.prepare("SELECT id, name, sharing FROM people WHERE sharing != 'none' ORDER BY id"),
    db.prepare(`SELECT person_id, effective_from, data FROM settings WHERE person_id IN ${members} ORDER BY effective_from`),
    db.prepare(`SELECT person_id, id, source, start, minutes, type FROM workouts WHERE person_id IN ${members} ORDER BY start`),
    db.prepare("SELECT person_id, date, kg FROM weights WHERE person_id IN (SELECT id FROM people WHERE sharing = 'leaves') ORDER BY date"),
  ]);
  type Row<T> = T & { person_id: number };
  const of = <T>(result: D1Result | undefined, id: number) => (result!.results as Row<T>[]).filter((row) => row.person_id === id);
  return (people!.results as Pick<Member, "id" | "name" | "sharing">[]).map((person) => ({
    ...person,
    versions: of<{ effective_from: string; data: string }>(versions, person.id).map(parseVersion),
    // Calories never change a tree.
    logs: { workouts: of<Workout>(workouts, person.id), calories: [], weights: of<WeighIn>(weights, person.id) },
  }));
}
