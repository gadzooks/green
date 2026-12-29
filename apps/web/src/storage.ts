import type { TreeState } from "@grow/engine";

export interface Snapshot {
  tree: TreeState;
  /** Unix milliseconds of the last successful fetch. */
  fetchedAt: number;
}

const TOKEN = "grow.token";
const SNAPSHOT = "grow.snapshot";

export const loadToken = () => localStorage.getItem(TOKEN);
export const saveToken = (token: string) => localStorage.setItem(TOKEN, token);
export const clearToken = () => localStorage.removeItem(TOKEN);

export const saveSnapshot = (s: Snapshot) => localStorage.setItem(SNAPSHOT, JSON.stringify(s));

export function loadSnapshot(): Snapshot | null {
  try {
    return JSON.parse(localStorage.getItem(SNAPSHOT) ?? "null");
  } catch {
    return null;
  }
}
