import { leavesFor, sizeFor, stageName } from "@grow/art";
import { addDays, conditionFor, dateIn, ENDLESS_TREE, type Progress, type SettingsVersion, type Surprise } from "@grow/engine";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { age } from "./age.ts";
import type { Client } from "./api.ts";
import type { Burst, Point } from "./effects.ts";
import { NOTHING_YET } from "./gifts.ts";
import { type Logged, LogButtons } from "./LogButtons.tsx";
import { hang, type Memory, memoriesOf } from "./memories.ts";
import { Menu, type Place } from "./Menu.tsx";
import { NextUp, WelcomeGift } from "./NextUp.tsx";
import type { Snapshot } from "./storage.ts";
import { SinceCard, type SinceProps } from "./SinceCard.tsx";
import { TreeCanvas } from "./TreeCanvas.tsx";
import { ClipDialog, MemoryCard, PlantDialog, weekName } from "./TreeExtras.tsx";
import { Vine } from "./Vine.tsx";
import { dailySummary, LEAF_LABELS, nextStep, RESTING, weightSummary } from "./words.ts";

const GROW_MS = 1600;
/** Long enough for any tree's whole life. */
const MEMORY_DAYS = 3650;

interface Props {
  api: Client;
  snapshot: Snapshot;
  /** Null when connected with a read token. */
  settings: SettingsVersion | null;
  progress: Progress | null;
  problem: string | null;
  news: string | null;
  burst: Burst | null;
  surprise: Surprise | null;
  /** Undefined once a newcomer has opened their first gift. */
  onUnwrap: (() => void) | undefined;
  since: SinceProps | null;
  onLogged: (what: Logged) => void;
  onChanged: () => void;
  onOpen: (screen: Place | "days") => void;
  /** Null when there is no forest to go back to. */
  onBack: (() => void) | null;
}

export function TreeScreen({ api, snapshot, settings, progress, problem, news, burst, surprise, onUnwrap, since, onLogged, onChanged, onOpen, onBack }: Props) {
  const { growth, health, stage, next } = snapshot.tree;
  // A new choice shows at once, without waiting for the server.
  const { tree, season } = settings ?? snapshot.tree;
  const name = `${stageName(tree, stage)}, ${conditionFor(health)}`;
  const leaves = settings && progress ? [
    ...(progress.weight ? [{ goal: "weight" as const, ...weightSummary(progress.weight, settings.units) }] : []),
    ...progress.daily.map((daily) => ({ goal: daily.kind, ...dailySummary(daily, settings.units) })),
  ] : [];

  const stageBox = useRef<HTMLElement>(null);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [spots, setSpots] = useState<Point[]>([]);
  const [dialog, setDialog] = useState<Memory | "plant" | "clip" | null>(null);
  const { timezone, weekStartsOn } = settings ?? {};
  const playing = since?.playing ?? false;
  useEffect(() => {
    // A replay changes the growth every moment. Once is enough, at the end.
    if (playing) return;
    if (!timezone || weekStartsOn === undefined) return;
    const today = dateIn(timezone, Date.now());
    let wanted = true;
    api.history(addDays(today, -MEMORY_DAYS), today).then((result) => {
      if (wanted && result.kind === "ok") setMemories(memoriesOf(result.data, weekStartsOn));
    });
    return () => {
      wanted = false;
    };
  }, [api, timezone, weekStartsOn, growth, playing]);
  const hung = useCallback((found: Point[]) => {
    const { clientWidth, clientHeight } = stageBox.current!;
    setSpots(hang(found, memories.length, clientWidth, clientHeight));
  }, [memories.length]);
  // The newest weeks, when there are more than fit.
  const lit = useMemo(() => (spots.length ? memories.slice(-spots.length) : []), [memories, spots]);

  return (
    <main className="home">
      <section className="stage" aria-label="Your tree" ref={stageBox}>
        <TreeCanvas tree={tree} season={season} growth={sizeFor(growth, tree)} health={leavesFor(health)} duration={GROW_MS} label={name} workouts={onUnwrap ? NOTHING_YET : growth}
          burst={burst} surprise={surprise} guest={progress?.guest ?? null} welcome={progress?.welcomeBack ?? false} lanterns={spots} onSpots={hung} />
        {lit.map((memory, i) => (
          <button key={memory.week} className="lantern" aria-label={`Memories, ${weekName(memory.week)}`}
            style={{ left: `${spots[i]!.x * 100}%`, top: `${spots[i]!.y * 100}%` }} onClick={() => setDialog(memory)} />
        ))}
        <Menu api={api} editable={settings !== null} onOpen={onOpen} />
        <p className="news" role="status">{news}</p>
      </section>

      <div className="panel">
        {onBack && <button className="quiet back" onClick={onBack}>Back to the forest</button>}
        <header>
          <h1>{name}</h1>
          <p>{progress?.resting ? RESTING : nextStep({ ...snapshot.tree, tree })}</p>
        </header>
        {problem && <p className="problem" role="status">{problem}. Showing your tree from {age(snapshot.fetchedAt, Date.now())}.</p>}

        {settings && <LogButtons api={api} settings={settings} daily={progress?.daily ?? []} onSaved={onLogged} />}
        {since && <SinceCard {...since} />}
        {onUnwrap ? <WelcomeGift onOpen={onUnwrap} /> : <NextUp growth={growth} />}
        {settings && next === null && (
          <section>
            <p>{tree === ENDLESS_TREE ? "A banyan never has to stop spreading. If you'd like a new seed one day, you can plant this one in the forest for good." : "It's fully grown. Plant it in the forest for good, and start a new seed whenever you like."}</p>
            <button onClick={() => setDialog("plant")}>Plant it for good</button>
          </section>
        )}

        <div className="measures">
          <Measure label="Workouts" detail={next === null ? `${growth}` : `${growth} of ${next}`} value={growth} max={next ?? growth} />
          {leaves.map(({ goal, ...measure }) => <Measure key={goal} label={LEAF_LABELS[goal]} kind="weight" {...measure} />)}
          {progress && <Week {...progress.week} />}
          {progress && <Vine {...progress} />}
        </div>

        {lit.length > 0 && <p className="note">Each lantern holds a week of workouts. Tap one to look back.</p>}
        <div className="row">
          {settings && <button className="secondary" onClick={() => onOpen("days")}>Recent days</button>}
          {growth > 0 && <button className="secondary" onClick={() => setDialog("clip")}>Seed to today</button>}
        </div>
      </div>
      {dialog === "clip" && <ClipDialog tree={tree} season={season} growth={growth} health={health} onClose={() => setDialog(null)} />}
      {dialog === "plant" && (
        <PlantDialog api={api} tree={tree} season={season} onClose={(planted) => {
          setDialog(null);
          if (planted) onChanged();
        }} />
      )}
      {dialog && typeof dialog === "object" && <MemoryCard memory={dialog} onClose={() => setDialog(null)} />}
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
