/** Tuning numbers for the game. */
export const CONFIG = {
  /** Workouts needed to reach each stage. The index is the stage number. */
  stages: [0, 2, 6, 14, 28, 50, 80],
  /** Lowest leaf health for each condition, best first. */
  conditions: [
    { name: "flourishing", minHealth: 90 },
    { name: "thriving", minHealth: 70 },
    { name: "thirsty", minHealth: 45 },
    { name: "wilting", minHealth: 0 },
  ],
  /** Workout days beyond the weekly target that still count. */
  extraWorkoutDays: 2,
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
} as const;

export const TREE_KINDS = ["sequoia", "rainforest", "oak", "cypress"] as const;
export type TreeKind = (typeof TREE_KINDS)[number];

/** "home" is each tree's natural scene. */
export const SEASONS = ["home", "golden", "winter"] as const;
export type Season = (typeof SEASONS)[number];

export const DEFAULT_SETTINGS = {
  tree: "sequoia",
  season: "home",
  calorieTarget: null,
  calorieTolerancePct: 10,
  weeklyWorkoutTarget: 3,
  minWorkoutMinutes: 20,
  goalWeightKg: null,
  units: "lb",
  weekStartsOn: 1,
} as const;

/** Below this, the app suggests checking with a clinician. It never blocks. */
export const LOW_CALORIE_WARNING = 1200;
