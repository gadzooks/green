import type { TreeState } from "@grow/engine";
import type { Forest } from "./api.ts";

export interface Snapshot {
  tree: TreeState;
  /** Unix milliseconds of the last successful fetch. */
  fetchedAt: number;
}

const TOKEN = "grow.token";
/** Kept only so it can be copied into the widget. The server stores just its hash. */
const READ_TOKEN = "grow.readToken";
const SNAPSHOT = "grow.snapshot.2";
const FOREST = "grow.forest";
/** From before trees could be chosen. */
const OLD_SNAPSHOT = "grow.snapshot";

export const loadToken = () => localStorage.getItem(TOKEN);
export const loadReadToken = () => localStorage.getItem(READ_TOKEN);

export function saveTokens(token: string, readToken?: string) {
  // A different token may be a different person.
  if (loadToken() !== token) signOut();
  localStorage.setItem(TOKEN, token);
  if (readToken) localStorage.setItem(READ_TOKEN, readToken);
}

/** Asks the browser not to clear this site's storage when space runs low. */
export function keepStorage() {
  navigator.storage?.persist?.().catch(() => {});
}

/** Clears everything, so the next person on this device never sees the last one's tree. */
export function signOut() {
  for (const key of [TOKEN, READ_TOKEN, SNAPSHOT, OLD_SNAPSHOT, FOREST]) localStorage.removeItem(key);
}

export const saveSnapshot = (s: Snapshot) => localStorage.setItem(SNAPSHOT, JSON.stringify(s));

export const saveForestCopy = (forest: Forest) => localStorage.setItem(FOREST, JSON.stringify(forest));

function load<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

export function loadSnapshot(): Snapshot | null {
  localStorage.removeItem(OLD_SNAPSHOT);
  return load(SNAPSHOT);
}

/** The forest as last seen, so it opens at once and works offline. */
export const loadForestCopy = () => load<Forest>(FOREST);
