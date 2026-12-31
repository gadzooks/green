import { dateIn, type Progress, type Settings } from "@grow/engine";
import { type FormEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import type { Client, Result } from "./api.ts";
import { calm } from "./Living.tsx";
import { loadLastWorkout, saveLastWorkout } from "./storage.ts";
import { fromKg, fromMl, GLASS_ML, toKg, waterUnit } from "./units.ts";

type Sheet = "workout" | "weight" | "steps";
export type Logged = Sheet | "water" | "calories";

interface Props {
  api: Client;
  settings: Settings;
  daily: Progress["daily"];
  onSaved: (what: Logged) => void;
}

export function LogButtons({ api, settings, daily, onSaved }: Props) {
  const [open, setOpen] = useState<Sheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const Dialog = open && { workout: WorkoutSheet, weight: WeighSheet, steps: StepsSheet }[open];
  const start = (what: Sheet) => {
    // The sheet covers the lower half, so the tree above it stays in view.
    scrollTo(0, 0);
    setOpen(what);
  };
  // Counts every tap, even before the server has answered the last one.
  const poured = useRef({ date: "", ml: 0 });
  const drink = async () => {
    const date = dateIn(settings.timezone, Date.now());
    const before = Math.max(daily.find((d) => d.kind === "water")?.today ?? 0, poured.current.date === date ? poured.current.ml : 0);
    poured.current = { date, ml: before + GLASS_ML };
    scrollTo(0, 0);
    const result = await api.setDaily("water", date, before + GLASS_ML);
    setError(result.kind === "ok" ? null : failure(result));
    if (result.kind === "ok") onSaved("water");
    else poured.current = { date: "", ml: 0 };
  };
  const { leafGoals, units } = settings;
  return (
    <>
      <div className="actions">
        <button className={leafGoals.length % 2 === 0 ? "wide" : undefined} onClick={() => start("workout")}>Log a workout<small>Grows your tree</small></button>
        {leafGoals.includes("weight") && <button className="leafy" onClick={() => start("weight")}>Weigh in<small>Waters its leaves</small></button>}
        {leafGoals.includes("steps") && <button className="leafy" onClick={() => start("steps")}>Log steps<small>Fills out its leaves</small></button>}
        {/* One tap, no form: the easiest habit gets the easiest button. */}
        {leafGoals.includes("water") && <button className="water" onClick={drink}>Drink a glass<small>{fromMl(GLASS_ML, units)} {waterUnit(units)}, waters its leaves</small></button>}
      </div>
      <p role="alert">{error}</p>
      {Dialog && (
        <Dialog api={api} settings={settings} onClose={(saved) => {
          setOpen(null);
          if (saved) onSaved(open);
        }} />
      )}
    </>
  );
}

/** Kept apart from the other habits, because calories never change the tree. */
export function CaloriesButton({ api, settings, onSaved }: Pick<Props, "api" | "settings" | "onSaved">) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="secondary" onClick={() => setOpen(true)}>Log calories</button>
      {open && (
        <CaloriesDialog api={api} settings={settings} onClose={(saved) => {
          setOpen(false);
          if (saved) onSaved("calories");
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

interface DialogProps {
  api: Client;
  settings: Settings;
  onClose: (saved: boolean) => void;
}

const failure = (result: Result<unknown>) => `Not saved. ${result.kind === "failed" ? result.message : "Your token no longer works"}.`;

/** Opens itself, saves once at a time, and explains a failure. */
function useLogDialog(onClose: (saved: boolean) => void) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => dialog.current?.showModal(), []);

  const save = async (request: Promise<Result<unknown>>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    const result = await request;
    setBusy(false);
    if (result.kind === "ok") onClose(true);
    else setError(failure(result));
    return result.kind === "ok";
  };
  return { dialog, error, busy, save };
}

const KINDS: [name: string, path: string][] = [
  ["Run", "M15 4.5a1.8 1.8 0 1 0 .1 0M7 9l4.500-2 3 1.800-2.500 5 3.500 2.500-1 5M12 13.800l-2 3.700-5 .500M14.500 9l2 2.500 3-.500"],
  ["Walk", "M12.500 3.500a1.800 1.800 0 1 0 .1 0M12.500 8.500l-1 6-3 6M11.500 14.500l3 2.500 1 4M12.500 8.500l-3.500 2-.500 3M12.500 8.500l2 3 2.500 1"],
  ["Ride", "M5.500 13a3.700 3.700 0 1 0 .1 0M18.500 13a3.700 3.700 0 1 0 .1 0M5.500 16.700l4-7.200h6l3 7.200M9.500 9.500l3 7.200 3-7.200M8 9.500h3M15.500 9.500l-.800-2.500h2.300"],
  ["Lift", "M3 9.500v5M6 7v10M6 12h12M18 7v10M21 9.500v5"],
  ["Yoga", "M12 3.500a1.900 1.900 0 1 0 .1 0M12 9v5.500M12 10l-5.500 4.500M12 10l5.500 4.500M12 14.500c-4 0-7.500 2-8 4.500h16c-.500-2.500-4-4.500-8-4.500"],
  ["Swim", "M17.500 6a1.900 1.900 0 1 0 .1 0M4 12.500l5-4.500 6 5M3 16.500c2-1.500 4-1.500 6 0s4 1.500 6 0 4-1.500 6 0M3 20.500c2-1.500 4-1.500 6 0s4 1.500 6 0 4-1.500 6 0"],
];
const OTHER = "Other";
const FLICK_PX = 48;
const FLIGHT_MS = 550;

/** Pick a kind, set the minutes, then flick the ball of sunlight up to your tree. Tapping it works too. */
function WorkoutSheet({ api, settings, onClose }: DialogProps) {
  const { dialog, error, busy, save } = useLogDialog(onClose);
  const [last] = useState(loadLastWorkout);
  const [kind, setKind] = useState(() => (last ? KINDS.find(([name]) => name === last.type)?.[0] ?? OTHER : "Run"));
  const [minutes, setMinutes] = useState(last?.minutes ?? 30);
  const orb = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const today = dateIn(settings.timezone, Date.now());
  const tooShort = minutes < settings.minWorkoutMinutes;

  const move = (event: PointerEvent) => {
    if (!drag.current || busy) return;
    const [dx, dy] = [event.clientX - drag.current.x, event.clientY - drag.current.y];
    if (Math.hypot(dx, dy) > 8) drag.current.moved = true;
    orb.current!.style.translate = `${dx}px ${dy}px`;
  };
  const release = (event: PointerEvent) => {
    if (!drag.current || busy) return;
    // The click that follows sends it. Without a flick, it falls back and that click is ignored.
    if (!drag.current.moved || drag.current.y - event.clientY > FLICK_PX) drag.current = null;
    else orb.current!.style.translate = "";
  };

  const fly = async () => {
    const tree = document.querySelector(".grove .mine") ?? document.querySelector(".stage");
    if (calm() || !tree || !orb.current) return;
    const [from, to] = [orb.current.getBoundingClientRect(), tree.getBoundingClientRect()];
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height * 0.72 - (from.top + from.height / 2);
    await orb.current.animate(
      [{ transform: "none" }, { transform: `translate(${dx * 0.6}px, ${dy * 1.15}px) scale(.8)`, offset: 0.65 }, { transform: `translate(${dx}px, ${dy}px) scale(.2)`, opacity: 0.3 }],
      { duration: FLIGHT_MS, easing: "cubic-bezier(.3,.6,.4,1)", fill: "forwards" },
    ).finished;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const date = String(form.get("date") || today);
    const type = kind === OTHER ? String(form.get("other") ?? "").trim() || "Workout" : kind;
    const flight = fly();
    const saved = await save(api.addWorkout({ start: workoutStart(date, today, new Date()), minutes, type }).then(async (result) => {
      await flight;
      return result;
    }));
    if (saved) return saveLastWorkout({ type, minutes });
    orb.current?.getAnimations().forEach((animation) => animation.cancel());
    orb.current?.style.setProperty("translate", "");
  };

  return (
    <dialog ref={dialog} className="sheet" onClose={() => onClose(false)} aria-labelledby="log-title">
      <form onSubmit={submit}>
        <button
          ref={orb}
          className="orb"
          style={{ scale: String(0.8 + Math.min(minutes, 90) / 200) }}
          aria-label={`Send ${minutes} minutes to your tree`}
          aria-disabled={busy}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, y: event.clientY, moved: false };
          }}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={() => {
            drag.current = null;
            orb.current!.style.translate = "";
          }}
          onClick={(event) => {
            if (drag.current) event.preventDefault();
            drag.current = null;
          }}
        >{minutes}<small>min</small></button>
        <h2 id="log-title">Flick it to your tree</h2>
        <fieldset className="kinds">
          <legend className="unseen">Kind of workout</legend>
          {KINDS.map(([name, path]) => (
            <label key={name}>
              <input className="unseen" type="radio" name="kind" checked={kind === name} onChange={() => setKind(name)} />
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>{name}
            </label>
          ))}
        </fieldset>
        <label>Minutes<input type="range" min="5" max="120" step="5" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} /></label>
        {tooShort && <p className="note">Counts from {settings.minWorkoutMinutes} minutes. Shorter ones are still saved.</p>}
        <p role="alert">{error}</p>
        <details>
          <summary>Another day or kind</summary>
          <label>Date<input name="date" type="date" defaultValue={today} max={today} required /></label>
          <label>Other kind<input name="other" maxLength={40} placeholder="Tennis" defaultValue={kind === OTHER ? last?.type : ""} onChange={(event) => setKind(event.target.value.trim() ? OTHER : "Run")} /></label>
        </details>
        <button type="button" className="quiet" onClick={() => onClose(false)}>Cancel</button>
      </form>
    </dialog>
  );
}

const LOOK_BACK_DAYS = 90;

/** Starts at your last weight, so most days take a tap or two. */
function WeighSheet({ api, settings, onClose }: DialogProps) {
  const { dialog, error, busy, save } = useLogDialog(onClose);
  const { units } = settings;
  const [weight, setWeight] = useState("");
  const today = dateIn(settings.timezone, Date.now());
  const [min, max] = units === "lb" ? [45, 1100] : [20, 500];

  useEffect(() => {
    const from = new Date(Date.parse(today) - LOOK_BACK_DAYS * 86_400_000).toISOString().slice(0, 10);
    api.history(from, today).then((result) => {
      const latest = result.kind === "ok" ? result.data.weights.at(-1) : undefined;
      // Never replaces something already typed.
      if (latest) setWeight((typed) => typed || String(fromKg(latest.kg, units)));
    });
  }, [api, today, units]);

  const step = (by: number) => setWeight((value) => (value ? (Number(value) + by).toFixed(1) : value));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    save(api.setWeight(String(new FormData(event.currentTarget).get("date")), toKg(Number(weight), units)));
  };

  return (
    <dialog ref={dialog} className="sheet" onClose={() => onClose(false)} aria-labelledby="log-title">
      <form onSubmit={submit}>
        <h2 id="log-title">Weigh in</h2>
        <div className="scale">
          <button type="button" className="secondary" aria-label={`Less, by 0.2 ${units}`} onClick={() => step(-0.2)}>−</button>
          <label><span className="unseen">Weight in {units}</span><input type="number" inputMode="decimal" step="0.1" min={min} max={max} required value={weight} onChange={(event) => setWeight(event.target.value)} /></label>
          <button type="button" className="secondary" aria-label={`More, by 0.2 ${units}`} onClick={() => step(0.2)}>+</button>
        </div>
        <p className="note">In {units}. Your tree follows your 7-day average, so one high day won't hurt it. The family forest never shows this number.</p>
        <p role="alert">{error}</p>
        <button className="water" disabled={busy}>Water your tree</button>
        <details>
          <summary>Another day</summary>
          <label>Date<input name="date" type="date" defaultValue={today} max={today} required /></label>
        </details>
        <button type="button" className="quiet" onClick={() => onClose(false)}>Cancel</button>
      </form>
    </dialog>
  );
}

function CaloriesDialog({ api, settings, onClose }: DialogProps) {
  const { dialog, error, busy, save } = useLogDialog(onClose);
  const today = dateIn(settings.timezone, Date.now());
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(api.setCalories(String(form.get("date")), Number(form.get("amount"))));
  };
  return (
    <dialog ref={dialog} onClose={() => onClose(false)} aria-labelledby="log-title">
      <form onSubmit={submit}>
        <h2 id="log-title">Log calories</h2>
        <label>Total for the day<input name="amount" type="number" inputMode="numeric" min="0" max="20000" required autoFocus /></label>
        <p className="note">Replaces any total already logged. Enter 0 to clear it. Calories are for your records and don't change the tree.</p>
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

function StepsSheet({ api, settings, onClose }: DialogProps) {
  const { dialog, error, busy, save } = useLogDialog(onClose);
  const today = dateIn(settings.timezone, Date.now());
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(api.setDaily("steps", String(form.get("date")), Number(form.get("amount"))));
  };
  return (
    <dialog ref={dialog} className="sheet" onClose={() => onClose(false)} aria-labelledby="log-title">
      <form onSubmit={submit}>
        <h2 id="log-title">Steps so far</h2>
        <div className="scale only"><label><span className="unseen">Total steps for the day</span><input name="amount" type="number" inputMode="numeric" min="0" max="200000" placeholder={String(settings.stepTarget)} required autoFocus /></label></div>
        <p className="note">The day's total, not just the newest ones. It replaces any total already logged.</p>
        <p role="alert">{error}</p>
        <button className="leafy" disabled={busy}>Save steps</button>
        <details>
          <summary>Another day</summary>
          <label>Date<input name="date" type="date" defaultValue={today} max={today} required /></label>
        </details>
        <button type="button" className="quiet" onClick={() => onClose(false)}>Cancel</button>
      </form>
    </dialog>
  );
}
