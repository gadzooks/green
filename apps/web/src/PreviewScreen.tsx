import { sizeFor, stageName } from "@grow/art";
import { CONFIG, conditionFor, type Season, stageFor, type TreeKind, type TreeState } from "@grow/engine";
import { useState } from "react";
import { TreeCanvas } from "./TreeCanvas.tsx";
import { TreePicker } from "./TreePicker.tsx";
import { leafSummary } from "./words.ts";

/** Short enough to follow a finger on a slider. */
const FOLLOW_MS = 250;

interface Props {
  /** Where the sliders start: the real tree. */
  start: Pick<TreeState, "growth" | "health"> & { tree: TreeKind; season: Season };
  onBack: () => void;
}

/** Sliders for seeing any size and leaf health. Nothing here is saved. */
export function PreviewScreen({ start, onBack }: Props) {
  const most = CONFIG.stages.at(-1)!;
  const real = { ...start, growth: Math.min(start.growth, most) };
  const [look, setLook] = useState(real);
  const { tree, season, growth, health } = look;
  const name = `${stageName(tree, stageFor(growth))}, ${conditionFor(health)}`;

  return (
    <main className="home">
      <section className="stage" aria-label="Preview">
        <TreeCanvas tree={tree} season={season} growth={sizeFor(growth)} health={health / 100} duration={FOLLOW_MS} label={`Preview: ${name}`} />
      </section>
      <div className="panel">
        <header>
          <h1>{name}</h1>
          <p>Just a preview. Your real tree won't change.</p>
        </header>
        <div className="measures">
          <Slider label="Workouts" min={0} max={most} value={growth} detail={String(growth)} onChange={(value) => setLook({ ...look, growth: value })} />
          <Slider label="Weight loss" kind="weight" min={CONFIG.weight.minHealth} max={CONFIG.weight.goalHealth} value={health} detail={leafSummary(health)} onChange={(value) => setLook({ ...look, health: value })} />
        </div>
        <TreePicker tree={tree} season={season} onPick={(choice) => setLook({ ...look, ...choice })} />
        <nav>
          <button className="quiet" onClick={onBack}>Back to settings</button>
          <button className="quiet" onClick={() => setLook(real)}>Reset to my tree</button>
        </nav>
      </div>
    </main>
  );
}

interface SliderProps {
  label: string;
  min: number;
  max: number;
  value: number;
  detail: string;
  kind?: "weight";
  onChange: (value: number) => void;
}

function Slider({ label, min, max, value, detail, kind, onChange }: SliderProps) {
  return (
    <label className="measure">
      <span>{label}</span>
      <span>{detail}</span>
      <input type="range" className={kind} aria-label={label} aria-valuetext={detail} min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
