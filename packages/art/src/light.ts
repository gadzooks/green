import type { Light } from "./trees.js";

type Color = readonly [number, number, number];
/** Hour, tint and darkness. The hours between are blended. */
const DAY: readonly (readonly [number, Color, number])[] = [
  [0, [98, 112, 182], 1],
  [5, [98, 112, 182], 1],
  [6.75, [250, 196, 178], 0.15],
  [8.5, [255, 255, 255], 0],
  [16, [255, 255, 255], 0],
  [17.75, [255, 188, 142], 0.05],
  [19, [150, 128, 186], 0.6],
  [20.5, [98, 112, 182], 1],
  [24, [98, 112, 182], 1],
];

/** The light at an hour from 0 to 24. Quarter hours only, so pictures aren't redrawn every minute. */
export function lightAt(hour: number): Light {
  const h = Math.floor(hour * 4) / 4;
  const next = Math.max(1, DAY.findIndex(([at]) => at > h));
  const [from, a, dark] = DAY[next - 1]!;
  const [to, b, darker] = DAY[next]!;
  const t = (h - from) / (to - from);
  const mix = (i: 0 | 1 | 2) => Math.round(a[i] + (b[i] - a[i]) * t);
  return { tint: [mix(0), mix(1), mix(2)], night: dark + (darker - dark) * t };
}
