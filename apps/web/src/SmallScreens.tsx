import { type ReactNode, useState } from "react";
import { loadReadToken } from "./storage.ts";

export function Page({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <main className="page">
      <button className="quiet" onClick={onBack}>Back to your tree</button>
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

export function Disconnect({ onLeave }: { onLeave: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) return <button className="secondary" onClick={() => setConfirming(true)}>Disconnect this device</button>;
  return (
    <>
      <p>Your tree stays on the server, but you'll need your token or a new invite code to get back in.</p>
      <div className="row">
        <button className="secondary" onClick={() => setConfirming(false)}>Stay connected</button>
        <button onClick={onLeave}>Disconnect</button>
      </div>
    </>
  );
}
