import { useCallback, useEffect, useState, type FormEvent } from "react";
import { fetchTree, isTokenShaped } from "./api.ts";
import { clearToken, loadSnapshot, loadToken, saveSnapshot, saveToken } from "./storage.ts";
import { TreeView } from "./TreeView.tsx";

export function App() {
  const [token, setToken] = useState(loadToken);
  const [rejected, setRejected] = useState(false);

  const reject = useCallback(() => {
    clearToken();
    setRejected(true);
    setToken(null);
  }, []);

  if (!token) {
    return (
      <TokenForm
        problem={rejected ? "The server rejected that token. Check it and try again." : null}
        onSave={(value) => {
          saveToken(value);
          setToken(value);
        }}
      />
    );
  }
  return <Tree token={token} onRejected={reject} />;
}

function Tree({ token, onRejected }: { token: string; onRejected: () => void }) {
  const [snapshot, setSnapshot] = useState(loadSnapshot);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      const result = await fetchTree(token);
      if (!current) return;
      if (result.kind === "unauthorized") return onRejected();
      if (result.kind === "failed") return setProblem(result.message);
      const next = { tree: result.tree, fetchedAt: Date.now() };
      saveSnapshot(next);
      setSnapshot(next);
      setProblem(null);
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [token, onRejected]);

  if (snapshot) return <TreeView snapshot={snapshot} problem={problem} />;
  return <main className="message" role="status">{problem ?? "Loading your tree"}</main>;
}

function TokenForm({ problem, onSave }: { problem: string | null; onSave: (token: string) => void }) {
  const [malformed, setMalformed] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const token = String(new FormData(event.currentTarget).get("token")).trim();
    if (isTokenShaped(token)) onSave(token);
    else setMalformed(true);
  };

  const shown = malformed ? "That doesn't look like a token. Paste the whole value." : problem;
  return (
    <main className="message">
      <form onSubmit={submit}>
        <h1>Connect to your tree</h1>
        <label htmlFor="token">Write token</label>
        <input id="token" name="token" type="password" autoComplete="off" required aria-describedby="token-problem" />
        <p id="token-problem" role="alert">{shown}</p>
        <button>Connect</button>
      </form>
    </main>
  );
}
