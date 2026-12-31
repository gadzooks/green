import { useSyncExternalStore } from "react";

/** What the phone app says about its health sync. The iPhone app is in ios/. An Android one is planned. */
export type HealthStatus =
  | { state: "syncing" }
  /** `found` counts what was read. An iPhone never says if access was refused, so that also looks like nothing. */
  | { state: "ok"; at: number; found: { workouts: number; steps: number; water: number; calories: number; weights: number } }
  | { state: "failed"; message: string };

type Message = { type: "connect"; token: string } | { type: "disconnect" } | { type: "sync" };
interface Bridge {
  webkit?: { messageHandlers?: { grow?: { postMessage(message: Message): void } } };
  /** Android web views only pass text. */
  growAndroid?: { postMessage(message: string): void };
}

const bridge = globalThis as Bridge;
const iPhone = () => bridge.webkit?.messageHandlers?.grow;

/** Where the app around this page reads health data, or null in a browser. */
export const healthSource = () => (iPhone() ? "Apple Health" : bridge.growAndroid ? "Health Connect" : null);

export function tellApp(message: Message) {
  iPhone()?.postMessage(message);
  bridge.growAndroid?.postMessage(JSON.stringify(message));
}

let status: HealthStatus | null = null;
const EVENT = "grow:health";
globalThis.addEventListener?.(EVENT, (event) => {
  status = (event as CustomEvent<HealthStatus>).detail;
});

const subscribe = (changed: () => void) => {
  addEventListener(EVENT, changed);
  return () => removeEventListener(EVENT, changed);
};
/** Null until the first sync starts. */
export const useHealthStatus = () => useSyncExternalStore(subscribe, () => status);
