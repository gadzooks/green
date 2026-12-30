import { AT, sizeFor, stageName } from "@grow/art";
import { CONFIG, type Progress, type SettingsVersion } from "@grow/engine";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { age } from "./age.ts";
import type { Client } from "./api.ts";
import { LogButtons } from "./LogButtons.tsx";
import type { Snapshot } from "./storage.ts";
import { Thumbnail, TreeCanvas } from "./TreeCanvas.tsx";
import { TreePicker } from "./TreePicker.tsx";
import { nextStep, weightSummary } from "./words.ts";

const GROW_MS = 1600;
const PREVIEW_MS = 5000;
const PREVIEW_HOLD_MS = 2200;

interface Props {
  api: Client;
  snapshot: Snapshot;
  /** Null when connected with a read token. */
  settings: SettingsVersion | null;
  progress: Progress | null;
  problem: string | null;
  news: string | null;
  onChanged: () => void;
  onPick: Parameters<typeof TreePicker>[0]["onPick"];
  onOpen: (screen: "days" | "settings") => void;
  children?: ReactNode;
}

export function TreeScreen({ api, snapshot, settings, progress, problem, news, onChanged, onPick, onOpen, children }: Props) {
  const { growth, health, stage, cond, next } = snapshot.tree;
  // The picker answers at once, without waiting for the server.
  const { tree, season } = settings ?? snapshot.tree;
  const [previewing, setPreviewing] = useState(false);
  const top = useRef<HTMLElement>(null);
  const journey = useRef<HTMLOListElement>(null);
  const name = `${stageName(tree, stage)}, ${cond}`;

  const toTop = () => top.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  useEffect(() => {
    if (news) toTop();
  }, [news]);
  useEffect(() => {
    // Open the strip at the current stage, with the one before it peeking in.
    const [list, here] = [journey.current!, journey.current!.children[stage] as HTMLElement];
    list.scrollLeft = here.offsetLeft - list.offsetLeft - here.offsetWidth / 2;
  }, [stage]);
  useEffect(() => {
    if (!previewing) return;
    toTop();
    const timer = setTimeout(() => setPreviewing(false), PREVIEW_MS + PREVIEW_HOLD_MS);
    return () => clearTimeout(timer);
  }, [previewing]);

  return (
    <main className="home">
      <section className="stage" ref={top} aria-label="Your tree">
        <TreeCanvas
          tree={tree}
          season={season}
          growth={previewing ? 1 : sizeFor(growth)}
          health={previewing ? 1 : health / 100}
          duration={previewing ? PREVIEW_MS : GROW_MS}
          label={previewing ? `Preview: ${stageName(tree, AT.length - 1)}, fully grown` : name}
        />
        <p className="news" role="status">{previewing ? `Your ${CONFIG.stages.at(-1)}th workout` : news}</p>
      </section>

      <div className="panel">
        <header>
          <h1>{name}</h1>
          <p>{nextStep({ ...snapshot.tree, tree })}</p>
        </header>
        {problem && <p className="problem" role="status">{problem}. Showing your tree from {age(snapshot.fetchedAt, Date.now())}.</p>}

        <div className="measures">
          <Measure label="Workouts" value={growth} max={next ?? growth} detail={next === null ? `${growth}` : `${growth} of ${next}`} />
          {settings && <WeightMeasure settings={settings} progress={progress} onSetGoal={() => onOpen("settings")} />}
          {progress && <Week {...progress.week} />}
        </div>

        {settings && <LogButtons api={api} settings={settings} onSaved={onChanged} />}

        <section>
          <h2>The way up</h2>
          <ol className="journey" ref={journey}>
            {CONFIG.stages.map((workouts, i) => (
              <li key={workouts} className={i > stage ? "ahead" : undefined} aria-current={i === stage ? "step" : undefined}>
                <Thumbnail tree={tree} season={season} growth={AT[i]!} health={1} />
                <span>{stageName(tree, i)}</span>
                <small>{i === stage ? "You are here" : i < stage ? "Done" : `${workouts} workouts`}</small>
              </li>
            ))}
          </ol>
          {next !== null && (
            <button className="secondary" disabled={previewing} onClick={() => setPreviewing(true)}>See it fully grown</button>
          )}
        </section>

        {settings && (
          <section>
            <h2>Your tree</h2>
            <TreePicker tree={tree} season={season} onPick={onPick} />
            <p className="note">Switch whenever you like. Your progress stays.</p>
          </section>
        )}

        <nav>
          {settings && <button className="quiet" onClick={() => onOpen("days")}>Recent days</button>}
          {settings && <button className="quiet" onClick={() => onOpen("settings")}>Settings</button>}
          {children}
        </nav>
      </div>
    </main>
  );
}

function Measure({ label, value, max, detail, kind }: { label: string; value: number; max: number; detail: string; kind?: "weight" }) {
  return (
    <div className="measure">
      <span>{label}</span>
      <span>{detail}</span>
      <progress className={kind} aria-label={label} aria-valuetext={detail} value={value} max={max || 1} />
    </div>
  );
}

function WeightMeasure({ settings, progress, onSetGoal }: { settings: SettingsVersion; progress: Progress | null; onSetGoal: () => void }) {
  if (settings.goalWeightKg === null) {
    return (
      <div className="measure">
        <span>Weight loss</span>
        <button className="quiet" onClick={onSetGoal}>Set a goal weight</button>
      </div>
    );
  }
  if (!progress?.weight) return <Measure label="Weight loss" kind="weight" value={0} max={1} detail="Weigh in to start" />;
  return <Measure label="Weight loss" kind="weight" {...weightSummary(progress.weight, settings.units)} />;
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
