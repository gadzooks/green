import { drawForest } from "@grow/art";
import { type Forest, type Landscape, MAX_STARTED } from "@grow/engine";
import { useEffect, useRef, useState } from "react";
import type { Client } from "./api.ts";
import { NameForm } from "./FamilyPage.tsx";
import { useLight } from "./Living.tsx";
import { Popup } from "./TreeExtras.tsx";
import { plural } from "./words.ts";

/** Whether someone may start one more forest. The server has the last word. */
export const canStart = (forest: Forest) => forest.forests.filter((one) => one.mine).length < MAX_STARTED;

interface Props {
  api: Client;
  forest: Forest;
  /** The landscape of each forest, in the same order. */
  scenes: Landscape[];
  /** Shows that forest, or the page with its people. */
  onSwitch: (id: number, to: "forest" | "family") => Promise<void>;
  /** Opens the page where invitations wait. */
  onInvitations: () => void;
  onClose: () => void;
}

/** Opens from the forest's sign: every forest you are in, the way to each one's people, and starting another. */
export function ForestList({ api, forest, scenes, onSwitch, onInvitations, onClose }: Props) {
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async (id: number, to: "forest" | "family") => {
    setBusy(true);
    await onSwitch(id, to);
  };
  const start = async (name: string) => {
    const result = await api.startForest(name);
    if (result.kind !== "ok") return setError(`Nothing changed. ${result.kind === "failed" ? result.message : "Your token no longer works"}.`);
    // Inviting someone comes next, and that is on its page.
    await onSwitch(result.data.id, "family");
  };
  const waiting = forest.invitations.length;

  return (
    <Popup title={starting ? "Start a forest" : "Your forests"} onClose={onClose}>
      {starting ? (
        <NameForm button="Start" note="For family, friends or anyone you like. Only the people in it see each other here." onSave={start} onClose={() => setStarting(false)} />
      ) : (
        <>
          {waiting > 0 && <button onClick={onInvitations}>See {plural(waiting, "invitation")}</button>}
          {forest.forests.length === 0 && <p>Family or friends can stand here too. Start a forest and invite them. You'll see everyone in it, and they'll see you.</p>}
          {forest.forests.length > 0 && (
            <ul className="forests">
              {forest.forests.map((one, i) => {
                const others = one.people.filter((person) => !person.invited).length;
                return (
                  <li key={one.id}>
                    <button className="secondary" disabled={busy} aria-current={one.id === forest.id || undefined} onClick={() => go(one.id, "forest")}>
                      <Scenery {...scenes[i]!} />
                      <span>{one.name}<small>{others === 0 ? "Only you" : `${others + 1} people`}</small></span>
                    </button>
                    <button className="quiet" disabled={busy} aria-label={`People in ${one.name}`} onClick={() => go(one.id, "family")}>People</button>
                  </li>
                );
              })}
            </ul>
          )}
          {canStart(forest)
            ? <button className={forest.forests.length > 0 ? "secondary" : undefined} disabled={busy} onClick={() => setStarting(true)}>Start a new forest</button>
            : <p className="note">You can start {MAX_STARTED} forests. To start another, delete one from its People page.</p>}
        </>
      )}
      <p role="alert">{error}</p>
    </Popup>
  );
}

/** A small look at a forest's landscape, to recognize it by. */
function Scenery({ tree, season }: Landscape) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const light = useLight();
  useEffect(() => void drawForest(canvas.current!, { tree, season, light, trees: [] }), [tree, season, light]);
  return <canvas ref={canvas} width="168" height="168" aria-hidden="true" />;
}
