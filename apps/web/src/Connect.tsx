import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { type AppleProof, appInviteLink, codeFromHash, joinWithCode, readCredential, type Result, type Session, signInWithApple, TESTFLIGHT_URL } from "./api.ts";
import { AppleButton } from "./Apple.tsx";
import { appCan, healthSource } from "./native.ts";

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
  /** Only the iPhone app can sign in with Apple. Everywhere else, the way in is an invitation. */
  const [withApple] = useState(() => appCan("apple"));
  const [asked, setAsked] = useState(false);
  /** Apple knows them but FitGrove doesn't, so they still need a name. */
  const [proof, setProof] = useState<AppleProof | null>(null);

  const enter = useCallback(({ writeToken, readToken }: Session) => {
    history.replaceState(null, "", "/");
    onConnect(writeToken, readToken);
  }, [onConnect]);

  const join = useCallback(async (code: string) => {
    setBusy(true);
    setError(null);
    const result = await joinWithCode(code);
    setBusy(false);
    if (result.kind !== "ok") return setError(result.kind === "failed" ? result.message : "That code didn't work");
    enter(result.data);
  }, [enter]);

  const apple = async (given: AppleProof, name?: string) => {
    setBusy(true);
    setError(null);
    const result: Result<Session | { new: true }> = await signInWithApple(given, name);
    setBusy(false);
    if (result.kind !== "ok") return setError(result.kind === "failed" ? result.message : "Apple's sign-in didn't work. Try again");
    if ("new" in result.data) return setProof(given);
    enter(result.data);
  };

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

  if (proof) {
    return (
      <main className="message">
        <form onSubmit={(event) => {
          event.preventDefault();
          apple(proof, String(new FormData(event.currentTarget).get("name")));
        }}>
          <h1>What should we call you?</h1>
          <p>You're starting a new tree, in a forest of your own. Only people who are invited there will see your name and tree.</p>
          <label>Your name<input name="name" maxLength={40} autoComplete="given-name" required /></label>
          <p role="alert">{error}</p>
          <button disabled={busy}>Start my tree</button>
          <button type="button" className="quiet" onClick={() => {
            setProof(null);
            setError(null);
          }}>Back</button>
          <p className="note">Already have a tree here? Go back and connect the way you did before. You can add Apple to it under Privacy and data.</p>
        </form>
      </main>
    );
  }

  const codeForm = (
    <form onSubmit={submit}>
      <label>
        Invite code
        <input key={invited} name="credential" defaultValue={invited ?? ""} autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} required />
      </label>
      <button disabled={busy}>Join the forest</button>
    </form>
  );
  return (
    <main className="message">
      <div className="invite">
        <h1>Grow a tree with every workout</h1>
        {inIosBrowser() && (
          <p><strong>First, add FitGrove to your Home Screen</strong> with Share, then Add to Home Screen. Open it from there and enter your code there.</p>
        )}
        <p role="alert">{error}</p>
        {withApple && <AppleButton disabled={busy} onProof={apple} onProblem={setError} />}
        {withApple && !asked && !invited ? <button className="secondary" onClick={() => setAsked(true)}>I have an invitation</button> : codeForm}
        <details>
          <summary>Other ways to connect</summary>
          <form onSubmit={submit}>
            {/* A name and password field let the browser's password manager save and refill the token. */}
            <input className="unseen" name="username" autoComplete="username" value="FitGrove" readOnly tabIndex={-1} aria-hidden="true" />
            <label>
              Token
              <input name="credential" type={visible ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
            </label>
            <label className="check">
              <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
              Show what I typed
            </label>
            <button className="secondary" disabled={busy}>Connect</button>
          </form>
        </details>
        <p className="note">{withApple ? "" : "No code? Anyone who uses FitGrove can invite you. "}The person who runs FitGrove could see what you log. <a href="/privacy">Privacy policy</a> and <a href="/health-privacy">health data</a></p>
      </div>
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
