import { dateIn, type Settings } from "@grow/engine";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Client, Result } from "./api.ts";
import { toKg } from "./units.ts";

type Kind = "workout" | "calories" | "weight";
const TITLES: Record<Kind, string> = { workout: "Log a workout", calories: "Log calories", weight: "Weigh in" };

interface Props {
  api: Client;
  settings: Settings;
  onSaved: () => void;
}

export function LogButtons({ api, settings, onSaved }: Props) {
  const [open, setOpen] = useState<Kind | null>(null);
  return (
    <>
      <div className="actions">
        <button onClick={() => setOpen("workout")}>Log a workout<small>Grows your tree</small></button>
        <button onClick={() => setOpen("weight")}>Weigh in<small>Fills out its leaves</small></button>
        <button className="quiet" onClick={() => setOpen("calories")}>Log calories</button>
      </div>
      {open && (
        <LogDialog kind={open} api={api} settings={settings} onClose={(saved) => {
          setOpen(null);
          if (saved) onSaved();
        }} />
      )}
    </>
  );
}

/** Now for today, otherwise noon, so the workout lands on the chosen day. */
export function workoutStart(date: string, today: string, now: Date): string {
  if (date === today) return now.toISOString();
  const start = new Date(`${date}T12:00:00`);
  // Workouts are keyed by start time, so two on the same past day need different ones.
  start.setSeconds(now.getSeconds(), now.getMilliseconds());
  return start.toISOString();
}

function LogDialog({ kind, api, settings, onClose }: {
  kind: Kind;
  api: Client;
  settings: Settings;
  onClose: (saved: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const today = dateIn(settings.timezone, Date.now());

  useEffect(() => dialog.current?.showModal(), []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const date = String(form.get("date"));
    const amount = Number(form.get("amount"));
    const save = (): Promise<Result<unknown>> => {
      if (kind === "calories") return api.setCalories(date, amount);
      if (kind === "weight") return api.setWeight(date, toKg(amount, settings.units));
      return api.addWorkout({ start: workoutStart(date, today, new Date()), minutes: amount, type: String(form.get("type")) || "Workout" });
    };
    setBusy(true);
    const result = await save();
    setBusy(false);
    if (result.kind === "ok") onClose(true);
    else setError(`Not saved. ${result.kind === "failed" ? result.message : "Your token no longer works"}.`);
  };

  return (
    <dialog ref={dialog} onClose={() => onClose(false)} aria-labelledby="log-title">
      <form onSubmit={submit}>
        <h2 id="log-title">{TITLES[kind]}</h2>
        {kind === "workout" && (
          <>
            <label>Minutes<input name="amount" type="number" inputMode="numeric" min="1" max="1440" required autoFocus /></label>
            <label>Type (optional)<input name="type" maxLength={40} placeholder="Run" /></label>
            <p className="note">Counts from {settings.minWorkoutMinutes} minutes.</p>
          </>
        )}
        {kind === "calories" && (
          <>
            <label>Total for the day<input name="amount" type="number" inputMode="numeric" min="0" max="20000" required autoFocus /></label>
            <p className="note">Replaces any total already logged. Enter 0 to clear it. Calories are for your records and don't change the tree.</p>
          </>
        )}
        {kind === "weight" && (
          <>
            <label>Weight in {settings.units}<input name="amount" type="number" inputMode="decimal" step="0.1" min={settings.units === "lb" ? 45 : 20} max={settings.units === "lb" ? 1100 : 500} required autoFocus /></label>
            <p className="note">Your tree follows your 7-day average, so one high day won't hurt it.</p>
          </>
        )}
        <label>Date<input name="date" type="date" defaultValue={today} max={today} required /></label>
        <p role="alert">{error}</p>
        <div className="row">
          <button type="button" className="secondary" onClick={() => onClose(false)}>Cancel</button>
          <button disabled={busy}>Save</button>
        </div>
      </form>
    </dialog>
  );
}
