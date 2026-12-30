import { drawForest, forestSpots, sizeFor, stageName } from "@grow/art";
import { conditionFor, type Season, type TreeKind } from "@grow/engine";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Client, Forest, ForestTree } from "./api.ts";

/** Full leaves, for people who don't share theirs. */
const PRIVATE_HEALTH = 100;

interface Props {
  api: Client;
  /** Your own tree sets the scenery. */
  scene: { tree: TreeKind; season: Season };
  onBack: () => void;
}

export function ForestScreen({ api, scene, onBack }: Props) {
  const [forest, setForest] = useState<Forest | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await api.forest();
    if (result.kind === "ok") setForest(result.data);
    setProblem(result.kind === "ok" ? null : result.kind === "failed" ? result.message : "Your token no longer works");
  }, [api]);
  useEffect(() => void load(), [load]);

  const save = async (name: string, sharing: Forest["sharing"]) => {
    const result = await api.saveForest(name, sharing);
    if (result.kind === "ok") return load();
    setProblem(`Not saved. ${result.kind === "failed" ? result.message : "Your token no longer works"}`);
  };

  const joined = forest !== null && forest.sharing !== "none";
  return (
    <main className={joined ? "home" : "page"}>
      {joined && <Grove trees={forest.trees} scene={scene} />}
      <div className={joined ? "panel" : "invite"}>
        <button className="quiet back" onClick={onBack}>Back to your tree</button>
        <h1>Family forest</h1>
        <p role={problem ? "alert" : "status"}>{problem ?? (forest ? null : "Loading")}</p>
        {joined && (
          <>
            <ul className="days">
              {forest.trees.map((tree) => (
                <li key={tree.id}>
                  <h2>{tree.name}{tree.you && " (you)"}</h2>
                  <span className="note">{tree.growth} {tree.growth === 1 ? "workout" : "workouts"}</span>
                  <p>{stageName(tree.tree, tree.stage)}{tree.health !== null && `, ${conditionFor(tree.health)}`}</p>
                </li>
              ))}
            </ul>
            {forest.trees.length === 1 && <p>You're the first tree here. Others appear once they join from their own app.</p>}
          </>
        )}
        {forest && !joined && (
          <>
            <p>Your trees can stand together, so you can cheer each other on. You'll see everyone who joins, and they'll see you.</p>
            <SharingForm forest={forest} onSave={save} />
          </>
        )}
        {joined && (
          <details>
            <summary>What you share</summary>
            <SharingForm forest={forest} onSave={save} />
            <button className="quiet" onClick={() => save(forest.name, "none")}>Leave the forest</button>
          </details>
        )}
      </div>
    </main>
  );
}

function SharingForm({ forest, onSave }: { forest: Forest; onSave: (name: string, sharing: Forest["sharing"]) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    await onSave(String(form.get("name")), form.get("leaves") ? "leaves" : "growth");
    setBusy(false);
  };
  return (
    <form onSubmit={submit}>
      <label>Your name in the forest<input name="name" maxLength={40} defaultValue={forest.name} autoComplete="given-name" required /></label>
      <label className="check"><input type="checkbox" name="leaves" defaultChecked={forest.sharing === "leaves"} />Show my real leaves too</label>
      <p className="note">Everyone in the forest sees your name, tree and number of workouts. Real leaves also hint at how your weight loss is going. Your weight, goals, calories and workout details are never shown.</p>
      <button disabled={busy}>{forest.sharing === "none" ? "Join the forest" : "Save"}</button>
    </form>
  );
}

/** Everyone's trees in one landscape. It scrolls sideways when the family outgrows the screen. */
function Grove({ trees, scene: { tree, season } }: { trees: ForestTree[]; scene: Props["scene"] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current!;
    const paint = () => {
      const scale = Math.min(devicePixelRatio || 1, 2);
      const [width, height] = [Math.round(element.clientWidth * scale), Math.round(element.clientHeight * scale)];
      if (!width || !height) return;
      Object.assign(element, { width, height });
      drawForest(element, {
        tree,
        season,
        trees: trees.map((t) => ({ tree: t.tree, growth: sizeFor(t.growth), health: (t.health ?? PRIVATE_HEALTH) / 100 })),
      });
    };
    const resized = new ResizeObserver(paint);
    resized.observe(element);
    return () => resized.disconnect();
  }, [trees, tree, season]);

  const spots = forestSpots(trees.length);
  return (
    <section className="stage grove" aria-label="Everyone's trees" tabIndex={0}>
      <div style={{ minWidth: `${trees.length * 6}rem` }}>
        <canvas ref={canvas} aria-hidden="true" />
        {/* The list below says the same to screen readers. */}
        {trees.map((t, i) => (
          <span key={t.id} aria-hidden="true" style={{ left: `${spots[i]!.x * 100}%`, top: `${spots[i]!.y * 100}%`, maxWidth: `${125 / trees.length}%` }}>{t.name}</span>
        ))}
      </div>
    </section>
  );
}
