import { AT, DAY_PARTS, type DayPart, leavesFor, sizeFor, stageName } from "@grow/art";
import { CONFIG, conditionFor, ENDLESS_TREE, type LeafGoal, type Season, stageFor, type TreeKind, type TreeState } from "@grow/engine";
import { useState } from "react";
import { FOLLOW_MS, Slider } from "./Slider.tsx";
import { Thumbnail, TreeCanvas } from "./TreeCanvas.tsx";
import { TreePicker } from "./TreePicker.tsx";
import { capital, leafSummary, LEAF_LABELS } from "./words.ts";

const GROW_UP_MS = 5000;
/** How far ahead to peek at a tree that never stops growing. */
const FAR = 240;

interface Props {
  real: Pick<TreeState, "growth" | "health" | "stage"> & { tree: TreeKind; season: Season };
  leafGoals: readonly LeafGoal[];
  problem: string | null;
  /** Saves the choice. Null when connected with a read token. */
  onPick: Parameters<typeof TreePicker>[0]["onPick"] | null;
  onBack: () => void;
}

/** Choose the tree, and try any size and leaf health. The sliders are never saved. */
export function LookScreen({ real, leafGoals, problem, onPick, onBack }: Props) {
  const { tree, season, stage } = real;
  const weighs = leafGoals.includes("weight");
  const endless = tree === ENDLESS_TREE;
  const most = Math.max(endless ? FAR : CONFIG.stages.at(-1)!, real.growth);
  const [trial, setTrial] = useState<{ growth: number; health: number; duration: number } | null>(null);
  const [part, setPart] = useState<DayPart>();
  const { growth, health } = trial ?? real;
  const name = `${stageName(tree, stageFor(growth))}, ${conditionFor(health)}`;
  const size = { growth: sizeFor(growth, tree), health: leavesFor(health) };

  const growUp = () => {
    setTrial({ growth: most, health: CONFIG.weight.goalHealth, duration: GROW_UP_MS });
    scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <main className="home">
      <section className="stage" aria-label="Your tree">
        <TreeCanvas tree={tree} season={season} {...size} workouts={Math.min(growth, real.growth)} hour={part && DAY_PARTS[part]} duration={trial?.duration ?? FOLLOW_MS} label={name} />
      </section>
      <div className="panel">
        <button className="quiet back" onClick={onBack}>Back</button>
        <header>
          <h1>{name}</h1>
          {problem && <p className="problem" role="status">{problem}.</p>}
        </header>

        {onPick && (
          <section>
            <h2>Kind and season</h2>
            <TreePicker tree={tree} season={season} {...size} onPick={onPick} />
            <p className="note">Switch whenever you like. Your progress stays.</p>
          </section>
        )}

        <section>
          <h2>Peek ahead</h2>
          <div className="measures">
            <Slider label="Workouts" min={0} max={most} value={growth} detail={String(growth)} onChange={(value) => setTrial({ growth: value, health, duration: FOLLOW_MS })} />
            {leafGoals.length > 0 && <Slider label={leafGoals.length === 1 && weighs ? LEAF_LABELS.weight : "Leaves"} kind="weight" min={weighs ? CONFIG.weight.minHealth : CONFIG.weight.startHealth} max={CONFIG.weight.goalHealth} value={health} detail={leafSummary(health, leafGoals)} onChange={(value) => setTrial({ growth, health: value, duration: FOLLOW_MS })} />}
            <div className="trial">
              <p className="note">{trial ? "Just a peek at the tree. What else arrives is a surprise." : "Drag to see how your tree could look."}</p>
              {trial && <button className="quiet" onClick={() => setTrial(null)}>Back to today</button>}
            </div>
          </div>
          <button className="secondary" onClick={growUp}>{endless ? "See it spread" : "See it fully grown"}</button>
        </section>

        <section>
          <h2>Time of day</h2>
          <p className="note">The light follows your clock. Tap to see the others.</p>
          <div className="seasons parts" role="group" aria-label="Time of day">
            {([undefined, ...Object.keys(DAY_PARTS)] as (DayPart | undefined)[]).map((name) => (
              <button key={name ?? "now"} aria-pressed={name === part} onClick={() => {
                setPart(name);
                scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
              }}>{name ? capital(name) : "Now"}</button>
            ))}
          </div>
        </section>

        <section>
          <h2>The way up</h2>
          <ol className="journey">
            {CONFIG.stages.map((workouts, i) => (
              <li key={workouts} className={i > stage ? "ahead" : undefined} aria-current={i === stage ? "step" : undefined}>
                <Thumbnail tree={tree} season={season} growth={AT[i]!} health={1} />
                <span>{stageName(tree, i)}</span>
                <small>{i === stage ? "You are here" : i < stage ? "Done" : `${workouts} workouts`}</small>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
