/** Tuning numbers for the game. M1 adds the scoring rules here. */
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
} as const;
