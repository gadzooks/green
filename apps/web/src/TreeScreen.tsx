import { AT, sizeFor, stageName } from "@grow/art";
import { CONFIG, conditionFor, type Progress, type SettingsVersion, stageFor } from "@grow/engine";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { age } from "./age.ts";
import type { Client } from "./api.ts";
import { LogButtons } from "./LogButtons.tsx";
import { FOLLOW_MS, Slider } from "./Slider.tsx";
import type { Snapshot } from "./storage.ts";
import { Thumbnail, TreeCanvas } from "./TreeCanvas.tsx";
import { TreePicker } from "./TreePicker.tsx";
import { leafSummary, nextStep, weightSummary } from "./words.ts";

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
  const { growth, health, stage, next } = snapshot.tree;
  // Temporary, for the beta: the sliders show a made-up tree. Nothing here is saved.
  const [trial, setTrial] = useState<{ growth: number; health: number } | null>(null);
  const shown = trial ?? { growth, health };
  const shownStage = stageFor(shown.growth);
  // The picker answers at once, without waiting for the server.
  const { tree, season } = settings ?? snapshot.tree;
  const [previewing, setPreviewing] = useState(false);
  const top = useRef<HTMLElement>(null);
  const journey = useRef<HTMLOListElement>(null);
  const name = `${stageName(tree, shownStage)}, ${conditionFor(shown.health)}`;

  const toTop = () => top.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  useEffect(() => {
    if (!news) return;
    setTrial(null);
    toTop();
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
          growth={previewing ? 1 : sizeFor(shown.growth)}
          health={previewing ? 1 : shown.health / 100}
          duration={previewing ? PREVIEW_MS : trial ? FOLLOW_MS : GROW_MS}
          label={previewing ? `Preview: ${stageName(tree, AT.length - 1)}, fully grown` : name}
        />
        <p className="news" role="status">{previewing ? `Your ${CONFIG.stages.at(-1)}th workout` : news}</p>
      </section>

      <div className="panel">
        <header>
          <h1>{name}</h1>
          <p>{nextStep({ ...snapshot.tree, tree, stage: shownStage, growth: shown.growth, next: CONFIG.stages[shownStage + 1] ?? null })}</p>
        </header>
        {problem && <p className="problem" role="status">{problem}. Showing your tree from {age(snapshot.fetchedAt, Date.now())}.</p>}

        <div className="measures">
          <Slider
            label="Workouts"
            min={0}
            max={Math.max(CONFIG.stages.at(-1)!, growth)}
            value={shown.growth}
            detail={trial || next === null ? `${shown.growth}` : `${growth} of ${next}`}
            onChange={(value) => setTrial({ ...shown, growth: value })}
          />
          {settings && <Slider
            label="Weight loss"
            kind="weight"
            min={CONFIG.weight.minHealth}
            max={CONFIG.weight.goalHealth}
            value={shown.health}
            detail={trial ? leafSummary(shown.health) : weightDetail(settings, progress)}
            onChange={(value) => setTrial({ ...shown, health: value })}
          />}
          <div className="trial">
            <p className="note">{trial ? "Just trying it out. Nothing is saved." : "Drag the sliders to try out your tree."}</p>
            {trial && <button className="quiet" onClick={() => setTrial(null)}>Back to my tree</button>}
          </div>
          {settings?.goalWeightKg === null && <button className="quiet" onClick={() => onOpen("settings")}>Set a goal weight</button>}
          {progress && <Week {...progress.week} />}
        </div>

        {settings && <LogButtons api={api} settings={settings} onSaved={() => { setTrial(null); onChanged(); }} />}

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

function weightDetail(settings: SettingsVersion, progress: Progress | null): string {
  if (settings.goalWeightKg === null) return "No goal yet";
  return progress?.weight ? weightSummary(progress.weight, settings.units).detail : "Weigh in to start";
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
