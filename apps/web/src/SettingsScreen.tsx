import { DEFAULT_SETTINGS, LEAF_GOALS, LOW_CALORIE_WARNING, type LeafGoal, type Season, type Settings, type TreeKind } from "@grow/engine";
import { useState, type FormEvent } from "react";
import type { Client } from "./api.ts";
import { saveNotices, useNotices } from "./native.ts";
import { NO_NOTICES, NoticeChoices } from "./Reminders.tsx";
import { TreePicker } from "./TreePicker.tsx";
import { fromKg, fromMl, toKg, toMl, waterUnit } from "./units.ts";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LEAF_CHOICES: [LeafGoal, string][] = [["water", "Drinking water"], ["steps", "Daily steps"], ["weight", "Weight loss"]];
const browserTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

interface Props {
  api: Client;
  /** Null on first run. */
  settings: Settings | null;
  onSaved: () => void;
  onBack: () => void;
}

export function SettingsScreen({ api, settings, onSaved, onBack }: Props) {
  return (
    <main className="page">
      {settings && <button className="quiet" onClick={onBack}>Back</button>}
      <h1>{settings ? "Goals" : "Choose your tree"}</h1>
      {!settings && <p className="note">If you were invited, your tree joins the forest you were invited to. The people in it see your name, tree and number of workouts, never your weight or other goals. They can cheer for you, and you for them. You can leave at any time. <a href="/privacy">Privacy policy</a></p>}
      <SettingsForm api={api} settings={settings} onSaved={onSaved} />
    </main>
  );
}

function SettingsForm({ api, settings, onSaved }: Pick<Props, "api" | "settings" | "onSaved">) {
  const [form, setForm] = useState(() => {
    const s = settings ?? { ...DEFAULT_SETTINGS, timezone: browserTimezone() };
    return {
      calorieTarget: s.calorieTarget === null ? "" : String(s.calorieTarget),
      calorieTolerancePct: String(s.calorieTolerancePct),
      weeklyWorkoutTarget: String(s.weeklyWorkoutTarget),
      minWorkoutMinutes: String(s.minWorkoutMinutes),
      goalWeight: s.goalWeightKg === null ? "" : String(fromKg(s.goalWeightKg, s.units)),
      water: String(fromMl(s.waterTargetMl, s.units)),
      steps: String(s.stepTarget),
      units: s.units as Settings["units"],
      weekStartsOn: String(s.weekStartsOn),
      timezone: s.timezone,
    };
  });
  const [goals, setGoals] = useState<readonly LeafGoal[]>(settings?.leafGoals ?? []);
  const [look, setLook] = useState<{ tree: TreeKind; season: Season }>(settings ?? DEFAULT_SETTINGS);
  /** Only the phone app can do these. Later they have a page of their own. */
  const canNotify = useNotices() !== null && !settings;
  const [notices, setNotices] = useState(NO_NOTICES);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (event: { target: { value: string } }) => setForm({ ...form, [name]: event.target.value }),
  });
  const number = (name: keyof typeof form, min: number, max: number) =>
    <input type="number" inputMode="numeric" min={min} max={max} required {...field(name)} />;

  const changeUnits = (units: Settings["units"]) => {
    const goalWeight = form.goalWeight && String(fromKg(toKg(Number(form.goalWeight), form.units), units));
    const water = String(fromMl(toMl(Number(form.water), form.units), units));
    setForm({ ...form, units, goalWeight, water });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = await api.saveSettings({
      tree: look.tree,
      season: look.season,
      calorieTarget: form.calorieTarget === "" ? null : Number(form.calorieTarget),
      calorieTolerancePct: Number(form.calorieTolerancePct),
      weeklyWorkoutTarget: Number(form.weeklyWorkoutTarget),
      minWorkoutMinutes: Number(form.minWorkoutMinutes),
      leafGoals: LEAF_GOALS.filter((goal) => goals.includes(goal)),
      waterTargetMl: Math.round(toMl(Number(form.water), form.units)),
      stepTarget: Number(form.steps),
      goalWeightKg: form.goalWeight === "" ? null : toKg(Number(form.goalWeight), form.units),
      units: form.units,
      weekStartsOn: Number(form.weekStartsOn),
      timezone: form.timezone,
    });
    setBusy(false);
    if (result.kind === "ok") {
      // First, so the phone asks about these before it asks about Health.
      if (canNotify && (notices.grew || notices.days.length > 0)) saveNotices(notices);
      onSaved();
    } else setError(`Not saved. ${result.kind === "failed" ? result.message : "Your token no longer works"}.`);
  };

  const zones = Intl.supportedValuesOf("timeZone");
  const low = form.calorieTarget !== "" && Number(form.calorieTarget) < LOW_CALORIE_WARNING;

  return (
    <form onSubmit={submit}>
      {!settings && (
        <TreePicker {...look} growth={1} health={1} onPick={(choice) => setLook({ ...look, ...choice })} />
      )}
      <label>Workouts a week{number("weeklyWorkoutTarget", 0, 7)}</label>
      <fieldset className="choices">
        <legend>What fills out your leaves?</legend>
        {LEAF_CHOICES.map(([goal, name]) => (
          <label className="check" key={goal}>
            <input type="checkbox" checked={goals.includes(goal)} onChange={() => setGoals(goals.includes(goal) ? goals.filter((g) => g !== goal) : [...goals, goal])} />{name}
          </label>
        ))}
        <p className="note">{goals.length === 0 ? "Choose any, or none to keep your tree always in full leaf. Workouts grow it either way."
          : goals.length > 1 ? "Each one adds its own leaves, so following more never costs you any." : "You can follow more than one."}</p>
      </fieldset>
      {goals.includes("water") && <label>Water a day ({waterUnit(form.units)}){form.units === "lb" ? number("water", 7, 338) : number("water", 200, 10000)}</label>}
      {goals.includes("steps") && <label>Steps a day{number("steps", 500, 100000)}</label>}
      {goals.includes("weight") && (
        <label>Goal weight in {form.units}
          <input type="number" inputMode="decimal" step="0.1" min={form.units === "lb" ? 45 : 20} max={form.units === "lb" ? 1100 : 500} required {...field("goalWeight")} />
        </label>
      )}
      {(goals.includes("water") || goals.includes("steps")) && <p className="note">Five good days in a week bring out every leaf and flower. Missed days take nothing away.</p>}
      {goals.includes("weight") && <p className="note">Leaves fill out as your 7-day average moves toward your goal weight. Losing more than about 1% a week earns nothing extra.</p>}
      {canNotify && <NoticeChoices value={notices} onChange={setNotices} />}
      <label>Units
        <select value={form.units} onChange={(e) => changeUnits(e.target.value as Settings["units"])}>
          <option value="lb">Pounds and ounces</option>
          <option value="kg">Kilograms and milliliters</option>
        </select>
      </label>
      <label>Timezone
        <select {...field("timezone")}>
          {!zones.includes(form.timezone) && <option>{form.timezone}</option>}
          {zones.map((zone) => <option key={zone}>{zone}</option>)}
        </select>
      </label>
      <details>
        <summary>More settings</summary>
        <label>Shortest workout that counts (minutes){number("minWorkoutMinutes", 1, 600)}</label>
        <label>Week starts on
          <select {...field("weekStartsOn")}>
            {WEEKDAYS.map((name, day) => <option key={name} value={day}>{name}</option>)}
          </select>
        </label>
        <label>Daily calorie target (optional)
          <input type="number" inputMode="numeric" min={500} max={10000} {...field("calorieTarget")} />
        </label>
        {low && <p role="status">That's a low target. Consider checking it with a clinician. You can still save it.</p>}
        <label>Calories count as on target within (%){number("calorieTolerancePct", 0, 50)}</label>
      </details>
      {settings && <p className="note">Changes apply from today. Past days keep their scores.</p>}
      <p role="alert">{error}</p>
      <button disabled={busy}>{settings ? "Save goals" : "Plant it"}</button>
    </form>
  );
}
