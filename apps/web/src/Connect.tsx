import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { codeFromHash, joinWithCode, readCredential } from "./api.ts";
import { healthSource } from "./native.ts";

/** iOS keeps Safari and Home Screen storage apart, so a code used in Safari would be wasted. */
const inIosBrowser = () =>
  !healthSource() && /iPhone|iPad/.test(navigator.userAgent) && !matchMedia("(display-mode: standalone)").matches;

interface Props {
  problem: string | null;
  onConnect: (token: string, readToken?: string) => void;
}

export function Connect({ problem, onConnect }: Props) {
  const [error, setError] = useState(problem);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  const [invited] = useState(() => codeFromHash(location.hash));
  /** Whether to join on this page. On an iPhone, joining in the browser would waste the code. */
  const [here, setHere] = useState(() => !inIosBrowser());
  const tried = useRef(false);

  const join = useCallback(async (code: string) => {
    setBusy(true);
    const result = await joinWithCode(code);
    setBusy(false);
    if (result.kind !== "ok") return setError(result.kind === "failed" ? result.message : "That code didn't work");
    history.replaceState(null, "", "/");
    onConnect(result.data.writeToken, result.data.readToken);
  }, [onConnect]);

  useEffect(() => {
    if (!invited) return;
    if (!here) {
      // Without a manifest, iOS makes the Home Screen icon open this exact address, code included.
      document.querySelector('link[rel="manifest"]')?.remove();
    } else if (!tried.current) {
      tried.current = true;
      join(invited);
    }
  }, [invited, here, join]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = readCredential(String(new FormData(event.currentTarget).get("credential")));
    if (!typed) return setError("That isn't an invite code or a token. Check for missing characters.");
    if ("token" in typed) return onConnect(typed.token);
    await join(typed.code);
  };

  if (invited && !here) {
    return (
      <main className="message">
        <div className="invite">
          <h1>You're invited to grow a tree</h1>
          <p>Add Grow to your Home Screen, then open it from there. It joins for you.</p>
          <ol className="steps">
            <li>Tap Share in Safari</li>
            <li>Tap Add to Home Screen</li>
            <li>Open Grow from your Home Screen</li>
          </ol>
          <p className="note">If it asks for a code, enter {invited}</p>
          <button className="secondary" onClick={() => setHere(true)}>Use it in the browser instead</button>
        </div>
      </main>
    );
  }
  if (invited && busy) return <main className="message" role="status">Planting your tree</main>;

  return (
    <main className="message">
      <form onSubmit={submit}>
        <h1>Grow a tree with your workouts and meals</h1>
        {inIosBrowser() && (
          <p><strong>First, add Grow to your Home Screen</strong> with Share, then Add to Home Screen. Open it from there and enter your code there.</p>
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
