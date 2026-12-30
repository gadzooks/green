import type { Season, TreeKind } from "@grow/engine";

type Canvas = { width: number; height: number };
export interface Scene {
  /** Color of the drifting specks of light, or snow. */
  mote: string;
  snow: 0 | 1;
}
export interface DrawOptions {
  tree: TreeKind;
  season: Season;
  /** Size, from 0 for a seed to 1 for fully grown. */
  growth: number;
  /** Leaf fullness, from 0 to 1. */
  health: number;
  /** Leaves out the scenery, for placing the tree in another picture. */
  bare?: boolean;
}
export const SCENES: Record<string, Scene>;
export const TREES: Record<TreeKind, { name: string; end: string; home: string }>;
/** Drawn size at the start of each stage. */
export const AT: readonly number[];
export function stagesOf(tree: TreeKind): [name: string, growth: number][];
export function draw(canvas: Canvas, options: DrawOptions): void;
/** Where each of this many trees stands, as fractions of the picture's width and height. */
export function forestSpots(count: number): { x: number; y: number; scale: number }[];
/** Several trees in one landscape. The scenery is the home of `tree`. */
export function drawForest(canvas: Canvas, options: Pick<DrawOptions, "tree" | "season"> & { trees: Omit<DrawOptions, "season">[] }): void;
export function useCanvas(make: (width: number, height: number) => Canvas): void;
