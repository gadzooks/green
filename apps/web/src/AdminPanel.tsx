import { DAY_PARTS, type DayPart } from "@grow/art";
import { CONFIG, type Season, SEASONS, type Surprise, TREE_KINDS, type TreeKind } from "@grow/engine";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { setTestHour } from "./Living.tsx";
import { MOST_FRIENDS, type Sandbox } from "./sandbox.ts";
import { Slider } from "./Slider.tsx";
import { SEASON_NAMES } from "./TreePicker.tsx";
import { capital } from "./words.ts";

/** Every reward, one at a time. */
const STORY = [...CONFIG.gifts.map((gift) => gift.at), ...CONFIG.stages].filter((at, i, all) => all.indexOf(at) === i).sort((a, b) => a - b);
const STORY_MS = 2600;
/** For visitors: only the stages, so the end comes soon and most gifts stay a surprise. */
const SHORT_STORY = CONFIG.stages;
/** Short enough for all five to fit in one row. */
const SHORT: Record<TreeKind, string> = { sequoia: "Sequoia", rainforest: "Rain", oak: "Oak", cypress: "Cypress", banyan: "Banyan" };

function Choice<T>({ label, options, value, onPick }: { label: string; options: [name: string, value: T][]; value?: T; onPick: (value: T) => void }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      <span>{label}</span>
      <div>{options.map(([name, option]) => <button key={name} aria-pressed={value === option} onClick={() => onPick(option)}>{name}</button>)}</div>
    </div>
  );
}

/** Drives the pretend account from below, while the real screens carry on above. */
export function AdminPanel({ sandbox, demo = false, onLeave }: {
  sandbox: Sandbox;
  /** For visitors: it starts closed, with the story and the way out one tap away. The story ends with every kind of tree. */
  demo?: boolean;
  onLeave: () => void;
}) {
  useSyncExternalStore(sandbox.subscribe, sandbox.version);
  const [open, setOpen] = useState(!demo);
  const [part, setPart] = useState<DayPart>();
  /** Where the story is, or null while it isn't playing. */
  const [chapter, setChapter] = useState<number | null>(null);
  /** Who was here before the story put every kind of tree in their place. */
  const friends = useRef(sandbox.friends());
  const growth = sandbox.growth();
  const health = sandbox.health();

  useEffect(() => {
    setTestHour(part && DAY_PARTS[part]);
    return () => setTestHour(undefined);
  }, [part]);
  const chapters = demo ? SHORT_STORY : STORY;
  useEffect(() => {
    if (chapter === null) return;
    if (chapter === chapters.length) {
      sandbox.setLineup(true);
      return setChapter(null);
    }
    if (demo && chapter === 0 && sandbox.lineup()) sandbox.setFriends(friends.current);
    sandbox.grow(chapters[chapter]!);
    const timer = setTimeout(() => setChapter(demo || chapter + 1 < chapters.length ? chapter + 1 : null), STORY_MS);
    return () => clearTimeout(timer);
  }, [chapter, chapters, sandbox, demo]);
  // Lets the page scroll clear of the bar.
  useEffect(() => {
    const kind = open ? "admin" : "admin-closed";
    document.body.classList.add(kind);
    return () => document.body.classList.remove(kind);
  }, [open]);

  const act = (what: () => void) => () => {
    setChapter(null);
    what();
  };
  const name = demo ? "Demo" : "Admin mode";
  const story = <button aria-pressed={chapter !== null} onClick={() => setChapter(chapter === null ? 0 : null)}>{chapter === null ? (demo ? "Watch it grow" : "Play the whole story") : "Stop"}</button>;
  const row = (children: ReactNode) => <div className="choice"><div>{children}</div></div>;
  return (
    <aside className="admin-panel" aria-label={name}>
      {open && (
        <div className="controls">
          {demo && <p>Everything here is made up, and nothing is saved.</p>}
          <Slider label="Workouts" min={0} max={sandbox.most()} value={Math.min(growth, sandbox.most())} detail={String(growth)} onChange={(count) => act(() => sandbox.grow(count))()} />
          <Choice<TreeKind> label="Tree" value={sandbox.look().tree} onPick={(tree) => sandbox.setLook({ tree })} options={TREE_KINDS.map((kind) => [SHORT[kind], kind])} />
          <Choice<Season> label="Season" value={sandbox.look().season} onPick={(season) => sandbox.setLook({ season })} options={SEASONS.map((season) => [SEASON_NAMES[season], season])} />
          {row(<button aria-pressed={sandbox.lineup()} onClick={() => sandbox.setLineup(!sandbox.lineup())}>All five trees side by side</button>)}
          {row(<>
            <button onClick={act(sandbox.addOne)}>One more workout</button>
            {!demo && story}
          </>)}
          {row(<>
            <button onClick={act(() => sandbox.pass(1))}>Next day</button>
            <button onClick={act(() => sandbox.pass(7))}>Skip a week</button>
            <button onClick={act(sandbox.drink)}>Drink water</button>
          </>)}
          {row(<button onClick={act(() => {
            sandbox.comeBack();
            setOpen(false);
          })}>Come back after a week, 4 workouts synced</button>)}
          <Choice<DayPart | undefined> label="Time of day" value={part} onPick={setPart}
            options={[["Now", undefined], ...(Object.keys(DAY_PARTS) as DayPart[]).map((name): [string, DayPart] => [capital(name), name])]} />
          <Choice<"full" | "starting" | "thin" | undefined> label="Leaves" value={health >= 100 ? "full" : health < 45 ? "thin" : health === 75 ? "starting" : undefined} onPick={(how) => how && sandbox.leaves(how)}
            options={[["Full", "full"], ["Starting", "starting"], ["Wilting", "thin"]]} />
          <Choice<Surprise | null | undefined> label="Surprise" value={sandbox.surprise()} onPick={sandbox.setSurprise}
            options={[["By date", undefined], ["None", null], ["Fox", "fox"], ["Rainbow or stars", "sky"]]} />
          <Choice label="Friends" value={sandbox.friends()} onPick={sandbox.setFriends} options={Array.from({ length: MOST_FRIENDS + 1 }, (_, i): [string, number] => [String(i), i])} />
          {row(<button onClick={act(sandbox.getCheered)}>A friend cheers for you</button>)}
          {row(<button onClick={act(() => {
            sandbox.newcomer();
            // Setup fills the screen.
            setOpen(false);
          })}>Start as a new person</button>)}
        </div>
      )}
      <div className="bar">
        {demo ? <button className="secondary exit" onClick={onLeave}>Exit demo</button> : <span><strong>{name}</strong> Made-up data</span>}
        <button className="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide" : "Controls"}</button>
        {demo ? story : <button onClick={onLeave}>Leave</button>}
      </div>
    </aside>
  );
}
