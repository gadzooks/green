import { useCallback, useEffect, useState, type FormEvent } from "react";
import { type Client, inviteLink, type Person } from "./api.ts";

/** Owner only: invite people, and replace codes for those who lost access. */
export function People({ api }: { api: Client }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [invite, setInvite] = useState<{ code: string; name: string } | null>(null);
  const [removing, setRemoving] = useState<Person | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await api.people();
    if (result.kind === "ok") setPeople(result.data.people);
  }, [api]);
  useEffect(() => void load(), [load]);

  const create = async (who: Parameters<Client["invite"]>[0]) => {
    const result = await api.invite(who);
    setCopied(false);
    setInvite(result.kind === "ok" ? result.data : null);
    setError(result.kind === "ok" ? null : result.kind === "failed" ? result.message : "Only the owner can invite people");
  };

  const remove = async (person: Person) => {
    const result = await api.removePerson(person);
    setRemoving(null);
    setError(result.kind === "ok" ? null : result.kind === "failed" ? result.message : "Only the owner can remove people");
    load();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    create({ name: String(new FormData(form).get("name")) });
    form.reset();
  };

  const message = invite && `Grow a tree with me on FitGrove! Open this link to join: ${inviteLink(location.origin, invite.code)}`;

  const send = async (text: string) => {
    if (navigator.share) return navigator.share({ text }).catch(() => {}); // Closing the share sheet also rejects.
    await navigator.clipboard.writeText(text);
    setCopied(true);
  };

  return (
    <>
      <p>Everyone you invite grows their own tree in the family forest. To see them, join it yourself from the first screen.</p>
      <form onSubmit={submit}>
        <label>Name<input name="name" maxLength={40} autoComplete="off" required /></label>
        <button className="secondary">Create invitation</button>
      </form>
      <p role="alert">{error}</p>
      {invite && message && (
        <div className="invite" role="status">
          <p>Send {invite.name} this invitation. The link joins for them. It works once, within 2 days, and won't be shown again.</p>
          <output>{invite.code}</output>
          <button onClick={() => send(message)}>
            {copied ? "Copied" : "Send invitation"}
          </button>
        </div>
      )}
      {people.length > 0 && (
        <ul>
          {people.map((person) => (
            <li className="entry" key={person.id}>
              <span>{person.name}</span>
              <button className="quiet" onClick={() => create({ personId: person.id })}>Replace lost access</button>
              <button className="quiet" aria-label={`Remove ${person.name}`} onClick={() => setRemoving(person)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      {removing && (
        <div className="invite" role="alertdialog" aria-label={`Remove ${removing.name}`}>
          <p>Remove {removing.name}? This deletes their trees and everything they logged, for good.</p>
          <div className="row">
            <button className="secondary" onClick={() => setRemoving(null)}>Keep them</button>
            <button onClick={() => remove(removing)}>Delete for good</button>
          </div>
        </div>
      )}
    </>
  );
}
