import type { Season, TreeKind } from "./config.ts";

/** What a person lets the other members of one forest see. Leaves hint at progress toward their leaf goal. */
export const SHARING = ["none", "growth", "leaves"] as const;
export type Sharing = (typeof SHARING)[number];

/** How many forests one person may have started at a time. They can be invited to more. */
export const MAX_STARTED = 3;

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

/** A forest someone asked you to join. Nobody there sees you until you accept. */
export interface ForestInvitation {
  id: number;
  name: string;
  /** Null when that person has since left FitGrove. */
  from: string | null;
  /** Names of the people already in it. */
  people: string[];
}

/** The `/v1/forest` response, shared by the API and the app so they can't drift apart. */
export interface Forest {
  /** The forest shown here. Null when you are in none. */
  id: number | null;
  title: string | null;
  /** Whether you started it, so you can rename it, delete it and remove people. */
  mine: boolean;
  /** Every forest you are in, this one included, and who else is there or has been invited. `mine` marks those you started. */
  forests: { id: number; name: string; mine: boolean; people: { id: number; invited: boolean }[] }[];
  invitations: ForestInvitation[];
  /** People from your other forests who aren't in this one, and whether they are already invited. */
  known: { id: number; name: string; invited: boolean }[];
  /** Your own name, the same in every forest. */
  name: string;
  /** What you share in this forest. */
  sharing: Sharing;
  /** Empty until you are in a forest. */
  trees: ForestTree[];
  /** Cheers for you from the last few days, newest first, from anyone you share a forest with. */
  cheers: Cheer[];
  /** Your own finished trees, whether or not you are in a forest. */
  planted: TreeKind[];
}
