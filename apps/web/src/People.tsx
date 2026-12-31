import { useCallback, useEffect, useState } from "react";
import type { Client, Person } from "./api.ts";
import { type Invite, SendInvitation } from "./SendInvitation.tsx";

/** Owner only: everyone on this server, with a new code for those who lost access. Inviting is on the forest page. */
export function People({ api }: { api: Client }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [removing, setRemoving] = useState<Person | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await api.people();
    if (result.kind === "ok") setPeople(result.data.people);
  }, [api]);
  useEffect(() => void load(), [load]);

  const replace = async (personId: number) => {
    const result = await api.invite({ personId });
    setInvite(result.kind === "ok" ? result.data : null);
    setError(result.kind === "ok" ? null : result.kind === "failed" ? result.message : "Only the owner can replace access");
  };

  const remove = async (person: Person) => {
    const result = await api.removePerson(person);
    setRemoving(null);
    setError(result.kind === "ok" ? null : result.kind === "failed" ? result.message : "Only the owner can remove people");
    load();
  };

  return (
    <>
      <p>Everyone who uses this FitGrove. To invite someone, open the forest they should join.</p>
      <p role="alert">{error}</p>
      {invite && <SendInvitation key={invite.code} invite={invite} />}
      {people.length > 0 && (
        <ul>
          {people.map((person) => (
            <li className="entry" key={person.id}>
              <span>{person.name}</span>
              <button className="quiet" onClick={() => replace(person.id)}>Replace lost access</button>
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
