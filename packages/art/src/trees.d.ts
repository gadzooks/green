import type { Season, TreeKind } from "@grow/engine";

type Canvas = { width: number; height: number };
export interface Scene {
  /** Color of the drifting specks of light, or snow. */
  mote: string;
  snow: 0 | 1;
}
export interface Light {
  /** Multiplied over the picture. */
  tint: readonly [number, number, number];
  /** From 0 by day to 1 at night. */
  night: number;
  /** Low sun or moonlight. The place is in fractions of the picture. */
  glow: { color: readonly [number, number, number]; x: number; y: number; strength: number };
}
export interface Point {
  x: number;
  y: number;
}
/** Where things ended up, in canvas pixels. */
export interface Drawn {
  W: number;
  H: number;
  /** Ground level. */
  gy: number;
  /** A size that animals and props scale with. */
  B: number;
  /** From the ground up. */
  trunk: (Point & { w: number })[];
  top: Point;
  limb: Point;
  /** How high a squirrel climbs, or null where leaves hide the trunk. */
  climbTo: number | null;
  /** Places to hang something, oldest branches first. Empty while the tree is small. */
  spots: Point[];
}
export type Place = Point & Pick<Drawn, "B" | "top" | "limb">;
export interface DrawOptions {
  tree: TreeKind;
  season: Season;
  /** Size, from 0 for a seed to 1 for fully grown. A banyan goes on spreading up to 2. */
  growth: number;
  /** Leaf fullness, from 0 to 1. */
  health: number;
  /** The time of day. Leave it out for plain daylight. */
  light?: Light;
  /** Leaves out the scenery, for placing the tree in another picture. */
  bare?: boolean;
}
export const SCENES: Record<string, Scene>;
export const TREES: Record<TreeKind, { name: string; end: string; home: string }>;
/** Drawn size at the start of each stage. */
export const AT: readonly number[];
export function stagesOf(tree: TreeKind): [name: string, growth: number][];
export function draw(canvas: Canvas, options: DrawOptions): Drawn;
/** Which of this many trees stands at the center, in front. */
export function forestMiddle(count: number): number;
/** Where each of this many trees stands, as fractions of the picture's width and height. */
export function forestSpots(count: number): { x: number; y: number; scale: number }[];
export type StandingTree = Omit<DrawOptions, "season" | "bare" | "light"> & {
  /** Finished trees, which stand behind this one. */
  planted?: readonly TreeKind[];
};
/** How many finished trees fit behind each person's. */
export const PLANTED_SHOWN: number;
/** Several trees in one landscape. The scenery is the home of `tree`. Returns where each one stands. */
export function drawForest(canvas: Canvas, options: Pick<DrawOptions, "tree" | "season" | "light"> & { trees: StandingTree[] }): Place[];
export function useCanvas(make: (width: number, height: number) => Canvas): void;
