import { CONFIG } from "@grow/engine";
import type { ReactNode } from "react";
import { age } from "./age.ts";
import type { Snapshot } from "./storage.ts";

interface Props {
  snapshot: Snapshot;
  problem: string | null;
  children?: ReactNode;
}

export function TreeView({ snapshot, problem, children }: Props) {
  const { stage, cond, health, growth, next } = snapshot.tree;
  const name = CONFIG.stages[stage]?.name ?? `stage ${stage}`;
  const nextName = CONFIG.stages[stage + 1]?.name;

  return (
    <main className="plot">
      <div className="sky">
        <img src={`/art/${stage}-${cond}.png`} alt="" width="512" height="512" />
      </div>
      <section className="soil">
        <h1>{name}, {cond}</h1>
        <Measure label="Growth" value={growth} max={next ?? growth}
          detail={next === null ? `${growth}, fully grown` : `${growth} of ${next} to ${nextName}`} />
        <Measure label="Health" value={health} max={100} detail={`${health} of 100`} />
        {problem && (
          <p role="status">{problem}. Showing your tree from {age(snapshot.fetchedAt, Date.now())}.</p>
        )}
        {children}
      </section>
    </main>
  );
}

function Measure({ label, value, max, detail }: { label: string; value: number; max: number; detail: string }) {
  return (
    <div className="measure">
      <span>{label}</span>
      <span>{detail}</span>
      <progress aria-label={label} value={value} max={max} />
    </div>
  );
}
