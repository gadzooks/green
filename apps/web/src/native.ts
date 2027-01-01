import { useEffect, useSyncExternalStore } from "react";
import type { AppleProof } from "./api.ts";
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
  | { type: "phoneSettings" }
  /** Asks for a `grow:apple` event. Only for an app that can do `apple`. */
  | { type: "apple"; nonce: string }
  /** Opens the phone's own screen about its health data. Only for an app that can do `health`. */
  | { type: "health"; units: "lb" | "kg" };
interface Bridge {
  webkit?: { messageHandlers?: { grow?: { postMessage(message: Message): void } } };
  /** Android web views only pass text. */
  growAndroid?: { postMessage(message: string): void };
  /** Set by the phone app before the page loads. Older builds don't have it. */
  growApp?: { can: string[] };
}

const bridge = globalThis as Bridge;
const iPhone = () => bridge.webkit?.messageHandlers?.grow;

/** Where the app around this page reads health data, or null in a browser. */
export const healthSource = () => (iPhone() ? "Apple Health" : bridge.growAndroid ? "Health Connect" : null);

export function tellApp(message: Message) {
  iPhone()?.postMessage(message);
  bridge.growAndroid?.postMessage(JSON.stringify(message));
}

/** Whether the app around this page is new enough for something. Never in a browser. */
export const appCan = (what: "apple" | "health") => healthSource() !== null && (bridge.growApp?.can.includes(what) ?? false);

type AppleReply = { state: "ok"; token: string } | { state: "cancelled" } | { state: "failed"; message: string };

/** Shows Apple's own sign-in sheet. Null if it was closed. Apple sees only the hash of the nonce, so its answer is no use without this page. */
export async function askApple(): Promise<AppleProof | { problem: string } | null> {
  const nonce = crypto.randomUUID() + crypto.randomUUID();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
  const hashed = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const reply = await new Promise<AppleReply>((resolve) => {
    addEventListener("grow:apple", (event) => resolve((event as CustomEvent<AppleReply>).detail), { once: true });
    tellApp({ type: "apple", nonce: hashed });
  });
  if (reply.state === "ok") return { token: reply.token, nonce };
  return reply.state === "failed" ? { problem: reply.message } : null;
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
