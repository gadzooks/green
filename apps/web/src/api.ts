import type { TreeState } from "@grow/engine";

export type TreeResult =
  | { kind: "ok"; tree: TreeState }
  | { kind: "unauthorized" }
  | { kind: "failed"; message: string };

/** Same characters the server accepts. Others would make fetch throw as if offline. */
export const isTokenShaped = (token: string) => /^[A-Za-z0-9._~+/-]+=*$/.test(token);

export async function fetchTree(token: string): Promise<TreeResult> {
  let res: Response;
  try {
    res = await fetch("/v1/tree", { headers: { authorization: `Bearer ${token}` } });
  } catch {
    return { kind: "failed", message: "Can't reach the server" };
  }
  if (res.status === 401) return { kind: "unauthorized" };
  if (!res.ok) return { kind: "failed", message: `Server error ${res.status}` };
  try {
    return { kind: "ok", tree: await res.json() };
  } catch {
    return { kind: "failed", message: "The server sent an unreadable reply" };
  }
}
