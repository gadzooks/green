/** Tuning numbers for the game. */
export const CONFIG = {
  /** Workouts needed to reach each stage. The index is the stage number. */
  stages: [0, 2, 6, 14, 28, 50, 80],
  /**
   * Something new for the clearing with nearly every early workout, because stages alone leave long
   * gaps in the first weeks. The ones that glow come early. Workouts that reach a stage bring an animal instead.
   * The one at 0 welcomes a newcomer before any workout. After the sapling they come about every other week,
   * and live in the tree and the sky, because the ground is full.
   */
  gifts: [
    { at: 0, name: "wateringCan" },
    { at: 1, name: "stones" }, { at: 3, name: "campfire" }, { at: 4, name: "birdhouse" }, { at: 5, name: "lights" },
    { at: 7, name: "sunflowers" }, { at: 8, name: "pond" }, { at: 9, name: "bench" }, { at: 10, name: "birdbath" },
    { at: 11, name: "picnic" }, { at: 12, name: "beehive" }, { at: 13, name: "tent" },
    { at: 17, name: "door" }, { at: 20, name: "kite" }, { at: 24, name: "mushrooms" },
    { at: 32, name: "window" }, { at: 38, name: "balloon" }, { at: 44, name: "boat" },
    { at: 56, name: "bunting" }, { at: 62, name: "cat" }, { at: 68, name: "windmill" }, { at: 74, name: "whale" },
  ],
  /** Stages that also bring one of the two animals only that kind of tree has. */
  habitatAnimalStages: [3, 4],
  /** Weeks shown on the vine. */
  vineWeeks: 8,
  /** Lowest leaf health for each condition, best first. */
  conditions: [
    { name: "flourishing", minHealth: 90 },
    { name: "thriving", minHealth: 70 },
    { name: "thirsty", minHealth: 45 },
    { name: "wilting", minHealth: 0 },
  ],
  /** Workout days beyond the weekly target that still count. */
  extraWorkoutDays: 2,
  /** Days without a workout after which the tree is resting, and the next workout is a welcome back. */
  restDays: 7,
  /** One day in this many brings a surprise to the forest. */
  surpriseEvery: 6,
  /** This share of a day's water or steps brings a small guest, well before the full target. */
  guestShare: 0.5,
  cheers: {
    /** How long someone sees that they were cheered. */
    shownDays: 2,
    /** Older ones are deleted when the next one is sent. */
    keptDays: 7,
  },
  weight: {
    /** Leaf health at the starting weight, and with no weight or goal to go on. */
    startHealth: 75,
    goalHealth: 100,
    minHealth: 25,
    /** Weigh-ins are averaged over this many days, because daily weight is noisy. */
    trendDays: 7,
    /** Loss faster than this share of the starting weight earns nothing extra. */
    maxLossPctPerWeek: 1,
    /** Leaf health lost for each 1% above the starting weight. */
    healthPerPctGained: 10,
  },
  /** For water and steps, which only ever add leaves. */
  daily: {
    /** Leaf health looks at this many days up to today. */
    days: 7,
    /** This many full days among them earn full leaves, so nobody has to be perfect. */
    fullDays: 5,
  },
} as const;

export const TREE_KINDS = ["sequoia", "rainforest", "oak", "cypress", "banyan"] as const;
export type TreeKind = (typeof TREE_KINDS)[number];

/** Has no final size: it keeps spreading with every workout after the last stage. */
export const ENDLESS_TREE: TreeKind = "banyan";

/** "home" is each tree's natural scene. */
export const SEASONS = ["home", "golden", "winter"] as const;
export type Season = (typeof SEASONS)[number];

/** Goals that are a total for each day: water in ml, and steps. */
export const DAILY_KINDS = ["water", "steps"] as const;
export type DailyKind = (typeof DAILY_KINDS)[number];

/** What can fill out the leaves. People follow any number of them, and with none the leaves are always full. */
export const LEAF_GOALS = ["weight", ...DAILY_KINDS] as const;
export type LeafGoal = (typeof LEAF_GOALS)[number];

export const DEFAULT_SETTINGS = {
  tree: "sequoia",
  season: "home",
  calorieTarget: null,
  calorieTolerancePct: 10,
  weeklyWorkoutTarget: 3,
  minWorkoutMinutes: 20,
  leafGoals: [],
  goalWeightKg: null,
  waterTargetMl: 2000,
  stepTarget: 8000,
  units: "lb",
  weekStartsOn: 1,
} as const;

/** Below this, the app suggests checking with a clinician. It never blocks. */
export const LOW_CALORIE_WARNING = 1200;
