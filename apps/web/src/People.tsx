import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Client, Person } from "./api.ts";

/** Owner only: invite people, and replace codes for those who lost access. */
export function People({ api }: { api: Client }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [invite, setInvite] = useState<{ code: string; name: string } | null>(null);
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

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    create({ name: String(new FormData(form).get("name")) });
    form.reset();
  };

  const message = invite && `Join me on Grow: ${location.origin}\nAdd it to your Home Screen, open it from there, and enter this code: ${invite.code}`;

  return (
    <section>
      <h2>People</h2>
      <p>Everyone you invite grows their own tree. They can't see yours or each other's.</p>
      <form onSubmit={submit}>
        <label>Name<input name="name" maxLength={40} autoComplete="off" required /></label>
        <button className="secondary">Create invite code</button>
      </form>
      <p role="alert">{error}</p>
      {invite && message && (
        <div className="invite" role="status">
          <p>Code for {invite.name}. It works once, within 7 days, and won't be shown again.</p>
          <output>{invite.code}</output>
          <button onClick={() => navigator.clipboard.writeText(message).then(() => setCopied(true))}>
            {copied ? "Copied" : "Copy invitation"}
          </button>
        </div>
      )}
      {people.length > 0 && (
        <ul>
          {people.map((person) => (
            <li className="entry" key={person.id}>
              <span>{person.name}</span>
              <button className="quiet" onClick={() => create({ personId: person.id })}>Replace lost access</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
