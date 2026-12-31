import { drawForest, forestSpots, type Place as Standing, sceneOf, leavesFor, sizeFor, stageName, type StandingTree } from "@grow/art";
import { CONFIG, conditionFor, type Forest, type ForestTree, type Guest, type Progress, type Season, type SettingsVersion, type Surprise, type TreeKind } from "@grow/engine";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { age } from "./age.ts";
import type { Client } from "./api.ts";
import { newestGift, NOTHING_YET, posy } from "./gifts.ts";
import { calm, Living, useLight } from "./Living.tsx";
import { air, BURST_MS, type Burst, burst as drawBurst, dusk, surprise as drawSurprise } from "./effects.ts";
import { type Logged, LogButtons } from "./LogButtons.tsx";
import { SinceCard, type SinceProps } from "./SinceCard.tsx";
import { Menu, type Place } from "./Menu.tsx";
import { NextUp, WelcomeGift } from "./NextUp.tsx";
import type { Snapshot } from "./storage.ts";
import { SWELL, useArrival } from "./TreeCanvas.tsx";
import { companion, guestBeside } from "./wildlife.ts";
import { Vine } from "./Vine.tsx";
import { cheerSummary, nextStep, RESTING } from "./words.ts";

const LAST_STAGE = CONFIG.stages.length - 1;
/** Full leaves, for people who don't share theirs. */
const PRIVATE_HEALTH = 100;
const GROW_MS = 1600;
/** How long an animal takes to walk in. */
const ARRIVE_S = 1.6;

/** Where a tree stands, and how many canvas pixels make one on the page. */
type Placed = Standing & { scale: number };

interface Props {
  api: Client;
  snapshot: Snapshot;
  /** Null while loading. */
  settings: SettingsVersion | null;
  /** Null until it has loaded once. */
  forest: Forest | null;
  progress: Progress | null;
  problem: string | null;
  news: string | null;
  burst: Burst | null;
  surprise: Surprise | null;
  /** Undefined once a newcomer has opened their first gift. */
  onUnwrap: (() => void) | undefined;
  since: SinceProps | null;
  /** Resolves once it has been sent. */
  onCheer: (id: number) => Promise<void>;
  onLogged: (what: Logged) => void;
  onChanged: () => void;
  onOpen: (screen: Place | "tree") => void;
}

/** The first screen: everyone's trees, or just yours until you join the family forest. */
export function ForestScreen({ api, snapshot, settings, forest, progress, problem, news, burst, surprise, onUnwrap, since, onCheer, onLogged, onChanged, onOpen }: Props) {
  const [editing, setEditing] = useState(false);
  // Your own tree is always the latest one, with its real leaves.
  const { stage, growth, health } = snapshot.tree;
  const { tree, season } = settings ?? snapshot.tree;
  const mine = { you: true, tree, season, stage, growth, health };
  const joined = forest !== null && forest.sharing !== "none";
  const trees: ForestTree[] = joined ? forest.trees.map((t) => (t.you ? { ...t, ...mine } : t)) : [{ id: 0, name: "Your tree", ...mine, planted: forest?.planted ?? [], cheered: false }];

  return (
    <main className="home">
      <section className="stage" aria-label="Forest">
        <Grove trees={trees} scene={{ tree, season }} burst={burst} surprise={surprise} guest={progress?.guest ?? null} wrapped={onUnwrap !== undefined} welcome={progress?.welcomeBack ?? false} onOpen={() => onOpen("tree")} />
        <Menu api={api} editable={settings !== null} onOpen={onOpen} />
        <p className="news" role="status">{news}</p>
      </section>
      <div className="panel">
        <header>
          <h1>{joined ? "Family forest" : "Your forest"}</h1>
          <p>{progress?.resting ? RESTING : `${nextStep({ ...snapshot.tree, tree })}`}</p>
        </header>
        {problem && <p className="problem" role="status">{problem}. Showing your tree from {age(snapshot.fetchedAt, Date.now())}.</p>}
        {settings && <LogButtons api={api} settings={settings} daily={progress?.daily ?? []} onSaved={onLogged} />}
        {since && <SinceCard {...since} />}
        {onUnwrap ? <WelcomeGift onOpen={onUnwrap} /> : <NextUp growth={growth} />}
        {progress && <div className="measures"><Vine {...progress} /></div>}
        {joined && forest.cheers.length > 0 && <p className="cheers"><Heart />{cheerSummary(forest.cheers)}</p>}
        <ul className="days">
          {trees.map((t) => (
            <li key={t.id}>
              <h2>{t.name}{t.you && joined && " (you)"}</h2>
              <span className="note">{t.growth} {t.growth === 1 ? "workout" : "workouts"}</span>
              <p>{stageName(t.tree, t.stage)}{t.health !== null && `, ${conditionFor(t.health)}`}</p>
              {t.planted.length > 0 && <p className="note">Planted for good: {t.planted.map((kind) => stageName(kind, LAST_STAGE)).join(", ")}</p>}
              {!t.you && <CheerButton name={t.name} cheered={t.cheered} onCheer={() => onCheer(t.id)} />}
              {t.you && <button className="quiet back" onClick={() => onOpen("tree")}>See details</button>}
            </li>
          ))}
        </ul>
        {joined && trees.length === 1 && <p>You're the first tree here. Others appear once they join from their own app.</p>}
        {/* The form is only on the page while open, because the app never updates itself over a form. */}
        {forest && !editing && (joined
          ? <button className="quiet back" onClick={() => setEditing(true)}>What you share</button>
          : (
            <section>
              <p>Your family's trees can stand here too. You'll see everyone who joins, and they'll see you.</p>
              <button className="secondary" onClick={() => setEditing(true)}>Join the family forest</button>
            </section>
          ))}
        {forest && editing && (
          <SharingForm api={api} forest={forest} onClose={(saved) => {
            setEditing(false);
            if (saved) onChanged();
          }} />
        )}
      </div>
    </main>
  );
}

const Heart = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500C3 14 2.500 9.500 3.800 6.900 5.500 3.500 10 3.600 12 7.300c2-3.700 6.500-3.800 8.200-.400 1.300 2.600.800 7.100-8.200 13.600Z" /></svg>;

function CheerButton({ name, cheered, onCheer }: { name: string; cheered: boolean; onCheer: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    await onCheer();
    setBusy(false);
  };
  return (
    <button className="secondary cheer" disabled={busy || cheered} aria-label={cheered ? `You cheered for ${name} today` : `Cheer for ${name}`} onClick={send}>
      <Heart />{cheered ? "Cheered today" : "Cheer"}
    </button>
  );
}

function SharingForm({ api, forest, onClose }: { api: Client; forest: Forest; onClose: (saved: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const joined = forest.sharing !== "none";

  const save = async (name: string, sharing: Forest["sharing"]) => {
    setBusy(true);
    const result = await api.saveForest(name, sharing);
    setBusy(false);
    if (result.kind === "ok") onClose(true);
    else setError(`Not saved. ${result.kind === "failed" ? result.message : "Your token no longer works"}.`);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(String(form.get("name")), form.get("leaves") ? "leaves" : "growth");
  };

  return (
    <form onSubmit={submit}>
      <h2>{joined ? "What you share" : "Join the family forest"}</h2>
      <label>Your name in the forest<input name="name" maxLength={40} defaultValue={forest.name} autoComplete="given-name" required /></label>
      <label className="check"><input type="checkbox" name="leaves" defaultChecked={forest.sharing === "leaves"} />Show my real leaves too</label>
      <p className="note">Everyone in the forest sees your name, tree and number of workouts. Real leaves also hint at how your weight, water or steps goal is going. The numbers, your goals, calories and workout details are never shown. Members can cheer for each other once a day, and only the person cheered sees it.</p>
      <p role="alert">{error}</p>
      <div className="row">
        <button type="button" className="secondary" onClick={() => onClose(false)}>Cancel</button>
        <button disabled={busy}>{joined ? "Save" : "Join"}</button>
      </div>
      {joined && <button type="button" className="quiet back" disabled={busy} onClick={() => save(forest.name, "none")}>Leave the forest</button>}
    </form>
  );
}

/** Everyone's trees in one landscape. It scrolls sideways when the family outgrows the screen. */
function Grove({ trees, scene: { tree, season }, burst, surprise, guest, wrapped, welcome, onOpen }: {
  trees: ForestTree[];
  /** Your own tree sets the scenery. */
  scene: { tree: TreeKind; season: Season };
  burst: Burst | null;
  surprise: Surprise | null;
  guest: Guest | null;
  /** The welcome gift hasn't been opened yet. */
  wrapped: boolean;
  /** Your animal walks up again, because you have been away. */
  welcome: boolean;
  onOpen: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const light = useLight();
  const guestIn = useArrival(guest);
  const places = useRef<Placed[]>([]);
  // Compared as text, so an unchanged refresh doesn't draw everything again.
  const drawn = JSON.stringify(trees.map((t) => ({ tree: t.tree, growth: sizeFor(t.growth, t.tree), health: leavesFor(t.health ?? PRIVATE_HEALTH), planted: t.planted })));
  const shown = useRef<{ drawn: string; people: string } | null>(null);
  const people = trees.map((t) => `${t.id} ${t.tree}`).join();
  /** How far each person's newest animal has walked in. */
  const arrived = useRef(new Map<string, number>());

  useEffect(() => {
    const element = canvas.current!;
    const target: StandingTree[] = JSON.parse(drawn);
    // Growth is animated only between two looks at the same trees.
    const from: StandingTree[] = shown.current?.people === people && !calm() ? JSON.parse(shown.current.drawn) : target;
    const moving = from.some((tree, i) => tree.growth !== target[i]!.growth || tree.health !== target[i]!.health);
    shown.current = { drawn, people };
    let frame = 0;
    let start: number | undefined;

    const paint = (share: number, swell = 0) => {
      const scale = Math.min(devicePixelRatio || 1, 2);
      const [width, height] = [Math.round(element.clientWidth * scale), Math.round(element.clientHeight * scale)];
      if (!width || !height) return;
      if (element.width !== width || element.height !== height) Object.assign(element, { width, height });
      const between = (a: number, b: number) => a + (b - a) * share;
      const now = target.map((tree, i) => ({ ...tree, growth: between(from[i]!.growth, tree.growth) + (tree.growth > from[i]!.growth ? swell : 0), health: between(from[i]!.health, tree.health) }));
      places.current = drawForest(element, { tree, season, light, trees: now }).map((place) => ({ ...place, scale }));
    };
    const step = (now: number) => {
      start ??= now;
      const t = moving ? Math.min(1, (now - start) / GROW_MS) : 1;
      paint(1 - (1 - t) ** 3, t < 1 ? SWELL * Math.sin(Math.PI * t) : 0);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);

    let started = false;
    const resized = new ResizeObserver(() => {
      if (started) paint(1);
      started = true;
    });
    resized.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
    };
  }, [drawn, people, tree, season, light]);

  // On a wide forest, start at your own tree.
  const you = trees.findIndex((t) => t.you);
  useEffect(() => {
    const box = canvas.current!.parentElement!.parentElement!;
    box.scrollLeft = ((you + 0.5) / trees.length) * box.scrollWidth - box.clientWidth / 2;
  }, [you, trees.length]);

  const spots = forestSpots(trees.length);
  const place = (i: number) => ({ left: `${spots[i]!.x * 100}%`, top: `${spots[i]!.y * 100}%`, maxWidth: `${125 / trees.length}%` });
  return (
    <div className="grove">
      <div style={{ minWidth: `${trees.length * 6}rem` }}>
        <canvas ref={canvas} aria-hidden="true" />
        <Living paint={(c, w, h, t, dt) => {
          if (surprise) drawSurprise(c, w, h, t, surprise, light);
          trees.forEach((one, i) => {
            const place = places.current[i];
            if (!place) return;
            // Animals already here stay put. A new one, or your own after a rest, walks in.
            const key = `${one.id} ${one.stage} ${one.you && welcome}`;
            const known = arrived.current.get(key) ?? (arrived.current.size < trees.length && !(one.you && welcome) ? 1 : 0);
            const share = Math.min(1, known + (calm() ? 1 : dt / ARRIVE_S));
            arrived.current.set(key, share);
            if (one.you) posy(c, place, one.growth, 1 / place.scale, t);
            if (one.you) newestGift(c, place, wrapped ? NOTHING_YET : one.growth, 1 / place.scale, t, light);
            companion(c, place, one.stage, share, 1 / place.scale, t + i * 3.7);
            if (one.you && guest) guestBeside(c, place, guest, guestIn(dt), 1 / place.scale, t);
          });
          dusk(c, w, h, light);
          air(c, w, h, t, sceneOf(tree, season), light);
          const target = places.current[burst?.to === undefined ? you : trees.findIndex((one) => one.id === burst.to)];
          if (target && burst && performance.now() - burst.at < BURST_MS && !calm()) {
            drawBurst(c, performance.now(), burst, { x: target.x / target.scale, y: target.y / target.scale }, (target.B / target.scale) * 1.1);
          }
        }} />
        {/* The list below names the others for screen readers. */}
        {trees.map((t, i) => t.you
          ? (
            <button key={t.id} className="mine" aria-label="Your tree, see details" style={{ left: `${(i / trees.length) * 100}%`, width: `${100 / trees.length}%` }} onClick={onOpen} />
          )
          : null)}
        {trees.map((t, i) => <span key={t.id} aria-hidden="true" className={t.you ? "you" : undefined} style={place(i)}>{t.name}</span>)}
      </div>
    </div>
  );
}
