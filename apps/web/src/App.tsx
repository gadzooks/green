import type { SettingsVersion } from "@grow/engine";
import { useCallback, useEffect, useMemo, useState } from "react";
import { client } from "./api.ts";
import { Connect } from "./Connect.tsx";
import { LogButtons } from "./LogButtons.tsx";
import { RecentDays } from "./RecentDays.tsx";
import { SettingsScreen } from "./SettingsScreen.tsx";
import { loadSnapshot, loadToken, saveSnapshot, saveTokens, signOut } from "./storage.ts";
import { TreeView } from "./TreeView.tsx";

export function App() {
  const [token, setToken] = useState(loadToken);
  const [rejected, setRejected] = useState(false);

  const leave = useCallback((wasRejected: boolean) => {
    signOut();
    setRejected(wasRejected);
    setToken(null);
  }, []);

  if (token) return <Grow key={token} token={token} onLeave={leave} />;
  return (
    <Connect
      problem={rejected ? "The server rejected that token. Check it, or ask for a new invite code." : null}
      onConnect={(next, readToken) => {
        saveTokens(next, readToken);
        setToken(next);
      }}
    />
  );
}

/** Undefined while loading, null before first-run setup. */
type SettingsState = SettingsVersion | null | undefined | "view only";

function Grow({ token, onLeave }: { token: string; onLeave: (rejected: boolean) => void }) {
  const api = useMemo(() => client(token), [token]);
  const [screen, setScreen] = useState<"tree" | "days" | "settings">("tree");
  const [snapshot, setSnapshot] = useState(loadSnapshot);
  const [settings, setSettings] = useState<SettingsState>();
  const [problem, setProblem] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    const [tree, saved] = await Promise.all([api.tree(), api.settings()]);
    // A slow reply must not bring back a token that has since been removed.
    if (loadToken() !== token) return;
    if (tree.kind === "unauthorized") return onLeave(true);
    if (saved.kind === "ok") setSettings(saved.data.settings);
    if (saved.kind === "forbidden") setSettings("view only");
    if (tree.kind !== "ok") return setProblem(tree.kind === "failed" ? tree.message : "No access");
    // Without settings there is nothing to log with, so say why the buttons are missing.
    const settingsProblem = saved.kind === "failed" ? `Can't load your settings. ${saved.message}` : null;
    const next = { tree: tree.data, fetchedAt: Date.now() };
    saveSnapshot(next);
    setSnapshot(next);
    setProblem(settingsProblem);
  }, [api, token, onLeave]);

  useEffect(() => {
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [refresh]);

  const editable = settings && settings !== "view only" ? settings : null;

  if (settings === null || (screen === "settings" && editable)) {
    return (
      <SettingsScreen
        api={api}
        settings={editable}
        onSaved={() => {
          setScreen("tree");
          refresh();
        }}
        onBack={() => setScreen("tree")}
        onLeave={() => onLeave(false)}
      />
    );
  }
  if (screen === "days" && editable) {
    return <RecentDays api={api} settings={editable} onChanged={refresh} onBack={() => setScreen("tree")} />;
  }
  if (!snapshot) return <main className="message" role="status">{problem ?? "Loading your tree"}</main>;
  return (
    <TreeView snapshot={snapshot} problem={problem}>
      {editable && (
        <>
          <LogButtons api={api} settings={editable} onSaved={refresh} />
          <nav>
            <button className="quiet" onClick={() => setScreen("days")}>Recent days</button>
            <button className="quiet" onClick={() => setScreen("settings")}>Settings</button>
          </nav>
        </>
      )}
      {settings === "view only" && (
        <nav><button className="quiet" onClick={() => onLeave(false)}>Disconnect</button></nav>
      )}
    </TreeView>
  );
}
