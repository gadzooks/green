import { useState, type FormEvent } from "react";
import { joinWithCode, readCredential } from "./api.ts";

/** iOS keeps Safari and Home Screen storage apart, so a code used in Safari would be wasted. */
const inIosBrowser = () =>
  /iPhone|iPad/.test(navigator.userAgent) && !matchMedia("(display-mode: standalone)").matches;

interface Props {
  problem: string | null;
  onConnect: (token: string, readToken?: string) => void;
}

export function Connect({ problem, onConnect }: Props) {
  const [error, setError] = useState(problem);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = readCredential(String(new FormData(event.currentTarget).get("credential")));
    if (!typed) return setError("That isn't an invite code or a token. Check for missing characters.");
    if ("token" in typed) return onConnect(typed.token);
    setBusy(true);
    const result = await joinWithCode(typed.code);
    setBusy(false);
    if (result.kind === "ok") return onConnect(result.data.writeToken, result.data.readToken);
    setError(result.kind === "failed" ? result.message : "That code didn't work");
  };

  return (
    <main className="message">
      <form onSubmit={submit}>
        <h1>Grow a tree with your workouts and meals</h1>
        {inIosBrowser() && (
          <p><strong>First, add Grow to your Home Screen</strong> with Share, then Add to Home Screen. Open it from there and enter your code, which works only once.</p>
        )}
        {/* A name and password field let the browser's password manager save and refill the token. */}
        <input className="unseen" name="username" autoComplete="username" value="Grow" readOnly tabIndex={-1} aria-hidden="true" />
        <label>
          Invite code or token
          <input name="credential" type={visible ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
        </label>
        <label className="check">
          <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
          Show what I typed
        </label>
        <p role="alert">{error}</p>
        <button disabled={busy}>Connect</button>
        <p className="note">No code? Ask the person who runs this Grow to invite you. They run the server, so they could see what you log.</p>
      </form>
    </main>
  );
}
