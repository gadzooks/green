import { drawForest, forestSpots, sizeFor, stageName } from "@grow/art";
import { conditionFor, type Season, type SettingsVersion, type TreeKind } from "@grow/engine";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { age } from "./age.ts";
import type { Client, Forest, ForestTree } from "./api.ts";
import { LogButtons } from "./LogButtons.tsx";
import { Menu, type Place } from "./Menu.tsx";
import type { Snapshot } from "./storage.ts";

/** Full leaves, for people who don't share theirs. */
const PRIVATE_HEALTH = 100;

interface Props {
  api: Client;
  snapshot: Snapshot;
  /** Null while loading. */
  settings: SettingsVersion | null;
  /** Null until it has loaded once. */
  forest: Forest | null;
  problem: string | null;
  news: string | null;
  onChanged: () => void;
  onOpen: (screen: Place | "tree") => void;
}

/** The first screen: everyone's trees, or just yours until you join the family forest. */
export function ForestScreen({ api, snapshot, settings, forest, problem, news, onChanged, onOpen }: Props) {
  const [editing, setEditing] = useState(false);
  // Your own tree is always the latest one, with its real leaves.
  const { stage, growth, health } = snapshot.tree;
  const { tree, season } = settings ?? snapshot.tree;
  const mine = { you: true, tree, season, stage, growth, health };
  const joined = forest !== null && forest.sharing !== "none";
  const trees: ForestTree[] = joined ? forest.trees.map((t) => (t.you ? { ...t, ...mine } : t)) : [{ id: 0, name: "Your tree", ...mine }];

  return (
    <main className="home">
      <section className="stage" aria-label="Forest">
        <Grove trees={trees} scene={{ tree, season }} onOpen={() => onOpen("tree")} />
        <Menu api={api} editable={settings !== null} onOpen={onOpen} />
        <p className="news" role="status">{news}</p>
      </section>
      <div className="panel">
        <h1>{joined ? "Family forest" : "Your forest"}</h1>
        {problem && <p className="problem" role="status">{problem}. Showing your tree from {age(snapshot.fetchedAt, Date.now())}.</p>}
        {settings && <LogButtons api={api} settings={settings} onSaved={onChanged} />}
        <ul className="days">
          {trees.map((t) => (
            <li key={t.id}>
              <h2>{t.name}{t.you && joined && " (you)"}</h2>
              <span className="note">{t.growth} {t.growth === 1 ? "workout" : "workouts"}</span>
              <p>{stageName(t.tree, t.stage)}{t.health !== null && `, ${conditionFor(t.health)}`}</p>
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
      <p className="note">Everyone in the forest sees your name, tree and number of workouts. Real leaves also hint at how your weight loss is going. Your weight, goals, calories and workout details are never shown.</p>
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
function Grove({ trees, scene: { tree, season }, onOpen }: {
  trees: ForestTree[];
  /** Your own tree sets the scenery. */
  scene: { tree: TreeKind; season: Season };
  onOpen: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // Compared as text, so an unchanged refresh doesn't draw everything again.
  const drawn = JSON.stringify(trees.map((t) => ({ tree: t.tree, growth: sizeFor(t.growth), health: (t.health ?? PRIVATE_HEALTH) / 100 })));
  useEffect(() => {
    const element = canvas.current!;
    const paint = () => {
      const scale = Math.min(devicePixelRatio || 1, 2);
      const [width, height] = [Math.round(element.clientWidth * scale), Math.round(element.clientHeight * scale)];
      if (!width || !height) return;
      Object.assign(element, { width, height });
      drawForest(element, { tree, season, trees: JSON.parse(drawn) });
    };
    const resized = new ResizeObserver(paint);
    resized.observe(element);
    return () => resized.disconnect();
  }, [drawn, tree, season]);

  const spots = forestSpots(trees.length);
  const place = (i: number) => ({ left: `${spots[i]!.x * 100}%`, top: `${spots[i]!.y * 100}%`, maxWidth: `${125 / trees.length}%` });
  return (
    <div className="grove">
      <div style={{ minWidth: `${trees.length * 6}rem` }}>
        <canvas ref={canvas} aria-hidden="true" />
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
