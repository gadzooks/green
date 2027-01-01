import { type Cheer, dateIn, type Forest, type ForestTree, type Guest, type Progress, type SettingsVersion, surpriseOn, type TreeState } from "@grow/engine";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AdminPanel } from "./AdminPanel.tsx";
import { client } from "./api.ts";
import { LOOK_MS, type Since, STEP_MS, stepsBetween } from "./comeback.ts";
import { ProtectTree } from "./Apple.tsx";
import { Connect, installed, useInvited } from "./Connect.tsx";
import { FamilyPage } from "./FamilyPage.tsx";
import { centered, ForestScreen } from "./ForestScreen.tsx";
import type { Burst } from "./effects.ts";
import { FriendScreen } from "./FriendScreen.tsx";
import { HealthPage } from "./HealthPage.tsx";
import { reminderLines } from "./hints.ts";
import type { Logged } from "./LogButtons.tsx";
import { calm } from "./Living.tsx";
import { Landing } from "./Landing.tsx";
import { LookScreen } from "./LookScreen.tsx";
import type { Place } from "./Menu.tsx";
import { appCan, healthSource, tellApp, useHealthStatus } from "./native.ts";
import { People } from "./People.tsx";
import { RemindersPage } from "./Reminders.tsx";
import { RecentDays } from "./RecentDays.tsx";
import { createSandbox, type Sandbox } from "./sandbox.ts";
import { slideTo, type Step } from "./slide.ts";
import { SettingsScreen } from "./SettingsScreen.tsx";
import { DeleteMe, Disconnect, Page, ReadToken } from "./SmallScreens.tsx";
import { keepStorage, loadForestCopy, loadSnapshot, loadToken, saveForestCopy, saveSnapshot, saveTokens, setTesting, signOut } from "./storage.ts";
import { beside } from "./swipe.ts";
import { TreeScreen } from "./TreeScreen.tsx";
import { cheerSummary, giftNews, guestNews, newCheers, newsFrom } from "./words.ts";

const RECHECK_MS = 2000;

export function App() {
  const [token, setToken] = useState(loadToken);
  const [rejected, setRejected] = useState(false);
  // Visitors see what this is first. Any other address, such as /join, asks them to connect. The installed app and signing out go straight to connecting.
  const [visitor] = useState(() => token === null && location.pathname === "/" && !installed());

  const leave = useCallback((wasRejected: boolean) => {
    // A rejected token stays saved and is tried again next time, in case the server was wrong.
    if (!wasRejected) signOut();
    setRejected(wasRejected);
    setToken(null);
  }, []);

  useEffect(() => {
    if (token) keepStorage();
    else tellApp({ type: "disconnect" });
  }, [token]);

  const [sandbox, setSandbox] = useState<Sandbox | null>(null);
  // Storage switches first, because the new screens read it as they start.
  const admin = (on: boolean) => {
    setTesting(on);
    setSandbox(on ? createSandbox() : null);
  };

  if (token && sandbox) {
    return (
      <>
        <Grow key="admin" token={token} sandbox={sandbox} onLeave={() => admin(false)} />
        <AdminPanel sandbox={sandbox} onLeave={() => admin(false)} />
      </>
    );
  }
  if (token) return <Grow key={token} token={token} onLeave={leave} onAdmin={() => admin(true)} />;
  if (visitor) return <Landing />;
  return (
    <Connect
      problem={rejected ? "The server rejected this device's sign-in. Connect again, or ask for a new invite code." : null}
      onConnect={(next, readToken) => {
        saveTokens(next, readToken);
        history.replaceState(null, "", "/");
        setToken(next);
      }}
    />
  );
}

/** Undefined while loading, null before first-run setup. */
type SettingsState = SettingsVersion | null | undefined | "view only";

const never = () => () => {};

export function Grow({ token, sandbox, onLeave, onAdmin }: {
  token: string;
  /** A pretend account to use instead of the server. */
  sandbox?: Sandbox;
  onLeave: (rejected: boolean) => void;
  onAdmin?: () => void;
}) {
  const api = useMemo(() => sandbox?.api ?? client(token), [token, sandbox]);
  const changes = useSyncExternalStore(sandbox?.subscribe ?? never, () => sandbox?.version() ?? 0);
  const [screen, setScreen] = useState<"tree" | "days" | "forest" | "friend" | Place>("forest");
  /** Whose tree the friend screen shows. */
  const [friendId, setFriendId] = useState<number | null>(null);
  /** Where Back goes: the last screen that shows trees. */
  const [home, setHome] = useState<"forest" | "tree">("forest");
  const [forest, setForest] = useState(loadForestCopy);
  /** The forest on screen: the one looked at last, even after a restart. */
  const forestId = useRef(forest?.id ?? null);
  const [snapshot, setSnapshot] = useState(loadSnapshot);
  const [settings, setSettings] = useState<SettingsState>();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [news, setNews] = useState<string | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null);
  /** A newcomer's first gift waits to be opened. It is only in memory, so after a reload it is simply there. */
  const [wrapped, setWrapped] = useState(false);
  const latest = useRef(snapshot);
  /** The tree on screen. While a replay runs, it is still catching up with the real one. */
  const [shown, setShown] = useState(snapshot?.tree ?? null);
  const onScreen = useRef(shown);
  const [since, setSince] = useState<Since | null>(null);
  const [playing, setPlaying] = useState(false);
  const player = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The tree a running replay will end at. */
  const target = useRef<TreeState | null>(null);
  useEffect(() => () => clearTimeout(player.current), []);
  /** Undefined until progress has loaded once, so a guest who was already here isn't news. */
  const lastForest = useRef(forest);
  /** Every forest seen since the app opened, so going back to one is instant. */
  const opened = useRef(new Map<number, Forest>());
  const lastGuest = useRef<Guest | null>(undefined);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  const show = useCallback((tree: TreeState) => {
    onScreen.current = tree;
    setShown(tree);
  }, []);
  const stop = useCallback(() => {
    clearTimeout(player.current);
    target.current = null;
    setPlaying(false);
  }, []);
  /** Grows the tree one workout after another, each with its own sunlight and news. */
  const play = useCallback((before: TreeState, after: TreeState, last: string | null) => {
    clearTimeout(player.current);
    target.current = after;
    scrollTo(0, 0);
    const steps = stepsBetween(before, after);
    show(before);
    setPlaying(true);
    const next = (i: number) => {
      const [from, to] = [steps[i - 1] ?? before, steps[i]!];
      show(to);
      if (to.growth > from.growth) setBurst({ kind: "sun", at: performance.now() });
      setNews((i === steps.length - 1 && last) || newsFrom(from, to));
      if (i + 1 < steps.length) player.current = setTimeout(next, STEP_MS, i + 1);
      else stop();
    };
    player.current = setTimeout(next, LOOK_MS, 0);
  }, [show, stop]);

  const refresh = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    const asked = forestId.current;
    const [tree, saved, current, family] = await Promise.all([api.tree(), api.settings(), api.progress(), api.forest(asked)]);
    // A slow reply must not bring back a token that has since been removed. A pretend account has none.
    const left = () => gone.current || (!sandbox && loadToken() !== token);
    if (left()) return;
    if (tree.kind === "unauthorized") {
      // Check twice before asking for the token again.
      await new Promise((resolve) => setTimeout(resolve, RECHECK_MS));
      const again = await api.tree();
      if (left()) return;
      if (again.kind === "unauthorized") return onLeave(true);
      return setProblem("The server didn't recognize this device for a moment. Reopen the app to refresh");
    }
    if (saved.kind === "ok") setSettings(saved.data.settings);
    if (saved.kind === "forbidden") setSettings("view only");
    if (current.kind === "ok") setProgress(current.data.progress);
    let cheers: Cheer[] = [];
    // A slow reply about one forest must not replace another that was opened since.
    if (family.kind === "ok" && asked === forestId.current) {
      forestId.current = family.data.id;
      if (lastForest.current) cheers = newCheers(lastForest.current.cheers, family.data.cheers);
      lastForest.current = family.data;
      if (family.data.id !== null) opened.current.set(family.data.id, family.data);
      setForest(family.data);
      saveForestCopy(family.data);
    }
    if (tree.kind !== "ok") return setProblem(tree.kind === "failed" ? tree.message : "No access");
    const next = { tree: tree.data, fetchedAt: Date.now() };
    // A second refresh, such as after a health sync, must not wipe news that was just shown.
    const back = current.kind === "ok" && current.data.progress?.welcomeBack;
    const fresh = latest.current && newsFrom(latest.current.tree, next.tree, back);
    const visitor = current.kind === "ok" ? current.data.progress?.guest ?? null : lastGuest.current;
    const arrived = visitor && lastGuest.current !== undefined && visitor !== lastGuest.current ? guestNews(visitor) : null;
    lastGuest.current = visitor;
    const grew = latest.current && next.tree.growth > latest.current.tree.growth;
    // A bigger tree is bigger news than a guest, and a guest is bigger than a few leaves.
    const best = grew ? fresh : arrived ?? fresh;
    const seen = onScreen.current;
    const count = latest.current && seen ? next.tree.growth - seen.growth : 0;
    const away = latest.current !== null && new Date(latest.current.fetchedAt).toDateString() !== new Date().toDateString();
    // Several workouts at once, or any since another day, would be easy to miss.
    const catchUp = seen !== null && count > 0 && (count > 1 || away) && (!sandbox || sandbox.away());
    const busy = target.current?.growth === next.tree.growth;
    // A sync that finishes just after opening must not restart what is already playing.
    if (!busy && catchUp) {
      setSince((old) => ({ before: old?.after.growth === seen.growth ? old.before : seen, after: next.tree }));
      if (calm()) show(next.tree);
      else play(seen, next.tree, back ? fresh : null);
    } else if (!busy) {
      stop();
      show(next.tree);
      // Planting starts over, so there is nothing to look back on.
      if (count < 0) setSince(null);
    }
    const told = target.current !== null;
    if (best && !told) setNews(best);
    // However a workout arrives, even through a health sync, it gets its sunlight.
    if (grew && !told) setBurst({ kind: "sun", at: performance.now() });
    // Growth is shown first. The names stay in the panel either way.
    if (cheers.length > 0 && !grew && !told) {
      setNews(`${cheerSummary(cheers)}!`);
      setBurst({ kind: "cheer", at: performance.now() });
    }
    latest.current = next;
    saveSnapshot(next);
    setSnapshot(next);
    // Without settings there is nothing to log with, so say why the buttons are missing.
    setProblem(saved.kind === "failed" ? `Can't load your settings. ${saved.message}` : family.kind === "failed" ? `Can't load your forest. ${family.message}` : null);
  }, [api, token, onLeave, sandbox, play, show, stop]);

  useEffect(() => {
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [refresh]);
  useEffect(() => {
    if (changes > 0) refresh();
  }, [changes, refresh]);

  // Someone who already has a tree opened an invitation. It waits on the forest page until they accept.
  const code = useInvited();
  useEffect(() => {
    if (!code || sandbox) return;
    history.replaceState(null, "", "/");
    api.useCode(code).then(async (result) => {
      await refresh();
      if (result.kind === "ok") setScreen("family");
      else setProblem(result.kind === "failed" ? result.message : "Your token can't accept invitations");
    });
  }, [code, sandbox, api, refresh]);

  const editable = settings && settings !== "view only" ? settings : null;
  // After first-run setup, so the phone app asks for Health access once there is a tree to grow.
  const ready = editable !== null;
  useEffect(() => {
    if (ready && !sandbox) tellApp({ type: "connect", token });
  }, [ready, token, sandbox]);
  // After connecting, which starts over when someone else signs in. The app then only tells them about growth they haven't seen.
  const moved = progress?.movedToday ?? false;
  useEffect(() => {
    if (!ready || sandbox || !snapshot) return;
    const { tree } = snapshot;
    tellApp({ type: "seen", growth: String(tree.growth), moved: moved ? "yes" : "no", lines: reminderLines(tree).join("\n") });
  }, [ready, sandbox, snapshot, moved]);
  const health = useHealthStatus();
  useEffect(() => {
    if (health?.state === "ok") refresh();
  }, [health, refresh]);

  // Braces matter: newer browsers return a promise here, which React would try to call.
  useEffect(() => {
    scrollTo(0, 0);
  }, [screen]);
  useEffect(() => {
    if (!news) return;
    // A replay scrolls up once as it starts, then leaves the page alone.
    if (!target.current) scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    const timer = setTimeout(() => setNews(null), 7000);
    return () => clearTimeout(timer);
  }, [news]);

  const open = (next: typeof screen) => {
    if (next === "admin") return onAdmin?.();
    // The phone has a better one, drawn from its own data. This page stays underneath.
    if (next === "health" && appCan("health")) return tellApp({ type: "health", units: editable?.units ?? "lb" });
    setNews(null);
    if (next === "forest" || next === "tree") setHome(next);
    // The list opens over the forest.
    if (next === "forests") setHome("forest");
    setScreen(next);
  };

  const pick = async (choice: Partial<Pick<SettingsVersion, "tree" | "season">>) => {
    if (!editable) return;
    setNews(null);
    setSettings({ ...editable, ...choice });
    const result = await api.saveSettings({ ...editable, ...choice });
    if (result.kind === "ok") return;
    setSettings(editable);
    setProblem(`Couldn't change your tree. ${result.kind === "failed" ? result.message : "Your token no longer works"}`);
  };

  const logged = (what: Logged) => {
    if (what !== "calories") setBurst({ kind: what === "workout" ? "sun" : "rain", at: performance.now() });
    refresh();
  };
  const cheer = async (id: number) => {
    const result = await api.cheer(id);
    if (result.kind !== "ok") return setProblem(result.kind === "failed" ? result.message : "Your token no longer works");
    scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" });
    setBurst({ kind: "cheer", to: id, at: performance.now() });
    refresh();
  };
  const chosen = sandbox?.surprise();
  const surprise = chosen !== undefined ? chosen : surpriseOn(dateIn(editable?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone, Date.now()));

  const unwrap = wrapped ? () => {
    setWrapped(false);
    setNews(giftNews("wateringCan"));
    setBurst({ kind: "sun", at: performance.now() });
  } : undefined;

  const back = () => open(home);
  const visit = (tree: ForestTree) => {
    setFriendId(tree.id);
    // Going back leads to the forest, wherever this began.
    setHome("forest");
    open(tree.you ? "tree" : "friend");
  };
  /** Loads it first, so one forest's name never stands over another's people. */
  const switchTo = async (id: number, to: "forest" | "family" = "forest") => {
    // One at a time, or quick swipes would overtake each other.
    if (forestId.current !== (lastForest.current?.id ?? null)) return;
    const [now, ready] = [lastForest.current, opened.current.get(id)];
    if (now && ready && id !== now.id) {
      forestId.current = id;
      // As last seen, with what is newer. The refresh brings the rest.
      lastForest.current = { ...ready, forests: now.forests, invitations: now.invitations, cheers: now.cheers };
      setForest(lastForest.current);
      open(to);
      return void refresh();
    }
    const name = lastForest.current?.forests.find((one) => one.id === id)?.name;
    if (name && to === "forest" && id !== forestId.current) setNews(`Opening ${name}`);
    forestId.current = id;
    await refresh();
    const here = lastForest.current?.id ?? null;
    // It couldn't be loaded, so stay with the one on screen.
    if (here !== id) {
      forestId.current = here;
      slideTo("Y", null);
    }
    open(here === id ? to : "forest");
  };
  const leftForest = async () => {
    forestId.current = null;
    await refresh();
    open("forests");
  };
  if (settings === null || (screen === "goals" && editable)) {
    return (
      <SettingsScreen
        api={api}
        settings={editable}
        onSaved={() => {
          if (settings === null) {
            setWrapped(true);
            // The seed before setup is nothing to compare with, and the gift is the news.
            latest.current = null;
          }
          back();
          refresh();
        }}
        onBack={back}
      />
    );
  }
  if (screen === "days" && editable) return <RecentDays api={api} settings={editable} onChanged={refresh} onBack={back} />;
  if (screen === "widget") return <Page title="Widget and watch" onBack={back}><ReadToken /></Page>;
  if (screen === "health") return <Page title={healthSource() ?? "Health"} onBack={back}><HealthPage /></Page>;
  if (screen === "reminders") return <Page title="Reminders" onBack={back}><RemindersPage /></Page>;
  if (screen === "people") return <Page title="People" onBack={back}><People api={api} /></Page>;
  if (screen === "about") return <Landing onBack={back} />;
  if (screen === "device") return (
    <Page title="Privacy and data" onBack={back}>
      <p><a href="/privacy">Privacy policy</a> and <a href="/health-privacy">health data policy</a></p>
      {settings !== "view only" && <ProtectTree api={api} />}
      <Disconnect api={api} onLeave={() => onLeave(false)} />
      {settings !== "view only" && <DeleteMe api={api} onLeave={() => onLeave(false)} />}
    </Page>
  );
  if (!snapshot || !shown) return <main className="message" role="status">{problem ?? "Loading your tree"}</main>;
  if (screen === "look") {
    const { tree, season } = editable ?? snapshot.tree;
    return <LookScreen real={{ ...snapshot.tree, tree, season }} leafGoals={editable?.leafGoals ?? []} problem={problem} onPick={editable && pick} onBack={back} />;
  }
  const visible = { ...snapshot, tree: shown };
  // Your own tree is always the latest one, with its real leaves.
  const { stage, growth } = shown;
  const mine = { you: true, tree: editable?.tree ?? shown.tree, season: editable?.season ?? shown.season, stage, growth, health: shown.health };
  const trees: ForestTree[] = forest && forest.id !== null
    ? forest.trees.map((t) => (t.you ? { ...t, ...mine } : t))
    : [{ id: 0, name: "Your tree", ...mine, planted: forest?.planted ?? [], cheered: false }];
  if (screen === "family" && forest) {
    return (
      <Page title={forest.title ?? "Your forest"} onBack={back}>
        <FamilyPage api={api} forest={forest} trees={trees} problem={problem} onCheer={cheer} onVisit={visit} onSwitch={switchTo} onList={() => open("forests")} onGone={leftForest} onChanged={refresh} />
      </Page>
    );
  }
  // In the order they stand in the forest.
  const order = centered(trees);
  const step = (from: number) => (way: Step, pulled: number) => {
    slideTo("X", way, pulled);
    visit(beside(order, from, way)!);
  };
  // Someone who has just left is gone from the list, and the forest shows instead.
  const friend = screen === "friend" && trees.find((t) => t.id === friendId && !t.you);
  if (friend && forest) return <FriendScreen key={friend.id} api={api} forest={forest} onChanged={refresh} friend={friend} growth={growth} burst={burst} problem={problem} onCheer={() => cheer(friend.id)} onBack={() => open("forest")} onSideways={step(order.indexOf(friend))} />;
  const card = since && {
    since, playing,
    onReplay: () => {
      scrollTo(0, 0);
      play(since.before, since.after, null);
    },
    onSkip: () => {
      stop();
      show(snapshot.tree);
    },
    onClose: () => setSince(null),
  };
  if (home === "forest" && settings !== "view only") {
    return <ForestScreen api={api} snapshot={visible} settings={editable} forest={forest} trees={trees} progress={progress} problem={problem} news={news} burst={burst} surprise={surprise} onUnwrap={unwrap} since={card} listing={screen === "forests"} onSwitch={switchTo} onListed={() => setScreen((now) => (now === "forests" ? "forest" : now))} onLogged={logged} onOpen={open} onVisit={visit} />;
  }
  return (
    <TreeScreen
      api={api}
      snapshot={visible}
      settings={editable}
      progress={progress}
      problem={problem}
      news={news}
      burst={burst}
      surprise={surprise}
      onUnwrap={unwrap}
      since={card}
      onLogged={logged}
      onChanged={refresh}
      onOpen={open}
      onBack={settings === "view only" ? null : () => open("forest")}
      onSideways={order.length > 1 && settings !== "view only" ? step(order.findIndex((t) => t.you)) : undefined}
    />
  );
}
