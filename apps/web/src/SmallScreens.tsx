import { type ReactNode, useEffect, useState } from "react";
import type { Client } from "./api.ts";
import { loadReadToken } from "./storage.ts";

export function Page({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <main className="page">
      <button className="quiet" onClick={onBack}>Back</button>
      <h1>{title}</h1>
      {children}
    </main>
  );
}

export function ReadToken() {
  const [copied, setCopied] = useState(false);
  const token = loadReadToken();
  if (!token) return null;
  return (
    <>
      <p>These need your read token, which can show your tree but not change it.</p>
      <button className="secondary" onClick={() => navigator.clipboard.writeText(token).then(() => setCopied(true))}>
        {copied ? "Copied" : "Copy read token"}
      </button>
    </>
  );
}

export function Disconnect({ api, onLeave }: { api: Client; onLeave: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const leave = async () => {
    setBusy(true);
    // Offline, on a bad connection, or with a token that can only view, this device still forgets its own copy.
    await Promise.race([api.disconnect(), new Promise((resolve) => setTimeout(resolve, 5000))]);
    onLeave();
  };
  if (!confirming) return <button className="secondary" onClick={() => setConfirming(true)}>Disconnect this device</button>;
  return (
    <>
      <p>Your tree stays on the server, and your other devices stay connected. A widget or watch using this device's token stops. To get back in, use Apple if you added it, or ask for a new invite code.</p>
      <div className="row">
        <button className="secondary" disabled={busy} onClick={() => setConfirming(false)}>Stay connected</button>
        <button disabled={busy} onClick={leave}>Disconnect</button>
      </div>
    </>
  );
}

/** The owner runs the server, so their tree can't be deleted from here. */
export function DeleteMe({ api, onLeave }: { api: Client; onLeave: () => void }) {
  const [shown, setShown] = useState(false);
  const [apple, setApple] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.me().then((me) => {
      if (me.kind !== "ok") return;
      setShown(!me.data.owner);
      setApple(me.data.apple);
    });
  }, [api]);

  const remove = async () => {
    setBusy(true);
    const result = await api.deleteMe();
    // An unknown token means it was already deleted, perhaps from another device.
    if (result.kind === "ok" || result.kind === "unauthorized") return onLeave();
    setBusy(false);
    setError(result.kind === "failed" ? result.message : "This token can only view the tree");
  };

  if (!shown) return null;
  if (!confirming) return <button className="secondary" onClick={() => setConfirming(true)}>Delete my tree and data</button>;
  return (
    <>
      <p>This deletes your trees, workouts, weight, goals and everything else you logged from the server, for good. Apple Health keeps its own data.</p>
      {apple && <p className="note">Apple also keeps a note that you signed in here. To remove it, open the iPhone's Settings, tap your name, then Sign in with Apple, then FitGrove.</p>}
      <p role="alert">{error}</p>
      <div className="row">
        <button className="secondary" disabled={busy} onClick={() => setConfirming(false)}>Keep my tree</button>
        <button disabled={busy} onClick={remove}>Delete for good</button>
      </div>
    </>
  );
}
