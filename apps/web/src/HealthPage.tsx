import { healthSource, tellApp, useHealthStatus } from "./native.ts";
import { healthSummary } from "./words.ts";

export function HealthPage() {
  const source = healthSource();
  const status = useHealthStatus();
  return (
    <>
      <p>Grow reads the last 7 days of workouts, steps, water, calories and weight from {source}. It never writes to it.</p>
      <p role="status">{healthSummary(status)}</p>
      <button className="secondary" disabled={status?.state === "syncing"} onClick={() => tellApp({ type: "sync" })}>Sync now</button>
      <p className="note">Something missing? {source === "Apple Health" ? "In the Health app, tap your picture, then Apps, then Grow, and check what it may read." : "Open Health Connect and check what Grow may read."} Anything you type into Grow wins over a synced total.</p>
    </>
  );
}
