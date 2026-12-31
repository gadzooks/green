import { CONFIG, type Gift, type TreeKind, type TreeState, untilReward } from "@grow/engine";
import { newAt, type Visitor } from "./wildlife.ts";
import { plural } from "./words.ts";

/** Teases what the next reward is like, and never names it. A test checks that. */
export const REWARD_HINTS: Record<Gift | Visitor, string> = {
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
  cub: "Something has been at the berries again.",
  bigfoot: "Those are very large footprints.",
  capuchin: "Who keeps dropping banana peels?",
  langur: "Who keeps dropping banana peels?",
  jaguar: "Two golden eyes are watching from the ferns.",
  tiger: "The reeds have stripes today. Or do they?",
  badger: "Somebody has been digging in the bluebells.",
  dragon: "Was that a puff of smoke?",
  goat: "You can hear hooves on the rocks.",
  pegasus: "A white feather just floated down.",
};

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

/** What arrives next: a gift, or an animal with the next stage. The tree's own animal comes before a shared one. Null when there is nothing left. */
export function nextReward(growth: number, tree: TreeKind): Gift | Visitor | null {
  const away = untilReward(growth);
  if (away === null) return null;
  const at = growth + away;
  return newAt(tree, CONFIG.stages.findIndex((min) => min === at)).at(-1) ?? CONFIG.gifts.find((gift) => gift.at === at)?.name ?? null;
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
