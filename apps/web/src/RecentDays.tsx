import { addDays, dateIn, type Day, type Settings } from "@grow/engine";
import { useCallback, useEffect, useState } from "react";
import type { Client, History } from "./api.ts";
import { fromKg } from "./units.ts";

const DAYS_SHOWN = 14;
const dayName = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

function caloriesText({ kcal, calories }: Day): string | null {
  if (kcal === null) return null;
  const outcome = { "in range": "on target", above: "over target", below: "under target", pending: "counts after today", "not logged": "" };
  return `${kcal.toLocaleString()} kcal, ${outcome[calories]}`;
}

interface Props {
  api: Client;
  settings: Settings;
  onChanged: () => void;
  onBack: () => void;
}

export function RecentDays({ api, settings, onChanged, onBack }: Props) {
  const [history, setHistory] = useState<History | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    const today = dateIn(settings.timezone, Date.now());
    const result = await api.history(addDays(today, 1 - DAYS_SHOWN), today);
    if (result.kind === "ok") setHistory(result.data);
    setProblem(result.kind === "failed" ? result.message : null);
  }, [api, settings]);
  useEffect(() => void load(), [load]);

  const remove = async (id: number) => {
    const result = await api.deleteWorkout(id);
    if (result.kind === "failed") return setProblem(`Not deleted. ${result.message}`);
    await load();
    onChanged();
  };

  return (
    <main className="page">
      <button className="quiet" onClick={onBack}>Back to your tree</button>
      <h1>Recent days</h1>
      <p role="status">{problem ?? (history ? null : "Loading")}</p>
      <ol className="days">
        {history?.days.toReversed().map((day) => {
          const workouts = history.workouts.filter((w) => w.date === day.date);
          const weight = history.weights.find((w) => w.date === day.date);
          const calories = caloriesText(day);
          return (
            <li key={day.date}>
              <h2>{dayName.format(new Date(day.date))}</h2>
              <span className="note">Growth {day.growth}, health {day.health}</span>
              {workouts.map((w) => (
                <div className="entry" key={w.id}>
                  <span>{w.type}, {w.minutes} min</span>
                  <button className="quiet" aria-label={`Delete ${w.type}, ${w.minutes} minutes`} onClick={() => remove(w.id)}>Delete</button>
                </div>
              ))}
              {workouts.length > 0 && !day.workout && <p className="note">Too short to count</p>}
              {day.workout && !day.workoutScored && <p className="note">Past this week's limit, so no growth</p>}
              {calories && <p>{calories}</p>}
              {weight && <p>{fromKg(weight.kg, settings.units)} {settings.units}</p>}
              {day.missedWorkouts > 0 && <p>Week ended {day.missedWorkouts} {day.missedWorkouts === 1 ? "workout" : "workouts"} short</p>}
              {workouts.length === 0 && !calories && !weight && <p className="note">Nothing logged</p>}
            </li>
          );
        })}
      </ol>
    </main>
  );
}
