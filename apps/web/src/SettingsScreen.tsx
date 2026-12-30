import { DEFAULT_SETTINGS, LOW_CALORIE_WARNING, type Season, type Settings, type TreeKind } from "@grow/engine";
import { useEffect, useState, type FormEvent } from "react";
import type { Client } from "./api.ts";
import { People } from "./People.tsx";
import { loadReadToken } from "./storage.ts";
import { TreePicker } from "./TreePicker.tsx";
import { fromKg, toKg } from "./units.ts";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const browserTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

interface Props {
  api: Client;
  /** Null on first run. */
  settings: Settings | null;
  onSaved: () => void;
  onBack: () => void;
  onPreview: () => void;
  onLeave: () => void;
}

export function SettingsScreen({ api, settings, onSaved, onBack, onPreview, onLeave }: Props) {
  const [owner, setOwner] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    api.me().then((me) => setOwner(me.kind === "ok" && me.data.owner));
  }, [api]);

  return (
    <main className="page">
      {settings && <button className="quiet" onClick={onBack}>Back to your tree</button>}
      <h1>{settings ? "Settings" : "Choose your tree"}</h1>
      <SettingsForm api={api} settings={settings} onSaved={onSaved} />
      {settings && (
        <section>
          <h2>Try out your tree</h2>
          <p>Use sliders to see how it looks with more workouts and weight loss.</p>
          <button className="secondary" onClick={onPreview}>Preview growth</button>
        </section>
      )}
      {settings && <ReadToken />}
      {settings && owner && <People api={api} />}
      {settings && (
        <section>
          <h2>This device</h2>
          {confirming ? (
            <>
              <p>Your tree stays on the server, but you'll need your token or a new invite code to get back in.</p>
              <div className="row">
                <button className="secondary" onClick={() => setConfirming(false)}>Stay connected</button>
                <button onClick={onLeave}>Disconnect</button>
              </div>
            </>
          ) : (
            <button className="secondary" onClick={() => setConfirming(true)}>Disconnect this device</button>
          )}
        </section>
      )}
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
      units: s.units as Settings["units"],
      weekStartsOn: String(s.weekStartsOn),
      timezone: s.timezone,
    };
  });
  const [look, setLook] = useState<{ tree: TreeKind; season: Season }>(settings ?? DEFAULT_SETTINGS);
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
    setForm({ ...form, units, goalWeight });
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
      goalWeightKg: form.goalWeight === "" ? null : toKg(Number(form.goalWeight), form.units),
      units: form.units,
      weekStartsOn: Number(form.weekStartsOn),
      timezone: form.timezone,
    });
    setBusy(false);
    if (result.kind === "ok") onSaved();
    else setError(`Not saved. ${result.kind === "failed" ? result.message : "Your token no longer works"}.`);
  };

  const zones = Intl.supportedValuesOf("timeZone");
  const low = form.calorieTarget !== "" && Number(form.calorieTarget) < LOW_CALORIE_WARNING;

  return (
    <form onSubmit={submit}>
      {!settings && (
        <TreePicker {...look} onPick={(choice) => setLook({ ...look, ...choice })} />
      )}
      <label>Workouts a week{number("weeklyWorkoutTarget", 0, 7)}</label>
      <div className="row">
        <label>Goal weight (optional)
          <input type="number" inputMode="decimal" step="0.1" min={form.units === "lb" ? 45 : 20} max={form.units === "lb" ? 1100 : 500} {...field("goalWeight")} />
        </label>
        <label>Unit
          <select value={form.units} onChange={(e) => changeUnits(e.target.value as Settings["units"])}>
            <option value="lb">Pounds</option>
            <option value="kg">Kilograms</option>
          </select>
        </label>
      </div>
      <p className="note">Leaves fill out as your 7-day average moves toward your goal. Losing more than about 1% a week earns nothing extra.</p>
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
      <button disabled={busy}>{settings ? "Save settings" : "Plant it"}</button>
    </form>
  );
}

function ReadToken() {
  const [copied, setCopied] = useState(false);
  const token = loadReadToken();
  if (!token) return null;
  return (
    <section>
      <h2>Widget and watch</h2>
      <p>These need your read token, which can show your tree but not change it.</p>
      <button className="secondary" onClick={() => navigator.clipboard.writeText(token).then(() => setCopied(true))}>
        {copied ? "Copied" : "Copy read token"}
      </button>
    </section>
  );
}
