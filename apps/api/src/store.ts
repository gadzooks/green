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
