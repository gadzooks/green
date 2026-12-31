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
  /** Whether you have cheered for them today. Nobody else sees it. */
  cheered: boolean;
}

/** Someone who cheered for you lately. */
export interface Cheer {
  name: string;
  /** The sender's date. */
  date: string;
}

/** The `/v1/forest` response, shared by the API and the app so they can't drift apart. */
export interface Forest {
  name: string;
  sharing: Sharing;
  /** Empty until you join. */
  trees: ForestTree[];
  /** Cheers for you from the last few days, newest first. Empty until you join. */
  cheers: Cheer[];
  /** Your own finished trees, whether or not you have joined. */
  planted: TreeKind[];
}
