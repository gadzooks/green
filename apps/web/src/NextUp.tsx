import { untilReward } from "@grow/engine";

function Present({ ready }: { ready: boolean }) {
  return (
    <svg className={ready ? "present ready" : "present"} viewBox="0 0 64 64" aria-hidden="true">
      <path className="box" d="M12 30h40v24a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3Z" />
      <path className="ribbon" d="M28 30h8v27h-8Z" />
      <g className="lid">
        <rect className="box" x="9" y="21" width="46" height="11" rx="2.5" />
        <path className="ribbon" d="M28 21h8v11h-8Z" />
        <path className="bow" d="M32 20C24 21 15 18 17 11s13-1 15 9ZM32 20c8 1 17-2 15-9s-13-1-15 9Z" />
      </g>
    </svg>
  );
}

/** A newcomer's first reward, before any workout. */
export function WelcomeGift({ onOpen }: { onOpen: () => void }) {
  return (
    <button className="next welcome" onClick={onOpen}>
      <Present ready />
      <span><strong>A gift for your new tree</strong>Tap to open it</span>
    </button>
  );
}

/** Promises something new without saying what, so it stays a surprise. */
export function NextUp({ growth }: { growth: number }) {
  const workouts = untilReward(growth);
  if (workouts === null) return null;
  return (
    <div className="next">
      <Present ready={workouts === 1} />
      <p><strong>{workouts === 1 ? "Your next workout" : `In ${workouts} workouts`}</strong>Something new is waiting for your tree</p>
    </div>
  );
}
