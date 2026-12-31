import { leavesFor, sizeFor, stageName, TREES } from "@grow/art";
import { CONFIG, type ForestTree, stageFor, TREE_KINDS, type TreeKind } from "@grow/engine";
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

interface Step {
  /** How many workouts your tree has. */
  workouts: number;
  /** One tree on its own. Without it, the forest shows. */
  tree?: TreeKind;
  /** Who cheers. */
  cheer?: string;
}
interface Chapter {
  /** For its button. */
  name: string;
  title: string;
  /** What a screen reader hears instead of the picture. */
  picture: string;
  /** How long each step stays. */
  ms: number;
  steps: Step[];
}
const GROWS: TreeKind = "oak";
const GROWN = CONFIG.stages.at(-1)!;
const FOREST_STEPS = [26, 38, 50];
const CHAPTERS: Chapter[] = [
  { name: "Growing", title: "Watch an oak grow", picture: "An oak growing from a seed in a meadow", ms: 2000, steps: CONFIG.stages.map((workouts) => ({ tree: GROWS, workouts })) },
  { name: "Kinds of tree", title: "Or choose another kind", picture: "Other kinds of tree, fully grown, each in its own landscape", ms: 2400, steps: TREE_KINDS.filter((kind) => kind !== GROWS).map((tree) => ({ tree, workouts: GROWN })) },
  { name: "Family forest", title: "Grow a forest together", picture: "Four trees growing together, each with a family member's name", ms: 2300, steps: FOREST_STEPS.map((workouts) => ({ workouts })) },
  { name: "Cheers", title: "They can cheer you on", picture: "Hearts rising around your tree in the family forest", ms: 3000, steps: ["Theo", "Maya"].map((cheer) => ({ workouts: FOREST_STEPS.at(-1)!, cheer })) },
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

/** What FitGrove does, playing by itself: a tree grows from a seed, the other kinds show how they end up, then a forest grows and gets cheers. */
export function Story() {
  const [still] = useState(calm);
  const [at, setAt] = useState(() => (still ? { ...first, step: CONFIG.stages.length - 1 } : first));
  const [playing, setPlaying] = useState(!still);
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(true);
  const { chapter, step, run } = at;
  const { title, picture, ms, steps } = CHAPTERS[chapter]!;
  const { workouts, tree, cheer } = steps[step]!;
  const last = step === steps.length - 1;
  const stay = tree === GROWS && last ? ms + REST_MS : ms;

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
  const burst = useMemo<Burst | null>(() => (cheer ? { kind: "cheer", at: performance.now() } : null), [cheer, run]);
  const trees = useMemo(() => family(workouts), [workouts]);
  const detail = tree && tree !== GROWS ? `${TREES[tree].name}, fully grown` : tree ? `${stageName(tree, stageFor(workouts))}, ${plural(workouts, "workout")}`
    : cheer ? `${cheer} cheered for you` : "Everyone has a tree of their own";

  return (
    <div className="story" ref={box}>
      <div className="stage">
        {tree ? (
          <div className="view" key={`${tree} ${run}`}>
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
