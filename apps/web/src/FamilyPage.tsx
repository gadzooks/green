import { stageName } from "@grow/art";
import { CONFIG, conditionFor, type Forest, type ForestTree } from "@grow/engine";
import { type FormEvent, useState } from "react";
import type { Client } from "./api.ts";
import { CheerButton, Heart } from "./Cheer.tsx";
import { cheerSummary, plural } from "./words.ts";

interface Props {
  api: Client;
  forest: Forest;
  /** Yours is up to date, even before the server has answered. */
  trees: ForestTree[];
  problem: string | null;
  onCheer: (id: number) => Promise<void>;
  onVisit: (tree: ForestTree) => void;
  onChanged: () => void;
}

/** Everyone in the forest as a list, who cheered for you, and what you share. */
export function FamilyPage({ api, forest, trees, problem, onCheer, onVisit, onChanged }: Props) {
  const [editing, setEditing] = useState(false);
  const joined = forest.sharing !== "none";
  return (
    <>
      {problem && <p className="problem" role="status">{problem}.</p>}
      {joined && forest.cheers.length > 0 && <p className="cheers"><Heart />{cheerSummary(forest.cheers)}</p>}
      <ul className="days">
        {trees.map((t) => (
          <li key={t.id}>
            <h2>{t.name}{t.you && joined && " (you)"}</h2>
            <span className="note">{plural(t.growth, "workout")}</span>
            <p>{stageName(t.tree, t.stage)}{t.health !== null && `, ${conditionFor(t.health)}`}</p>
            {t.planted.length > 0 && <p className="note">Planted for good: {t.planted.map((kind) => stageName(kind, CONFIG.stages.length - 1)).join(", ")}</p>}
            <div className="row">
              <button className="secondary" aria-label={t.you ? "Visit your tree" : `Visit ${t.name}'s tree`} onClick={() => onVisit(t)}>Visit</button>
              {!t.you && <CheerButton name={t.name} cheered={t.cheered} onCheer={() => onCheer(t.id)} />}
            </div>
          </li>
        ))}
      </ul>
      {joined && trees.length === 1 && <p>You're the first tree here. Others appear once they join from their own app.</p>}
      {/* The form is only on the page while open, because the app never updates itself over a form. */}
      {!editing && (joined
        ? <button className="secondary" onClick={() => setEditing(true)}>What you share</button>
        : (
          <>
            <p>Your family's trees can stand here too. You'll see everyone who joins, and they'll see you.</p>
            <button onClick={() => setEditing(true)}>Join the family forest</button>
          </>
        ))}
      {editing && (
        <SharingForm api={api} forest={forest} onClose={(saved) => {
          setEditing(false);
          if (saved) onChanged();
        }} />
      )}
    </>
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
