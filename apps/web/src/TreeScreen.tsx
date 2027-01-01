import { leavesFor, sizeFor, stageName } from "@grow/art";
import { addDays, conditionFor, dateIn, type Progress, type SettingsVersion, type Surprise } from "@grow/engine";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NextStep } from "./Acorn.tsx";
import { age } from "./age.ts";
import type { Client } from "./api.ts";
import type { Burst, Point } from "./effects.ts";
import { NOTHING_YET } from "./gifts.ts";
import { hintFor } from "./hints.ts";
import { type Logged, LogButtons } from "./LogButtons.tsx";
import { hang, type Memory, memoriesOf } from "./memories.ts";
import { BackToForest, Menu, type Place } from "./Menu.tsx";
import { WelcomeGift } from "./NextUp.tsx";
import { usePinch } from "./pinch.ts";
import type { Snapshot } from "./storage.ts";
import { SinceCard, type SinceProps } from "./SinceCard.tsx";
import { type Step, useSlide } from "./slide.ts";
import { useSwipe } from "./swipe.ts";
import { TreeCanvas } from "./TreeCanvas.tsx";
import { ClipDialog, MemoryCard, PlantDialog, weekName } from "./TreeExtras.tsx";

const GROW_MS = 1600;
const HINT_MS = 6000;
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
  /** Goes to the next tree in the forest. Undefined when yours is the only one. */
  onSideways: ((step: Step, pulled: number) => void) | undefined;
}

export function TreeScreen({ api, snapshot, settings, progress, problem, news, burst, surprise, onUnwrap, since, onLogged, onChanged, onOpen, onBack, onSideways }: Props) {
  const { growth, health, stage, next } = snapshot.tree;
  // A new choice shows at once, without waiting for the server.
  const { tree, season } = settings ?? snapshot.tree;
  const name = `${stageName(tree, stage)}, ${conditionFor(health)}`;

  const stageBox = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  usePinch(view, onBack ? { onIn: onBack } : {});
  useSwipe(view, { onSideways });
  useSlide(view);
  /** The hint on show, or null. */
  const [asked, setAsked] = useState<{ tap: number } | null>(null);
  const taps = useRef(0);
  const ask = () => setAsked({ tap: taps.current++ });
  useEffect(() => {
    if (!asked) return;
    const timer = setTimeout(() => setAsked(null), HINT_MS);
    return () => clearTimeout(timer);
  }, [asked]);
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
        <div className="view near" ref={view}>
          <TreeCanvas tree={tree} season={season} growth={sizeFor(growth, tree)} health={leavesFor(health)} duration={GROW_MS} label={name} workouts={onUnwrap ? NOTHING_YET : growth}
            burst={burst?.to === undefined ? burst : null} surprise={surprise} guest={progress?.guest ?? null} welcome={progress?.welcomeBack ?? false} lanterns={spots} onSpots={hung} />
          {!onUnwrap && <button className="visit whole" aria-label="Ask your tree what's coming" onClick={ask} />}
          {lit.map((memory, i) => (
            <button key={memory.week} className="lantern" aria-label={`Memories, ${weekName(memory.week)}`}
              style={{ left: `${spots[i]!.x * 100}%`, top: `${spots[i]!.y * 100}%` }} onClick={() => setDialog(memory)} />
          ))}
        </div>
        {onBack && <BackToForest onBack={onBack} />}
        {onBack && <div className="whose mine"><p className="board">My tree</p></div>}
        <Menu api={api} editable={settings !== null} onOpen={onOpen} />
        <p className="news" role="status">{news}</p>
        <p className="hint" role="status" key={asked?.tap}>{!news && asked && hintFor({ tree, growth, stage }, asked.tap, lit.length > 0)}</p>
      </section>

      <div className="panel">
        <header>
          <h1>{name}</h1>
          {!onUnwrap && <p className="note">Tap your tree for a hint of what's coming.</p>}
        </header>
        <NextStep api={api} tree={{ ...snapshot.tree, tree }} settings={settings} progress={progress} onLogged={onLogged} onOpen={onOpen} />
        {problem && <p className="problem" role="status">{problem}. Showing your tree from {age(snapshot.fetchedAt, Date.now())}.</p>}
        {since ? <SinceCard {...since} /> : onUnwrap && <WelcomeGift onOpen={onUnwrap} />}
        {settings && next === null && !since && <button className="secondary" onClick={() => setDialog("plant")}>Plant it for good, and start a new seed</button>}
        <div className="row">
          {settings && <button className="secondary" onClick={() => onOpen("days")}>Recent days</button>}
          {growth > 0 && <button className="secondary" onClick={() => setDialog("clip")}>Seed to today</button>}
        </div>
        {settings && <LogButtons api={api} settings={settings} daily={progress?.daily ?? []} onSaved={onLogged} />}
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
