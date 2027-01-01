import { type Animal, type Gift, nextReward, type SharedAnimal, type TreeState, untilReward } from "@grow/engine";
import { HABITAT_ANIMAL_NAMES, HABITAT_ART } from "./habitats/index.ts";
import { plural } from "./words.ts";

const HINTS: Record<Gift | SharedAnimal, string> = {
  wateringCan: "Something is waiting to be opened.",
  stones: "You may soon have somewhere to put your feet.",
  campfire: "Evenings here are about to feel warmer.",
  birdhouse: "Someone small is looking for a home.",
  lights: "Nights here won't stay dark for long.",
  sunflowers: "Something cheerful wants to grow taller than you.",
  pond: "Listen. Was that a splash?",
  bench: "You'll soon want to stay a while longer.",
  birdbath: "Your morning visitors are hoping for a wash.",
  picnic: "Someone is packing lunch.",
  beehive: "Can you hear humming?",
  tent: "You could soon stay the night.",
  door: "Knock, knock. Who's there?",
  kite: "The wind is looking for someone to play with.",
  mushrooms: "Something odd happens here after the rain.",
  window: "Is somebody living in there?",
  balloon: "Someone may soon wave at you from above.",
  boat: "Something small is getting ready to sail.",
  bunting: "It's starting to feel like a party.",
  cat: "Somebody is looking for a good place to nap.",
  windmill: "Something far away is waiting for a breeze.",
  whale: "Keep an eye on the sky.",
  butterfly: "Something very light is on its way.",
  rabbit: "The grass keeps rustling.",
  bird: "You might soon hear a tune.",
  squirrel: "Somebody has been eyeing your branches.",
  fawn: "Someone shy is watching from the edge of the clearing.",
  owl: "Someone wise only visits the biggest trees.",
};
/** Teases what the next reward is like, and never names it. A test checks that. */
export const REWARD_HINTS = {
  ...HINTS,
  ...Object.fromEntries(HABITAT_ANIMAL_NAMES.map((name) => [name, HABITAT_ART[name].hint])),
} as Record<Gift | Animal, string>;

/** What the tree itself feels like at each stage. */
const TREE_HINTS = [
  "Shh. Something is stirring inside the shell.",
  "Its roots just found water.",
  "It's stretching. Can you tell?",
  "The trunk is starting to feel like a real tree.",
  "Its branches are reaching for more sky.",
  "Birds use it to find their way home now.",
  "It has seen every one of your workouts.",
];

/** What reminders may say, a different one each day. The first teases the next reward, so the app drops it once the tree has grown. */
export function reminderLines({ tree, growth, stage }: Pick<TreeState, "tree" | "growth" | "stage">): string[] {
  const reward = nextReward(growth, tree);
  return [
    reward ? REWARD_HINTS[reward] : "Your tree has a good view today.",
    TREE_HINTS[stage] ?? TREE_HINTS.at(-1)!,
    "Your tree would love some company.",
    "Even a walk puts a new flower in your meadow.",
  ];
}

/** What the tree tells someone who taps it. Each tap moves on to the next thing. */
export function hintFor({ tree, growth, stage }: Pick<TreeState, "tree" | "growth" | "stage">, tap: number, lanterns: boolean): string {
  const reward = nextReward(growth, tree);
  const away = untilReward(growth);
  const hints = [
    ...(reward && away ? [`${REWARD_HINTS[reward]} ${away === 1 ? "One more workout and you'll know." : `${plural(away, "workout")} to go.`}`] : []),
    TREE_HINTS[stage] ?? TREE_HINTS.at(-1)!,
    ...(lanterns ? ["Each lantern holds a week of workouts. Tap one to look back."] : []),
  ];
  return hints[tap % hints.length]!;
}
