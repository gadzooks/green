import { sizeFor, stageName } from "@grow/art";
import { conditionFor, type Progress, type SettingsVersion } from "@grow/engine";
import { useEffect, useRef } from "react";
import { age } from "./age.ts";
import type { Client } from "./api.ts";
import { LogButtons } from "./LogButtons.tsx";
import { Menu, type Place } from "./Menu.tsx";
import type { Snapshot } from "./storage.ts";
import { TreeCanvas } from "./TreeCanvas.tsx";
import { nextStep, weightSummary } from "./words.ts";

const GROW_MS = 1600;

interface Props {
  api: Client;
  snapshot: Snapshot;
  /** Null when connected with a read token. */
  settings: SettingsVersion | null;
  progress: Progress | null;
  problem: string | null;
  news: string | null;
  onChanged: () => void;
  onOpen: (screen: Place | "days" | "forest") => void;
}

export function TreeScreen({ api, snapshot, settings, progress, problem, news, onChanged, onOpen }: Props) {
  const { growth, health, stage, next } = snapshot.tree;
  // A new choice shows at once, without waiting for the server.
  const { tree, season } = settings ?? snapshot.tree;
  const top = useRef<HTMLElement>(null);
  const name = `${stageName(tree, stage)}, ${conditionFor(health)}`;
  const weight = settings && progress?.weight ? weightSummary(progress.weight, settings.units) : null;

  useEffect(() => {
    if (news) top.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [news]);

  return (
    <main className="home">
      <section className="stage" ref={top} aria-label="Your tree">
        <TreeCanvas tree={tree} season={season} growth={sizeFor(growth)} health={health / 100} duration={GROW_MS} label={name} />
        <Menu api={api} editable={settings !== null} onOpen={onOpen} />
        <p className="news" role="status">{news}</p>
      </section>

      <div className="panel">
        <header>
          <h1>{name}</h1>
          <p>{nextStep({ ...snapshot.tree, tree })}</p>
        </header>
        {problem && <p className="problem" role="status">{problem}. Showing your tree from {age(snapshot.fetchedAt, Date.now())}.</p>}

        {settings && <LogButtons api={api} settings={settings} onSaved={onChanged} />}

        <div className="measures">
          <Measure label="Workouts" detail={next === null ? `${growth}` : `${growth} of ${next}`} value={growth} max={next ?? growth} />
          {weight && <Measure label="Weight loss" kind="weight" {...weight} />}
          {progress && <Week {...progress.week} />}
        </div>

        {settings && (
          <div className="row">
            <button className="secondary" onClick={() => onOpen("forest")}>Family forest</button>
            <button className="secondary" onClick={() => onOpen("days")}>Recent days</button>
          </div>
        )}
      </div>
    </main>
  );
}

function Measure({ label, detail, value, max, kind }: { label: string; detail: string; value: number; max: number; kind?: "weight" }) {
  return (
    <div className="measure">
      <span>{label}</span>
      <span>{detail}</span>
      <progress className={kind} aria-label={label} aria-valuetext={detail} value={value} max={max} />
    </div>
  );
}

function Week({ done, target }: Progress["week"]) {
  const dots = Array.from({ length: Math.max(done, target) }, (_, i) => i < done);
  return (
    <div className="week">
      <span>This week</span>
      <span className="dots" aria-hidden="true">{dots.map((filled, i) => <i key={i} className={filled ? "done" : undefined} />)}</span>
      <span>{done >= target && target > 0 ? `${done}, goal met` : `${done} of ${target}`}</span>
    </div>
  );
}
