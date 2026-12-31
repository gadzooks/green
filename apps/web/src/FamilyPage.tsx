import { stageName } from "@grow/art";
import { CONFIG, conditionFor, type Forest, type ForestInvitation, type ForestTree } from "@grow/engine";
import { type FormEvent, useState } from "react";
import type { Client, Result } from "./api.ts";
import { CheerButton, Heart } from "./Cheer.tsx";
import { type Invite, SendInvitation } from "./SendInvitation.tsx";
import { cheerSummary, listed, plural } from "./words.ts";

interface Props {
  api: Client;
  forest: Forest;
  /** Yours is up to date, even before the server has answered. */
  trees: ForestTree[];
  problem: string | null;
  onCheer: (id: number) => Promise<void>;
  onVisit: (tree: ForestTree) => void;
  /** Shows another of your forests, on the first screen or here. */
  onSwitch: (id: number, stay?: boolean) => void;
  onChanged: () => void;
}

/** What is open below the list. Forms are only on the page while open, because the app never updates itself over a form. */
type Open = null | "share" | "invite" | "start" | "rename" | { join: ForestInvitation } | { remove: ForestTree };

const why = (result: Exclude<Result<unknown>, { kind: "ok" }>) => (result.kind === "failed" ? result.message : "Your token no longer works");

/** Your forests, the people in this one, who cheered for you, and what you share. */
export function FamilyPage({ api, forest, trees, problem, onCheer, onVisit, onSwitch, onChanged }: Props) {
  const [open, setOpen] = useState<Open>(null);
  const [error, setError] = useState<string | null>(null);
  const { id, title } = forest;
  const joined = id !== null;
  const show = (next: Open) => {
    setError(null);
    setOpen(next);
  };
  /** Closes the form and refreshes, or says why nothing changed. */
  const act = async (work: Promise<Result<unknown>>) => {
    const result = await work;
    if (result.kind !== "ok") return setError(`Nothing changed. ${why(result)}.`);
    show(null);
    onChanged();
  };
  const start = async (name: string) => {
    const result = await api.startForest(name);
    if (result.kind !== "ok") return setError(`Nothing changed. ${why(result)}.`);
    show(null);
    // Stay here, because inviting someone comes next.
    onSwitch(result.data.id, true);
  };

  return (
    <>
      {problem && <p className="problem" role="status">{problem}.</p>}
      {open === null && forest.invitations.map((invitation) => (
        <section className="invite" key={invitation.id} aria-label={`Invitation to ${invitation.name}`}>
          <h2>You're invited to {invitation.name}</h2>
          <p>{invitation.from ? `${invitation.from} invited you. ` : ""}{invitation.people.length > 0 && `Already there: ${listed(invitation.people)}.`}</p>
          <div className="row">
            <button className="secondary" onClick={() => act(api.leaveForest(invitation.id))}>No thanks</button>
            <button onClick={() => show({ join: invitation })}>Join</button>
          </div>
        </section>
      ))}
      {open === null && forest.forests.length > 1 && (
        <nav className="forests" aria-label="Your forests">
          {forest.forests.map((one) => <button key={one.id} className="secondary" aria-current={one.id === id || undefined} onClick={() => onSwitch(one.id)}>{one.name}</button>)}
        </nav>
      )}
      {open === null && (
        <>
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
                {forest.mine && !t.you && <button className="quiet" aria-label={`Remove ${t.name}`} onClick={() => show({ remove: t })}>Remove</button>}
              </li>
            ))}
          </ul>
          {!joined && <p>Family or friends can stand here too. Start a forest and invite them. You'll see everyone in it, and they'll see you.</p>}
          {joined && <button onClick={() => show("invite")}>Invite someone</button>}
          {joined && <button className="secondary" onClick={() => show("share")}>What you share</button>}
          <button className={joined ? "secondary" : undefined} onClick={() => show("start")}>{joined ? "Start another forest" : "Start a forest"}</button>
          {forest.mine && <button className="quiet" onClick={() => show("rename")}>Rename this forest</button>}
        </>
      )}
      <p role="alert">{error}</p>
      {open === "invite" && <InvitePeople api={api} forest={forest} onChanged={onChanged} onClose={() => show(null)} />}
      {open === "start" && <NameForm title="Start a forest" button="Start" note="For family, friends or anyone you like. Only the people in it see each other here." onSave={start} onClose={() => show(null)} />}
      {open === "rename" && <NameForm title="Rename this forest" button="Save" name={title!} onSave={(name) => act(api.renameForest(id!, name))} onClose={() => show(null)} />}
      {open === "share" && <SharingForm forest={title!} name={forest.name} leaves={forest.sharing === "leaves"} onClose={() => show(null)}
        onSave={(name, sharing) => act(api.saveForest(id!, name, sharing))} onLeave={() => act(api.leaveForest(id!))} />}
      {open !== null && typeof open === "object" && "join" in open && <SharingForm forest={open.join.name} name={forest.name} leaves={false} onClose={() => show(null)}
        onSave={async (name, sharing) => {
          const result = await api.saveForest(open.join.id, name, sharing);
          if (result.kind !== "ok") return setError(`Nothing changed. ${why(result)}.`);
          onSwitch(open.join.id);
        }} />}
      {open !== null && typeof open === "object" && "remove" in open && (
        <div className="invite" role="alertdialog" aria-label={`Remove ${open.remove.name}`}>
          <p>Remove {open.remove.name} from {title}? They keep their tree and their other forests.</p>
          <div className="row">
            <button className="secondary" onClick={() => show(null)}>Keep them</button>
            <button onClick={() => act(api.removeMember(id!, open.remove))}>Remove</button>
          </div>
        </div>
      )}
    </>
  );
}

/** People from your other forests get an invitation in the app. Anyone else gets a link. */
function InvitePeople({ api, forest, onChanged, onClose }: { api: Client; forest: Forest; onChanged: () => void; onClose: () => void }) {
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const forestId = forest.id!;
  const ask = async (personId: number) => {
    const result = await api.inviteMember(forestId, personId);
    setError(result.kind === "ok" ? null : `Not invited. ${why(result)}.`);
    onChanged();
  };
  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await api.invite({ name: String(new FormData(form).get("name")), forestId });
    setInvite(result.kind === "ok" ? result.data : null);
    setError(result.kind === "ok" ? null : `Not invited. ${why(result)}.`);
    form.reset();
  };
  return (
    <>
      <h2>Invite to {forest.title}</h2>
      {forest.known.length > 0 && (
        <>
          <p>From your other forests. They choose whether to join.</p>
          <ul>
            {forest.known.map((person) => (
              <li className="entry" key={person.id}>
                <span>{person.name}</span>
                <button className="secondary" disabled={person.invited} aria-label={person.invited ? `${person.name} is invited` : `Invite ${person.name}`} onClick={() => ask(person.id)}>{person.invited ? "Invited" : "Invite"}</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <form onSubmit={create}>
        <label>{forest.known.length > 0 ? "Or someone else's name" : "Their name"}<input name="name" maxLength={40} autoComplete="off" required /></label>
        <button className="secondary">Create invitation</button>
      </form>
      <p role="alert">{error}</p>
      {invite && <SendInvitation key={invite.code} invite={invite} />}
      <p className="note">Everyone in {forest.title} will see each other's name, tree and number of workouts.</p>
      <button className="quiet" onClick={onClose}>Done</button>
    </>
  );
}

function NameForm({ title, button, name, note, onSave, onClose }: { title: string; button: string; name?: string; note?: string; onSave: (name: string) => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    await onSave(String(new FormData(event.currentTarget).get("name")));
    setBusy(false);
  };
  return (
    <form onSubmit={submit}>
      <h2>{title}</h2>
      <label>Forest name<input name="name" maxLength={40} defaultValue={name} placeholder="Friends" autoComplete="off" required /></label>
      {note && <p className="note">{note}</p>}
      <div className="row">
        <button type="button" className="secondary" onClick={onClose}>Cancel</button>
        <button disabled={busy}>{button}</button>
      </div>
    </form>
  );
}

/** Joins a forest, or changes what you share in one you are in. */
function SharingForm({ forest, name, leaves, onSave, onLeave, onClose }: {
  forest: string;
  name: string;
  leaves: boolean;
  onSave: (name: string, sharing: "growth" | "leaves") => Promise<void>;
  /** Only for a forest you are in. */
  onLeave?: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const run = async (work: Promise<void>) => {
    setBusy(true);
    await work;
    setBusy(false);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run(onSave(String(form.get("name")), form.get("leaves") ? "leaves" : "growth"));
  };

  return (
    <form onSubmit={submit}>
      <h2>{onLeave ? `What you share in ${forest}` : `Join ${forest}`}</h2>
      <label>Your name, in all your forests<input name="name" maxLength={40} defaultValue={name} autoComplete="given-name" required /></label>
      <label className="check"><input type="checkbox" name="leaves" defaultChecked={leaves} />Show my real leaves here</label>
      <p className="note">Everyone in {forest} sees your name, tree and number of workouts, and anyone they invite will too. Real leaves also hint at how your weight, water or steps goal is going. The numbers, your goals, calories and workout details are never shown. People can cheer for each other, and only the person cheered sees it.</p>
      <div className="row">
        <button type="button" className="secondary" onClick={onClose}>Cancel</button>
        <button disabled={busy}>{onLeave ? "Save" : "Join"}</button>
      </div>
      {onLeave && <button type="button" className="quiet back" disabled={busy} onClick={() => run(onLeave())}>Leave {forest}</button>}
    </form>
  );
}
