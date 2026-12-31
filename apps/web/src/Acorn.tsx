import { CONFIG, type Progress, type SettingsVersion, type TreeState, untilReward } from "@grow/engine";
import { useState } from "react";
import type { Client } from "./api.ts";
import { CaloriesButton, type Logged } from "./LogButtons.tsx";
import type { Place } from "./Menu.tsx";
import { NextUp } from "./NextUp.tsx";
import { Popup } from "./TreeExtras.tsx";
import { dailySummary, LEAF_LABELS, nextStep, RESTING, weightSummary } from "./words.ts";

interface Props {
  api: Client;
  /** With the chosen kind of tree. */
  tree: TreeState;
  /** Null while loading, or with a read token. */
  settings: SettingsVersion | null;
  progress: Progress | null;
  onLogged: (what: Logged) => void;
  onOpen: (place: Place) => void;
}

/** What the tree needs next, with a floating acorn that fills up on the way there and holds the goals. */
export function NextStep(props: Props) {
  const { tree, progress } = props;
  const [open, setOpen] = useState(false);
  const from = CONFIG.stages[tree.stage] ?? 0;
  const share = tree.next === null ? 1 : (tree.growth - from) / (tree.next - from);
  // Even an empty one shows a little, so it reads as something that fills.
  const level = 57 - (0.24 + 0.76 * share) * 33;
  return (
    <div className="lead">
      <p>{progress?.resting ? RESTING : nextStep(tree)}</p>
      <button className={untilReward(tree.growth) === 1 ? "acorn ready" : "acorn"} aria-haspopup="dialog" aria-label="Your goals" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <clipPath id="acorn-nut"><path d="M13 25C11 41 19 51 28 54.500Q32 60 36 54.500C45 51 53 41 51 25Z" /></clipPath>
          <g clipPath="url(#acorn-nut)">
            <rect className="nut" x="10" y="20" width="44" height="40" />
            <rect className="full" x="10" y={level} width="44" height="40" />
            <path className="shade" d="M44 24C46 38 40 50 30 57L56 60V24Z" />
            <path className="gleam" d="M20 33C20 38 21.500 41 23.500 44" />
          </g>
          <path className="cap" d="M8 26C7 14 19 9 32 9S57 14 56 26C48 31.500 16 31.500 8 26Z" />
          <path className="scales" d="M12 20q5 4 10 0q5 4 10 0q5 4 10 0q5 4 10 0M17 14q5 3.500 10 0q5 3.500 10 0q5 3.500 10 0M11 25.500q5 4 10.500 1.500q5 3.500 10.500 0q5 3.500 10.500 0q5.500 2 10.500 -1.500" />
          <path className="leaf" d="M35 7C40 0 50 0 56 5C51 11 42 12 35 7Z" />
          <path className="stem" d="M32 11C32 7 34 5 37 4" />
        </svg>
      </button>
      {open && <GoalsPopup {...props} onClose={() => setOpen(false)} />}
    </div>
  );
}

function GoalsPopup({ api, tree, settings, progress, onLogged, onOpen, onClose }: Props & { onClose: () => void }) {
  const { growth, next } = tree;
  const leaves = settings && progress ? [
    ...(progress.weight ? [{ goal: "weight" as const, ...weightSummary(progress.weight, settings.units) }] : []),
    ...progress.daily.map((daily) => ({ goal: daily.kind, ...dailySummary(daily, settings.units) })),
  ] : [];
  return (
    <Popup title="Your goals" onClose={onClose}>
      <div className="measures">
        <Measure label="Workouts" detail={next === null ? `${growth}` : `${growth} of ${next}`} value={growth} max={next ?? growth} />
        {progress && <Week {...progress.week} />}
        {leaves.map(({ goal, ...measure }) => <Measure key={goal} label={LEAF_LABELS[goal]} kind="weight" {...measure} />)}
      </div>
      <NextUp growth={growth} />
      {settings && (
        <div className="row">
          <CaloriesButton api={api} settings={settings} onSaved={onLogged} />
          <button className="secondary" onClick={() => onOpen("goals")}>Change goals</button>
        </div>
      )}
    </Popup>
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
