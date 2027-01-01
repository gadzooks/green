import type { Forest, ForestTree } from "@grow/engine";
import { type FormEvent, useState } from "react";
import type { Client, Result } from "./api.ts";
import { canStart } from "./ForestList.tsx";
import { Popup } from "./TreeExtras.tsx";

interface Props {
  api: Client;
  friend: ForestTree;
  forest: Forest;
  onChanged: () => void;
  onClose: () => void;
}

/** Invites someone you already stand beside to another of your forests, or to a new one. They choose whether to join. */
export function InviteFriend({ api, friend, forest, onChanged, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const others = forest.forests.filter((one) => one.id !== forest.id);

  const run = async (work: () => Promise<Result<unknown>>) => {
    setBusy(true);
    const result = await work();
    setBusy(false);
    setError(result.kind === "ok" ? null : `Not invited. ${result.kind === "failed" ? result.message : "Your token no longer works"}.`);
    onChanged();
    return result.kind === "ok";
  };
  const start = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name"));
    const done = await run(async () => {
      const made = await api.startForest(name);
      return made.kind === "ok" ? api.inviteMember(made.data.id, friend.id) : made;
    });
    if (done) form.reset();
  };

  return (
    <Popup title={`Invite ${friend.name}`} onClose={onClose}>
      {others.length > 0 && (
        <ul>
          {others.map((one) => {
            const there = one.people.find((person) => person.id === friend.id);
            const state = there && (there.invited ? "Invited" : "Already in");
            return (
              <li className="entry" key={one.id}>
                <span>{one.name}</span>
                {state ? <small>{state}</small> : <button className="secondary" disabled={busy} aria-label={`Invite to ${one.name}`} onClick={() => run(() => api.inviteMember(one.id, friend.id))}>Invite</button>}
              </li>
            );
          })}
        </ul>
      )}
      {canStart(forest) && <form onSubmit={start}>
        <label>{others.length > 0 ? "Or start a new forest" : "Start a new forest together"}<input name="name" maxLength={40} placeholder="Forest name" autoComplete="off" required /></label>
        <button className="secondary" disabled={busy}>Start and invite {friend.name}</button>
      </form>}
      <p className="note">{friend.name} chooses whether to join. Everyone in a forest sees each other's name, tree and number of workouts.</p>
      <p role="alert">{error}</p>
    </Popup>
  );
}
