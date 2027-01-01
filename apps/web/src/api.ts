import type { DailyKind, Day, Forest, Progress, Settings, SettingsVersion, TreeKind, TreeState } from "@grow/engine";

export type Result<T> =
  | { kind: "ok"; data: T }
  | { kind: "unauthorized" }
  /** The token is valid but can only view the tree. */
  | { kind: "forbidden" }
  | { kind: "failed"; message: string };

async function send<T>(method: string, path: string, token?: string, body?: unknown): Promise<Result<T>> {
  let res: Response;
  try {
    res = await fetch(`/v1${path}`, {
      method,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    return { kind: "failed", message: "Can't reach the server" };
  }
  if (res.status === 401) return { kind: "unauthorized" };
  if (res.status === 403) return { kind: "forbidden" };
  try {
    const data = res.status === 204 ? undefined : await res.json();
    if (res.ok) return { kind: "ok", data: data as T };
    return { kind: "failed", message: (data as { error?: string }).error ?? `Server error ${res.status}` };
  } catch {
    return { kind: "failed", message: "The server sent an unreadable reply" };
  }
}

export interface Person {
  id: number;
  name: string;
}
export interface History {
  days: Day[];
  workouts: { id: number; date: string; minutes: number; type: string }[];
  weights: { date: string; kg: number }[];
}

export interface Session {
  readToken: string;
  writeToken: string;
}
export const joinWithCode = (code: string) => send<Session>("POST", "/join", undefined, { code });

/** Proof from Apple of who someone is, for one attempt. */
export interface AppleProof {
  token: string;
  nonce: string;
}
/** An Apple Account the server doesn't know answers `new`, and needs a name to start a tree. */
export const signInWithApple = (proof: AppleProof, name?: string) => send<Session | { new: true }>("POST", "/apple", undefined, { ...proof, name });

export const client = (token: string) => ({
  tree: () => send<TreeState>("GET", "/tree", token),
  me: () => send<{ name: string; owner: boolean; apple: boolean }>("GET", "/me", token),
  /** Lets this person back in with Apple later. */
  linkApple: (proof: AppleProof) => send<void>("PUT", "/me/apple", token, proof),
  /** Signs out this device only, with anything else that uses its tokens. */
  disconnect: () => send<void>("DELETE", "/session", token),
  settings: () => send<{ settings: SettingsVersion | null }>("GET", "/settings", token),
  progress: () => send<{ progress: Progress | null }>("GET", "/progress", token),
  saveSettings: (settings: Settings) => send<{ settings: SettingsVersion }>("PUT", "/settings", token, settings),
  history: (from: string, to: string) => send<History>("GET", `/history?from=${from}&to=${to}`, token),
  addWorkout: (workout: { start: string; minutes: number; type: string }) =>
    send<{ id: number }>("POST", "/workouts", token, workout),
  deleteWorkout: (id: number) => send<void>("DELETE", `/workouts/${id}`, token),
  setCalories: (date: string, kcal: number) => send<void>("PUT", `/calories/${date}`, token, { kcal }),
  setWeight: (date: string, kg: number) => send<void>("PUT", `/weight/${date}`, token, { kg }),
  setDaily: (kind: DailyKind, date: string, amount: number) => send<void>("PUT", `/daily/${kind}/${date}`, token, { amount }),
  /** One of your forests, or the first if you aren't in that one. */
  forest: (id: number | null) => send<Forest>("GET", id === null ? "/forest" : `/forest?id=${id}`, token),
  /** Your name everywhere, and what you share in this forest. Also accepts an invitation to it. */
  saveForest: (id: number, name: string, sharing: "growth" | "leaves") => send<void>("PUT", "/forest", token, { id, name, sharing }),
  startForest: (name: string) => send<{ id: number }>("POST", "/forests", token, { name }),
  renameForest: (id: number, name: string) => send<void>("PUT", `/forests/${id}`, token, { name }),
  /** For everyone in it. Only for a forest you started. */
  deleteForest: (id: number) => send<void>("DELETE", `/forests/${id}`, token),
  /** Also turns down an invitation. */
  leaveForest: (id: number) => send<void>("DELETE", `/forests/${id}/me`, token),
  inviteMember: (id: number, personId: number) => send<void>("POST", `/forests/${id}/members`, token, { personId }),
  removeMember: (id: number, person: Person) => send<void>("DELETE", `/forests/${id}/members/${person.id}`, token, { name: person.name }),
  /** Turns an invitation link into an invitation for someone who already has a tree. */
  useCode: (code: string) => send<void>("POST", "/forests/code", token, { code }),
  /** One tap, once a day for each friend. Only they see it. */
  cheer: (personId: number) => send<void>("POST", "/cheers", token, { personId }),
  /** Plants the finished tree for good and starts a seed of this kind. */
  plant: (tree: TreeKind) => send<void>("POST", "/plantings", token, { tree }),
  people: () => send<{ people: Person[] }>("GET", "/people", token),
  removePerson: ({ id, name }: Person) => send<void>("DELETE", `/people/${id}`, token, { name }),
  deleteMe: () => send<void>("DELETE", "/me", token),
  invite: (who: { name: string; forestId: number } | { personId: number }) =>
    send<{ code: string; name: string }>("POST", "/invites", token, who),
});
export type Client = ReturnType<typeof client>;

/** The code follows a #, which browsers never send, so it stays out of server logs. */
export const inviteLink = (origin: string, code: string) => `${origin}/#join=${code}`;
/** Opens the iPhone app, which joins with the code. `InviteLink` in ios/GrowKit reads it. */
export const appInviteLink = (code: string) => `grow://join?code=${code}`;
/** The TestFlight group's public link. While it is null, invitations offer the Home Screen instead. */
export const TESTFLIGHT_URL: string | null = null;
/** Carries an invitation to another page. What follows the # never reaches the server. */
export const withCode = (path: string, code: string | null) => (code ? `${path}#join=${code}` : path);
export const codeFromHash = (hash: string) => /^#join=([A-Za-z0-9-]{12,20})$/.exec(hash)?.[1] ?? null;

/** What someone typed on the connect screen: a 12-character invite code or a token. */
export function readCredential(input: string): { code: string } | { token: string } | null {
  const value = input.trim();
  const letters = value.replace(/[\s-]/g, "");
  if (/^[A-Za-z0-9]{12}$/.test(letters)) return { code: letters };
  // Only characters the server accepts. Others would make fetch throw as if offline.
  return /^[A-Za-z0-9._~+/-]+=*$/.test(value) ? { token: value } : null;
}
