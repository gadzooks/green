import { leavesFor, sizeFor, stageName } from "@grow/art";
import { CONFIG, type ForestTree, stageFor, type TreeKind } from "@grow/engine";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Burst } from "./effects.ts";
import { Grove } from "./ForestScreen.tsx";
import { calm } from "./Living.tsx";
import { TreeCanvas } from "./TreeCanvas.tsx";
import { plural } from "./words.ts";

/** Workouts that bring a few flowers and the first gifts. The rest stays a surprise for people who join. */
const REVEALED = 3;
/** Afternoon, so the pictures are bright whenever someone visits. */
const HOUR = 15.75;
/** A little shorter than a step, so the tree rests before it grows again. */
const GROW_MS = 1500;
/** Time to look at a tree once it has grown. */
const REST_MS = 1400;
const FULL = 100;

interface Chapter {
  /** For its button. */
  name: string;
  title: string;
  /** What a screen reader hears instead of the picture. */
  picture: string;
  /** How long each step stays. */
  ms: number;
  /** One tree, growing from step to step. Without it, the forest shows. */
  tree?: TreeKind;
  /** How many workouts your tree has at each step. */
  steps: number[];
  /** Who cheers at each step. */
  cheers?: string[];
}
const EVERY_STAGE = CONFIG.stages.slice(0, -1);
const SOME_STAGES = EVERY_STAGE.filter((_, i) => i % 2 === 0 || i === EVERY_STAGE.length - 1);
const FOREST_STEPS = [26, 38, 50];
const CHAPTERS: Chapter[] = [
  { name: "Oak", title: "Grow an oak", picture: "An oak growing from a seed in a meadow", ms: 1800, tree: "oak", steps: EVERY_STAGE },
  { name: "Rainforest tree", title: "Or a rainforest tree", picture: "A rainforest tree growing from a seed by a river", ms: 1700, tree: "rainforest", steps: SOME_STAGES },
  { name: "Cypress", title: "Or a cypress", picture: "A cypress growing from a seed above the sea", ms: 1700, tree: "cypress", steps: SOME_STAGES },
  { name: "Family forest", title: "Grow a forest together", picture: "Four trees growing together, each with a family member's name", ms: 2300, steps: FOREST_STEPS },
  { name: "Cheers", title: "They can cheer you on", picture: "Hearts rising around your tree in the family forest", ms: 3000, steps: [50, 50], cheers: ["Theo", "Maya"] },
];

/** Your family at each step of the forest. The stage only decides which animals show, so it stops where the surprises start. */
const family = (yours: number): ForestTree[] => {
  const share = yours / FOREST_STEPS.at(-1)!;
  return ([["You", "oak", yours], ["Maya", "cypress", 34], ["Theo", "sequoia", 45], ["Priya", "rainforest", 20]] as [string, TreeKind, number][]).map(([name, tree, most], id) => {
    const growth = id === 0 ? most : Math.round(most * share);
    return { id, name, you: id === 0, tree, season: "home", stage: stageFor(Math.min(growth, REVEALED)), growth, health: null, planted: [], cheered: false };
  });
};

const first = { chapter: 0, step: 0, run: 0 };

/** What FitGrove does, playing by itself: trees grow from seeds, then stand together, then get a cheer. */
export function Story() {
  const [still] = useState(calm);
  const [at, setAt] = useState(() => (still ? { ...first, step: EVERY_STAGE.length - 1 } : first));
  const [playing, setPlaying] = useState(!still);
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(true);
  const { chapter, step, run } = at;
  const { name, title, picture, ms, tree, steps, cheers } = CHAPTERS[chapter]!;
  const workouts = steps[step]!;
  const last = step === steps.length - 1;
  const stay = tree && last ? ms + REST_MS : ms;

  // It waits while nobody can see it.
  useEffect(() => {
    let inView = true;
    const update = () => setSeen(inView && document.visibilityState === "visible");
    const watcher = new IntersectionObserver(([entry]) => {
      inView = entry!.isIntersecting;
      update();
    });
    watcher.observe(box.current!);
    document.addEventListener("visibilitychange", update);
    return () => {
      watcher.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  useEffect(() => {
    if (!playing || !seen) return;
    const timer = setTimeout(() => setAt(last ? { chapter: (chapter + 1) % CHAPTERS.length, step: 0, run } : { chapter, step: step + 1, run }), stay);
    return () => clearTimeout(timer);
  }, [playing, seen, chapter, step, run, last, stay]);

  const show = (next: number) => {
    // Without motion, the end of a chapter shows the most.
    setAt({ chapter: next, step: still ? CHAPTERS[next]!.steps.length - 1 : 0, run: run + 1 });
    setPlaying(!still);
  };
  const cheer = cheers?.[step];
  const burst = useMemo<Burst | null>(() => (cheer ? { kind: "cheer", at: performance.now() } : null), [cheer, run]);
  const trees = useMemo(() => family(workouts), [workouts]);
  const detail = tree ? `${stageName(tree, stageFor(workouts))}, ${plural(workouts, "workout")}`
    : cheer ? `${cheer} cheered for you` : "Everyone has a tree of their own";

  return (
    <div className="story" ref={box}>
      <div className="stage">
        {tree ? (
          <div className="view" key={`${name} ${run}`}>
            <TreeCanvas tree={tree} season="home" growth={sizeFor(workouts, tree)} health={leavesFor(FULL)} workouts={Math.min(workouts, REVEALED)} duration={GROW_MS} hour={HOUR} label={picture} />
          </div>
        ) : (
          <div role="img" aria-label={picture}>
            <Grove trees={trees} scene={{ tree: "oak", season: "home" }} hour={HOUR} burst={burst} wrapped />
          </div>
        )}
      </div>
      <div className="telling">
        <p><strong>{title}</strong><span>{detail}</span></p>
        <div className="chapters" role="group" aria-label="Parts of the story">
          {CHAPTERS.map((one, i) => {
            const share = i < chapter ? 1 : i > chapter ? 0 : (step + 1) / steps.length;
            return (
              <button key={one.name} aria-label={one.name} aria-current={i === chapter} onClick={() => show(i)}>
                <span><i style={{ scale: `${share} 1`, transitionDuration: i === chapter && playing ? `${stay}ms` : "0s" }} /></span>
              </button>
            );
          })}
          {!still && (
            <button className="playing" aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying(!playing)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={playing ? "M7 5h3.500v14H7ZM13.500 5H17v14h-3.500Z" : "M8 4.500 19 12 8 19.500Z"} /></svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
