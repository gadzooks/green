import type { Season, TreeKind } from "./config.ts";

/** What a person lets the other forest members see. Leaves hint at progress toward their leaf goal. */
export const SHARING = ["none", "growth", "leaves"] as const;
export type Sharing = (typeof SHARING)[number];

/** One person in the `/v1/forest` response. Everything here is seen by the other members. */
export interface ForestTree {
  id: number;
  name: string;
  you: boolean;
  tree: TreeKind;
  season: Season;
  stage: number;
  growth: number;
  /** Null when this person keeps their leaves private. */
  health: number | null;
  /** Finished trees, oldest first. */
  planted: TreeKind[];
}

/** The `/v1/forest` response, shared by the API and the app so they can't drift apart. */
export interface Forest {
  name: string;
  sharing: Sharing;
  /** Empty until you join. */
  trees: ForestTree[];
  /** Your own finished trees, whether or not you have joined. */
  planted: TreeKind[];
}
