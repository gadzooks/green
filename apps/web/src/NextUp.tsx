import { stageName } from "@grow/art";
import { nextReward, type TreeKind } from "@grow/engine";
import { useEffect, useRef } from "react";
import { ghostGift, drawGhost, GIFT_NAMES } from "./gifts.ts";
import { portrait, VISITOR_NAMES, VISITORS } from "./wildlife.ts";
import { capital } from "./words.ts";

const SIZE = 64;

/** What the next workout brings, as a pale outline to look forward to. */
export function NextUp({ tree, growth }: { tree: TreeKind; growth: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reward = nextReward(growth);
  const gift = reward && "gift" in reward ? reward.gift : null;
  const visitor = reward && "stage" in reward ? VISITORS[reward.stage - 1]! : null;
  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c) return;
    c.setTransform(3, 0, 0, 3, 0, 0);
    c.clearRect(0, 0, SIZE, SIZE);
    // Wide, flat gifts need a smaller scale and sit higher.
    const flat = gift === "pond" || gift === "picnic" || gift === "bench" || gift === "lights" || gift === "tent";
    if (gift) ghostGift(c, gift, SIZE / 2, SIZE * (gift === "pond" ? 0.55 : gift === "stones" ? 0.32 : flat ? 0.68 : 0.84), SIZE * (flat ? 0.4 : 0.68), 0.92);
    if (visitor) drawGhost(c, SIZE * 0.52, SIZE * 0.84, SIZE * 0.66, visitor, (g) => portrait(g, visitor), 0.92);
  }, [gift, visitor]);
  if (!reward) return null;
  const when = reward.workouts === 1 ? "Your next workout" : `In ${reward.workouts} workouts`;
  return (
    <div className="next">
      <canvas ref={canvas} width={SIZE * 3} height={SIZE * 3} aria-hidden="true" />
      <p><strong>{when}</strong>{"gift" in reward
        ? `${capital(GIFT_NAMES[reward.gift])} for your clearing`
        : `${capital(VISITOR_NAMES[visitor!])} ${visitor === "butterfly" ? "move" : "moves"} in, and your tree becomes ${stageName(tree, reward.stage) === "General Sherman" ? "General Sherman" : `a ${stageName(tree, reward.stage).toLowerCase()}`.replace(/^a (?=[aeiou])/, "an ")}`}</p>
    </div>
  );
}
