import { drawForest, forestMiddle, forestSpots, type Place as Standing, sceneOf, leavesFor, sizeFor, type StandingTree } from "@grow/art";
import { type Forest, type ForestTree, type Guest, type Landscape, landscapes, type Progress, type SettingsVersion, type Surprise } from "@grow/engine";
import { useEffect, useRef } from "react";
import { NextStep } from "./Acorn.tsx";
import { age } from "./age.ts";
import type { Client } from "./api.ts";
import { Heart } from "./Cheer.tsx";
import { ForestList } from "./ForestList.tsx";
import { PRIVATE_HEALTH } from "./FriendScreen.tsx";
import { newestGift, NOTHING_YET, posy } from "./gifts.ts";
import { calm, Living, useLight } from "./Living.tsx";
import { air, BURST_MS, type Burst, burst as drawBurst, dusk, surprise as drawSurprise } from "./effects.ts";
import { type Logged, LogButtons } from "./LogButtons.tsx";
import { SinceCard, type SinceProps } from "./SinceCard.tsx";
import { Menu, type Place } from "./Menu.tsx";
import { WelcomeGift } from "./NextUp.tsx";
import { usePinch } from "./pinch.ts";
import type { Snapshot } from "./storage.ts";
import { slideTo, type Step, useSlide } from "./slide.ts";
import { beside, useSwipe } from "./swipe.ts";
import { SWELL, useArrival } from "./TreeCanvas.tsx";
import { useShy } from "./shy.ts";
import { useZoom } from "./zoom.ts";
import { companion, guestBeside, startled } from "./wildlife.ts";
import { Vine } from "./Vine.tsx";
import { cheerSummary, plural } from "./words.ts";

const GROW_MS = 1600;
const MOST_PIXELS = 6e6;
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
  trees: ForestTree[];
  progress: Progress | null;
  problem: string | null;
  news: string | null;
  burst: Burst | null;
  surprise: Surprise | null;
  /** Undefined once a newcomer has opened their first gift. */
  onUnwrap: (() => void) | undefined;
  since: SinceProps | null;
  /** Whether the list of your forests is open. */
  listing: boolean;
  onSwitch: (id: number, to: "forest" | "family") => Promise<void>;
  onLogged: (what: Logged) => void;
  onOpen: (screen: Place) => void;
  onListed: () => void;
  /** Steps up to one tree. */
  onVisit: (tree: ForestTree) => void;
}

/** The first screen: everyone's trees, or just yours until you are in a forest. It fits without scrolling. */
export function ForestScreen({ api, snapshot, settings, forest, trees, progress, problem, news, burst, surprise, onUnwrap, since, listing, onSwitch, onLogged, onOpen, onListed, onVisit }: Props) {
  const { tree, season } = settings ?? snapshot.tree;
  const joined = forest !== null && forest.id !== null;
  const forests = forest?.forests ?? [];
  const here = forests.findIndex((one) => one.id === forest!.id);
  const scenes = landscapes(forests, { tree, season });
  const go = (id: number, to: "forest" | "family", way?: Step) => {
    if (to === "forest" && id !== forest!.id) slideTo("Y", way ?? (forests.findIndex((one) => one.id === id) > here ? 1 : -1));
    return onSwitch(id, to);
  };
  const invited = forest?.invitations.length ?? 0;
  const cheers = joined ? forest.cheers : [];

  return (
    <main className="home">
      <section className="stage" aria-label="Forest">
        <Grove key={forest?.id ?? 0} trees={trees} scene={scenes[here] ?? { tree, season }} burst={burst} surprise={surprise} guest={progress?.guest ?? null} wrapped={onUnwrap !== undefined} welcome={progress?.welcomeBack ?? false} onVisit={onVisit} onUpDown={forests.length > 1 ? (step) => go(beside(forests, here, step)!.id, "forest", step) : undefined} />
        <Banner key={`sign ${forest?.id ?? 0}`} title={joined ? forest.title! : "Your forest"} detail={invited > 0 ? plural(invited, "invitation") : !joined ? "Add family or friends" : trees.length > 1 ? `${trees.length} trees growing` : "First tree here"} onOpen={forest && (() => onOpen("forests"))} />
        <Menu api={api} editable={settings !== null} onOpen={onOpen} />
        <p className="news" role="status">{news}</p>
        {!news && cheers.length > 0 && <button className="cheered" onClick={() => onOpen("family")}><Heart />{cheerSummary(cheers)}</button>}
        {listing && forest && <ForestList api={api} forest={forest} scenes={scenes} onSwitch={go} onInvitations={() => onOpen("family")} onClose={onListed} />}
      </section>
      <div className="panel">
        <NextStep api={api} tree={{ ...snapshot.tree, tree }} settings={settings} progress={progress} onLogged={onLogged} onOpen={onOpen} />
        {problem && <p className="problem" role="status">{problem}. Showing your tree from {age(snapshot.fetchedAt, Date.now())}.</p>}
        {/* One card at a time, so the page never needs to scroll. */}
        {since ? <SinceCard {...since} /> : onUnwrap ? <WelcomeGift onOpen={onUnwrap} /> : progress && <Vine {...progress} />}
        {settings && <LogButtons api={api} settings={settings} daily={progress?.daily ?? []} onSaved={onLogged} />}
      </div>
    </main>
  );
}

const GARLAND = Array.from({ length: 23 }, (_, i) => {
  const t = (i + 0.5) / 23;
  return { x: t * 390, y: 6 + 30 * Math.sin(Math.PI * t), turn: (i % 2 ? 28 : -28) + (0.5 - t) * 24 };
});
/** The forest's name, on a board hung across the tree tops. */
function Banner({ title, detail, onOpen }: { title: string; detail: string; onOpen: (() => void) | null }) {
  return (
    <div className="banner">
      <svg viewBox="0 0 390 60" preserveAspectRatio="none" aria-hidden="true">
        <path className="rope" d="M0 4Q195 68 390 4" />
        {GARLAND.map(({ x, y, turn }) => <path key={x} className="leaf" transform={`translate(${x} ${y}) rotate(${turn})`} d="M0 0C-8 5 -8 13 0 20C8 13 8 5 0 0Z" />)}
      </svg>
      <button className="board" aria-haspopup="dialog" disabled={!onOpen} onClick={() => onOpen?.()}>
        <h1>{title}</h1><svg className="more" viewBox="0 0 12 8" aria-hidden="true"><path d="m1.500 1.500 4.500 4.500 4.500-4.500" /></svg>
        <small>{detail}</small>
      </button>
    </div>
  );
}

/** Your tree at the center, and the others around it in their usual order. */
export function centered(trees: ForestTree[]): ForestTree[] {
  const others = trees.filter((t) => !t.you);
  const middle = forestMiddle(trees.length);
  return [...others.slice(0, middle), ...trees.filter((t) => t.you), ...others.slice(middle)];
}

/** Everyone's trees in one landscape, with yours at the center. It scrolls sideways when the family outgrows the screen. */
export function Grove({ trees: everyone, scene: { tree, season }, hour, burst, surprise = null, guest = null, wrapped = false, welcome = false, onVisit, onUpDown }: {
  trees: ForestTree[];
  /** Which of the landscapes they stand in. */
  scene: Landscape;
  /** An hour to show instead of the real one. */
  hour?: number;
  burst: Burst | null;
  surprise?: Surprise | null;
  guest?: Guest | null;
  /** The welcome gift hasn't been opened yet. */
  wrapped?: boolean;
  /** Your animal walks up again, because you have been away. */
  welcome?: boolean;
  /** Without it, this is only a picture. */
  onVisit?: (tree: ForestTree) => void;
  /** Goes to the next forest, or the one before. */
  onUpDown?: (step: Step) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const trees = centered(everyone);
  const spots = forestSpots(trees.length);
  /** Each tree can be tapped halfway to the next one. */
  const edges = [0, ...spots.slice(1).map(({ x }, i) => (spots[i]!.x + x) / 2), 1];
  const stepUp = (x: number) => {
    const { left, width } = canvas.current!.getBoundingClientRect();
    onVisit?.(trees[Math.max(0, edges.findLastIndex((edge, i) => i < trees.length && (x - left) / width >= edge))]!);
  };
  // One tree alone has nothing to look around at, so spreading two fingers goes straight to it.
  const roomy = trees.length > 1;
  usePinch(box, onVisit && !roomy ? { onOut: stepUp } : null);
  const picture = useRef<HTMLDivElement>(null);
  const zoomed = useZoom(box, picture, onVisit && roomy ? { onThrough: stepUp } : null, trees.map((t) => t.id).join());
  // Zoomed in, one finger looks around instead.
  useSwipe(box, { onUpDown: zoomed > 1 ? undefined : onUpDown });
  const shy = useShy(canvas, onVisit !== undefined);
  useSlide(box);
  const light = useLight(hour);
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
      // Sharper while zoomed in, as far as a phone's memory allows.
      const most = Math.sqrt(MOST_PIXELS / Math.max(1, element.clientWidth * element.clientHeight));
      const plain = Math.min(devicePixelRatio || 1, 2);
      const scale = Math.max(plain, Math.min(plain * zoomed, most));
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
  }, [drawn, people, tree, season, light, zoomed]);

  // On a wide forest, start at your own tree, in the middle.
  const you = trees.findIndex((t) => t.you);
  useEffect(() => {
    const box = canvas.current!.parentElement!.parentElement!;
    box.scrollLeft = 0.5 * box.scrollWidth - box.clientWidth / 2;
  }, [trees.length]);

  const place = (i: number) => ({ left: `${spots[i]!.x * 100}%`, top: `min(${spots[i]!.y * 100}% + 1rem, 100% - 2.125rem)`, maxWidth: `${125 / trees.length}%` });
  return (
    <div className="view grove" ref={box}>
      <div ref={picture} style={{ minWidth: `${trees.length * 6}rem` }}>
        <canvas ref={canvas} aria-hidden="true" />
        <Living detail={Math.min(zoomed, 1.5)} paint={(c, w, h, t, dt) => {
          if (surprise) drawSurprise(c, w, h, t, surprise, light);
          shy.frame(c, w, t);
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
            startled(shy, `${one.id} `, () => {
              companion(c, place, one.tree, one.stage, share, 1 / place.scale, t + i * 3.7);
              if (one.you && guest) guestBeside(c, place, guest, guestIn(dt), 1 / place.scale, t);
            });
          });
          dusk(c, w, h, light);
          air(c, w, h, t, sceneOf(tree, season), light);
          const target = places.current[burst?.to === undefined ? you : trees.findIndex((one) => one.id === burst.to)];
          if (target && burst && performance.now() - burst.at < BURST_MS && !calm()) {
            drawBurst(c, performance.now(), burst, { x: target.x / target.scale, y: target.y / target.scale }, (target.B / target.scale) * 1.1);
          }
        }} />
        {onVisit && trees.map((t, i) => (
          <button key={t.id} className={t.you ? "visit mine" : "visit"} aria-label={t.you ? "Your tree, see it up close" : `${t.name}'s tree, see it up close`}
            style={{ left: `${edges[i]! * 100}%`, width: `${(edges[i + 1]! - edges[i]!) * 100}%` }} onClick={() => onVisit(t)} />
        ))}
        {trees.map((t, i) => <span key={t.id} aria-hidden="true" className={t.you ? "you" : undefined} style={place(i)}>{t.name}</span>)}
      </div>
    </div>
  );
}
