/** Tuning numbers for the game. */
export const CONFIG = {
  /** Growth needed to reach each stage. The index is the stage number. */
  stages: [
    { name: "seed", minGrowth: 0 },
    { name: "sprout", minGrowth: 20 },
    { name: "seedling", minGrowth: 60 },
    { name: "sapling", minGrowth: 140 },
    { name: "young tree", minGrowth: 280 },
    { name: "full tree", minGrowth: 500 },
  ],
  /** Lowest health for each condition, best first. */
  conditions: [
    { name: "thriving", minHealth: 75 },
    { name: "okay", minHealth: 50 },
    { name: "drooping", minHealth: 25 },
    { name: "wilted", minHealth: 0 },
  ],
  start: { growth: 0, health: 80 },
  healthRange: { min: 10, max: 100 },
  score: {
    workout: { growth: 10, health: 5 },
    caloriesInRange: { growth: 5, health: 5 },
    caloriesAbove: { growth: 0, health: -8 },
    /** For each workout short of the weekly target. */
    missedWorkout: { growth: 0, health: -10 },
  },
  /** Workout days beyond the weekly target that still score. */
  extraWorkoutDays: 2,
} as const;

export const DEFAULT_SETTINGS = {
  calorieTolerancePct: 10,
  weeklyWorkoutTarget: 3,
  minWorkoutMinutes: 20,
  goalWeightKg: null,
  units: "lb",
  weekStartsOn: 1,
} as const;

/** Below this, the app suggests checking with a clinician. It never blocks. */
export const LOW_CALORIE_WARNING = 1200;
