import type { Progress } from "@grow/engine";
import { vineSummary } from "./words.ts";

/** Newcomers see a whole month of room to grow, not a single leaf. */
const FEWEST = 4;
const STEP = 40;

/** Weeks as a vine: a leaf for any workout, a flower for reaching the target. A quiet week is only a bud. */
export function Vine({ weeks, activeWeeks, month }: Pick<Progress, "weeks" | "activeWeeks" | "month">) {
  const count = Math.max(FEWEST, weeks.length);
  const width = count * STEP;
  const y = (i: number) => 26 + Math.sin(i * 1.3) * 4;
  const stem = Array.from({ length: count * 4 + 1 }, (_, i) => `${i ? "L" : "M"}${(i * STEP) / 4} ${y(i / 4 - 0.5).toFixed(1)}`).join("");
  const grown = ((weeks.length - 0.5) / count) * 100;
  return (
    <div className="vine">
      <span>Your weeks</span>
      <span>{vineSummary(activeWeeks, month)}</span>
      <svg viewBox={`0 0 ${width} 52`} role="img" aria-label={weeks.map((w) => `Week of ${w.start}: ${w.workouts} workouts${w.met ? ", goal met" : ""}`).join(". ")}>
        <path className="stem ahead" d={stem} />
        <path className="stem" d={stem} pathLength={100} strokeDasharray={`${grown} 100`} />
        {Array.from({ length: count }, (_, i) => {
          const week = weeks[i];
          const up = i % 2 ? -1 : 1;
          return (
            <g key={i} transform={`translate(${(i + 0.5) * STEP} ${y(i).toFixed(1)})`} className={!week ? "ahead" : i === weeks.length - 1 ? "now" : undefined}>
              {week && week.workouts > 0
                ? <path className="leaf" transform={`scale(1 ${up})`} d="M0 0C-13 -3 -16 -13 -14 -20C-4 -20 3 -12 0 0Z" />
                : <circle className="bud" r="3.5" />}
              {week?.met && (
                <g className="flower" transform={`translate(5 ${-6 * up})`}>
                  {[0, 72, 144, 216, 288].map((turn) => <circle key={turn} r="4" cy="-4.6" transform={`rotate(${turn})`} />)}
                  <circle className="heart" r="3" />
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
