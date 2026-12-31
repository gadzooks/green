import type { Forest, TreeState } from "@grow/engine";

export interface Snapshot {
  tree: TreeState;
  /** Unix milliseconds of the last successful fetch. */
  fetchedAt: number;
}

/** In admin mode nothing here is read or written, so made-up trees never replace the real copies. */
let testing = false;
export const isTesting = () => testing;
export const setTesting = (on: boolean) => {
  testing = on;
};
const save = (key: string, value: unknown) => {
  if (!testing) localStorage.setItem(key, JSON.stringify(value));
};

const TOKEN = "grow.token";
/** Kept only so it can be copied into the widget. The server stores just its hash. */
const READ_TOKEN = "grow.readToken";
const SNAPSHOT = "grow.snapshot.2";
const FOREST = "grow.forest.4";
/** From before finished trees could be planted, before cheers, and before several forests. */
const OLD_FORESTS = ["grow.forest", "grow.forest.2", "grow.forest.3"];
const LAST_WORKOUT = "grow.lastWorkout";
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
  for (const key of [TOKEN, READ_TOKEN, SNAPSHOT, OLD_SNAPSHOT, FOREST, ...OLD_FORESTS, LAST_WORKOUT]) localStorage.removeItem(key);
}

export const saveSnapshot = (s: Snapshot) => save(SNAPSHOT, s);

/** What to offer first next time. */
export interface LastWorkout {
  type: string;
  minutes: number;
}
export const saveLastWorkout = (workout: LastWorkout) => save(LAST_WORKOUT, workout);
export const loadLastWorkout = () => load<LastWorkout>(LAST_WORKOUT);

export const saveForestCopy = (forest: Forest) => save(FOREST, forest);

function load<T>(key: string): T | null {
  if (testing) return null;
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
export function loadForestCopy(): Forest | null {
  for (const key of OLD_FORESTS) localStorage.removeItem(key);
  return load(FOREST);
}
