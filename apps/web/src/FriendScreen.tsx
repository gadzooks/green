import { leavesFor, sizeFor, stageName } from "@grow/art";
import { CONFIG, conditionFor, type Forest, type ForestTree } from "@grow/engine";
import { useRef, useState } from "react";
import type { Client } from "./api.ts";
import { CheerButton } from "./Cheer.tsx";
import { type Burst } from "./effects.ts";
import { InviteFriend } from "./InviteFriend.tsx";
import { BackToForest } from "./Menu.tsx";
import { usePinch } from "./pinch.ts";
import { type Step, useSlide } from "./slide.ts";
import { useSwipe } from "./swipe.ts";
import { TreeCanvas } from "./TreeCanvas.tsx";
import { plural } from "./words.ts";

/** Full leaves, for people who don't share theirs. */
export const PRIVATE_HEALTH = 100;

interface Props {
  api: Client;
  friend: ForestTree;
  /** The forest you came from. */
  forest: Forest;
  /** Your own workouts. Gifts you haven't had yet stay a surprise. */
  growth: number;
  burst: Burst | null;
  problem: string | null;
  onCheer: () => Promise<void>;
  onChanged: () => void;
  onBack: () => void;
  /** Goes to the next tree in this forest, or the one before. */
  onSideways: (step: Step, pulled: number) => void;
}

/** One friend's tree up close, with only what the forest already shows about them. */
export function FriendScreen({ api, friend, forest, growth, burst, problem, onCheer, onChanged, onBack, onSideways }: Props) {
  const { name, tree, season, stage, health, planted, cheered } = friend;
  const [inviting, setInviting] = useState(false);
  const view = useRef<HTMLDivElement>(null);
  usePinch(view, { onIn: onBack });
  useSwipe(view, { onSideways });
  useSlide(view);
  const kind = `${stageName(tree, stage)}${health === null ? "" : `, ${conditionFor(health)}`}`;
  return (
    <main className="home">
      <section className="stage" aria-label={`${name}'s tree`}>
        <div className="view near" ref={view}>
          <TreeCanvas tree={tree} season={season} growth={sizeFor(friend.growth, tree)} health={leavesFor(health ?? PRIVATE_HEALTH)} duration={1600} label={kind}
            workouts={friend.growth} gifts={Math.min(friend.growth, growth)} burst={burst?.to === friend.id ? burst : null} />
        </div>
        <BackToForest onBack={onBack} />
        <div className="whose"><h1 className="board">{name}'s tree</h1></div>
      </section>
      <div className="panel">
        <header>
          <p>{kind}. {plural(friend.growth, "workout")} so far.</p>
          {planted.length > 0 && <p>Planted for good: {planted.map((one) => stageName(one, CONFIG.stages.length - 1)).join(", ")}</p>}
        </header>
        {problem && <p className="problem" role="status">{problem}.</p>}
        <CheerButton full name={name} cheered={cheered} onCheer={onCheer} />
        <p className="note" role="status">{cheered ? `${name} will see your cheer. You can send another tomorrow.` : `One tap sends hearts. Only ${name} sees who they're from.`}</p>
        <button className="secondary" onClick={() => setInviting(true)}>Invite to another forest</button>
        {inviting && <InviteFriend api={api} friend={friend} forest={forest} onChanged={onChanged} onClose={() => setInviting(false)} />}
      </div>
    </main>
  );
}
