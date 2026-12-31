import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { appInviteLink, codeFromHash, joinWithCode, readCredential, TESTFLIGHT_URL } from "./api.ts";
import { healthSource } from "./native.ts";

/** iOS keeps Safari and Home Screen storage apart, so a code used in Safari would be wasted. */
const inIosBrowser = () =>
  !installed() && /iPhone|iPad/.test(navigator.userAgent);

/** The iPhone app adds the code to the address of a page that is already open. */
const onHashChange = (changed: () => void) => {
  addEventListener("hashchange", changed);
  return () => removeEventListener("hashchange", changed);
};

/** The code in an invitation link, or null. */
export const useInvited = () => useSyncExternalStore(onHashChange, () => codeFromHash(location.hash));
/** Without a manifest, iOS makes the Home Screen icon open this exact address, code included. */
export function useKeptInvitation(invited: string | null) {
  useEffect(() => {
    if (invited && inIosBrowser()) document.querySelector('link[rel="manifest"]')?.remove();
  }, [invited]);
}
export const installed = () => healthSource() !== null || matchMedia("(display-mode: standalone)").matches;

interface Props {
  problem: string | null;
  onConnect: (token: string, readToken?: string) => void;
}

export function Connect({ problem, onConnect }: Props) {
  const [error, setError] = useState(problem);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  const invited = useInvited();
  useKeptInvitation(invited);
  /** Whether to join on this page. On an iPhone, joining in the browser would waste the code. */
  const [here, setHere] = useState(() => !inIosBrowser());
  const tried = useRef<string | null>(null);

  const join = useCallback(async (code: string) => {
    setBusy(true);
    setError(null);
    const result = await joinWithCode(code);
    setBusy(false);
    if (result.kind !== "ok") return setError(result.kind === "failed" ? result.message : "That code didn't work");
    history.replaceState(null, "", "/");
    onConnect(result.data.writeToken, result.data.readToken);
  }, [onConnect]);

  useEffect(() => {
    if (!invited || !here || tried.current === invited) return;
    tried.current = invited;
    join(invited);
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
          {TESTFLIGHT_URL ? (
            <>
              <p>Install the app first, then come back to this page to join.</p>
              <a className="button" href={TESTFLIGHT_URL}>1. Install FitGrove</a>
              <a className="button" href={appInviteLink(invited)}>2. Open FitGrove and join</a>
              <details>
                <summary>Use it without the app</summary>
                <HomeScreenSteps />
              </details>
            </>
          ) : (
            <>
              <p>Add FitGrove to your Home Screen, then open it from there. It joins for you.</p>
              <HomeScreenSteps />
              <p><a href={appInviteLink(invited)}>I already have the FitGrove app</a></p>
            </>
          )}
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
          <p><strong>First, add FitGrove to your Home Screen</strong> with Share, then Add to Home Screen. Open it from there and enter your code there.</p>
        )}
        {/* A name and password field let the browser's password manager save and refill the token. */}
        <input className="unseen" name="username" autoComplete="username" value="FitGrove" readOnly tabIndex={-1} aria-hidden="true" />
        <label>
          Invite code or token
          <input key={invited} name="credential" defaultValue={invited ?? ""} type={visible ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
        </label>
        <label className="check">
          <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
          Show what I typed
        </label>
        <p role="alert">{error}</p>
        <button disabled={busy}>Connect</button>
        <p className="note">No code? Ask the person who runs this FitGrove to invite you. They run the server, so they could see what you log. <a href="/privacy">Privacy policy</a></p>
      </form>
    </main>
  );
}

const HomeScreenSteps = () => (
  <ol className="steps">
    <li>Tap Share in Safari</li>
    <li>Tap Add to Home Screen</li>
    <li>Open FitGrove from your Home Screen</li>
  </ol>
);
