import type { Light } from "./trees.js";

type Color = readonly [number, number, number];
interface Moment {
  hour: number;
  /** Multiplied over the picture, so white leaves it alone. */
  tint: Color;
  night: number;
  /** Where the light comes from: a color, its place as fractions of the picture, and its strength. */
  glow: Color;
  x: number;
  y: number;
  strength: number;
}

const NIGHT = { tint: [98, 112, 182], night: 1, glow: [169, 196, 255], x: 0.7, y: 0.12, strength: 0.34 } as const;
/** The sun rises on the left, crosses, and sets on the right. The hours between are blended. */
const DAY: readonly Moment[] = [
  { hour: 0, ...NIGHT },
  { hour: 5, ...NIGHT },
  { hour: 6.25, tint: [240, 184, 200], night: 0.15, glow: [255, 196, 176], x: 0.08, y: 0.58, strength: 0.55 },
  { hour: 8.5, tint: [255, 238, 222], night: 0, glow: [255, 232, 178], x: 0.18, y: 0.3, strength: 0.32 },
  { hour: 11, tint: [255, 255, 255], night: 0, glow: [255, 250, 226], x: 0.4, y: 0.05, strength: 0 },
  { hour: 13.5, tint: [255, 255, 255], night: 0, glow: [255, 244, 206], x: 0.6, y: 0.05, strength: 0 },
  { hour: 16, tint: [255, 226, 178], night: 0, glow: [255, 200, 96], x: 0.86, y: 0.28, strength: 0.38 },
  { hour: 17.75, tint: [244, 160, 128], night: 0.12, glow: [255, 132, 68], x: 0.92, y: 0.56, strength: 0.55 },
  { hour: 19, tint: [156, 128, 190], night: 0.6, glow: [214, 138, 210], x: 0.88, y: 0.66, strength: 0.32 },
  { hour: 20.5, ...NIGHT },
  { hour: 24, ...NIGHT },
];

/** One hour that shows each part of the day at its best. */
export const DAY_PARTS = { morning: 6.75, afternoon: 15.75, evening: 18, night: 22 } as const;
export type DayPart = keyof typeof DAY_PARTS;

/** The light at an hour from 0 to 24. Quarter hours only, so pictures aren't redrawn every minute. */
export function lightAt(hour: number): Light {
  const h = Math.floor(hour * 4) / 4;
  const next = Math.max(1, DAY.findIndex((moment) => moment.hour > h));
  const [a, b] = [DAY[next - 1]!, DAY[next]!];
  const t = (h - a.hour) / (b.hour - a.hour);
  const mix = (from: number, to: number) => from + (to - from) * t;
  const color = (from: Color, to: Color): Color => [Math.round(mix(from[0], to[0])), Math.round(mix(from[1], to[1])), Math.round(mix(from[2], to[2]))];
  return {
    tint: color(a.tint, b.tint),
    night: mix(a.night, b.night),
    glow: { color: color(a.glow, b.glow), x: mix(a.x, b.x), y: mix(a.y, b.y), strength: mix(a.strength, b.strength) },
  };
}
