import { leavesFor, sizeFor, stageName } from "@grow/art";
import { CONFIG, conditionFor, type ForestTree } from "@grow/engine";
import { useRef } from "react";
import { CheerButton } from "./Cheer.tsx";
import { type Burst } from "./effects.ts";
import { BackToForest } from "./Menu.tsx";
import { usePinch } from "./pinch.ts";
import { TreeCanvas } from "./TreeCanvas.tsx";
import { plural } from "./words.ts";

/** Full leaves, for people who don't share theirs. */
export const PRIVATE_HEALTH = 100;

interface Props {
  friend: ForestTree;
  /** Your own workouts. Gifts you haven't had yet stay a surprise. */
  growth: number;
  burst: Burst | null;
  problem: string | null;
  onCheer: () => Promise<void>;
  onBack: () => void;
}

/** One friend's tree up close, with only what the forest already shows about them. */
export function FriendScreen({ friend, growth, burst, problem, onCheer, onBack }: Props) {
  const { name, tree, season, stage, health, planted, cheered } = friend;
  const view = useRef<HTMLDivElement>(null);
  usePinch(view, { onIn: onBack });
  const kind = `${stageName(tree, stage)}${health === null ? "" : `, ${conditionFor(health)}`}`;
  return (
    <main className="home">
      <section className="stage" aria-label={`${name}'s tree`}>
        <div className="view near" ref={view}>
          <TreeCanvas tree={tree} season={season} growth={sizeFor(friend.growth, tree)} health={leavesFor(health ?? PRIVATE_HEALTH)} duration={1600} label={kind}
            workouts={friend.growth} gifts={Math.min(friend.growth, growth)} burst={burst?.to === friend.id ? burst : null} />
        </div>
        <BackToForest onBack={onBack} />
      </section>
      <div className="panel">
        <header>
          <h1>{name}'s tree</h1>
          <p>{kind}. {plural(friend.growth, "workout")} so far.</p>
          {planted.length > 0 && <p>Planted for good: {planted.map((one) => stageName(one, CONFIG.stages.length - 1)).join(", ")}</p>}
        </header>
        {problem && <p className="problem" role="status">{problem}.</p>}
        <CheerButton full name={name} cheered={cheered} onCheer={onCheer} />
        <p className="note" role="status">{cheered ? `${name} will see your cheer. You can send another tomorrow.` : `One tap sends hearts. Only ${name} sees who they're from.`}</p>
      </div>
    </main>
  );
}
