import { useEffect, useSyncExternalStore } from "react";
import { isTesting } from "./storage.ts";

/** What the phone app says about its health sync. The iPhone app is in ios/. An Android one is planned. */
export type HealthStatus =
  | { state: "syncing" }
  /** `found` counts what was read. An iPhone never says if access was refused, so that also looks like nothing. */
  | { state: "ok"; at: number; found: { workouts: number; steps: number; water: number; calories: number; weights: number } }
  | { state: "failed"; message: string };

/** What the phone may notify about. It is kept on the phone, and the server never sees it. */
export interface Notices {
  /** When a synced workout grew the tree. */
  grew: boolean;
  /** Days with a reminder to move, 0 for Sunday to 6. None means no reminders. */
  days: number[];
  /** Like 17:30. */
  time: string;
  /** `no` means notifications were refused, which only the phone's own settings can change. */
  allowed: "yes" | "no" | "unasked";
}

/** Every value is text, because that is all the iPhone app accepts. Older apps ignore types they don't know. */
type Message =
  | { type: "connect"; token: string }
  | { type: "disconnect" }
  | { type: "sync" }
  /** Asks for a `grow:notices` event. An app too old for notifications never answers. */
  | { type: "notices" }
  | { type: "notify"; grew: "yes" | "no"; days: string; time: string }
  /** The tree the person has now seen, and what it might say in the next reminders, one on each line. */
  | { type: "seen"; growth: string; moved: "yes" | "no"; lines: string }
  | { type: "phoneSettings" };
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
globalThis.addEventListener?.("grow:health", (event) => {
  status = (event as CustomEvent<HealthStatus>).detail;
});
let notices: Notices | null = null;
globalThis.addEventListener?.("grow:notices", (event) => {
  notices = (event as CustomEvent<Notices>).detail;
});

const subscribeTo = (event: string) => (changed: () => void) => {
  addEventListener(event, changed);
  return () => removeEventListener(event, changed);
};
const onHealth = subscribeTo("grow:health");
const onNotices = subscribeTo("grow:notices");

/** Null until the first sync starts. */
export const useHealthStatus = () => useSyncExternalStore(onHealth, () => status);

/** Null in a browser, in admin mode, and in an app too old for notifications. */
export function useNotices(): Notices | null {
  useEffect(() => {
    if (!isTesting()) tellApp({ type: "notices" });
  }, []);
  const current = useSyncExternalStore(onNotices, () => notices);
  return isTesting() ? null : current;
}

export const saveNotices = ({ grew, days, time }: Omit<Notices, "allowed">) =>
  tellApp({ type: "notify", grew: grew ? "yes" : "no", days: days.join(","), time });
