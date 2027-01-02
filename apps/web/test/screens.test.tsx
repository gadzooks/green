// @vitest-environment jsdom
import { setStill } from "./browser.ts";
import { addDays, CONFIG, DEFAULT_SETTINGS, dateIn, type Forest, type ForestTree } from "@grow/engine";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Client, Result } from "../src/api.ts";
import { createSandbox, type Sandbox } from "../src/sandbox.ts";
import { loadForestCopy, loadLastWorkout, loadReadToken, loadSnapshot, loadToken, saveSnapshot, saveTokens, setTesting } from "../src/storage.ts";

const { App, Grow } = await import("../src/App.tsx");
const { isAbout, Landing } = await import("../src/Landing.tsx");
const { Demo, isDemo } = await import("../src/Demo.tsx");
const { FamilyPage } = await import("../src/FamilyPage.tsx");
const { LogButtons } = await import("../src/LogButtons.tsx");
const { People } = await import("../src/People.tsx");
const { RecentDays } = await import("../src/RecentDays.tsx");
const { Shy } = await import("../src/shy.ts");
const { SettingsScreen } = await import("../src/SettingsScreen.tsx");
const { PlantDialog } = await import("../src/TreeExtras.tsx");

const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = () => dateIn(ZONE, Date.now());
const SETTINGS = { ...DEFAULT_SETTINGS, timezone: ZONE };
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));
/** Buttons inside a dialog that jsdom would call hidden. */
const pressHidden = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name, hidden: true }));
const ok = <T,>(data: T): Promise<Result<T>> => Promise.resolve({ kind: "ok", data });
const failed = (message: string): Promise<Result<never>> => Promise.resolve({ kind: "failed", message });
const refused = (): Promise<Result<never>> => Promise.resolve({ kind: "unauthorized" });

afterEach(() => setTesting(false));

/** The real screens on a pretend account. */
async function open(prepare: (sandbox: Sandbox) => void = () => {}, change: Partial<Client> = {}) {
  saveTokens("secret");
  const sandbox = createSandbox();
  prepare(sandbox);
  Object.assign(sandbox.api, change);
  const onLeave = vi.fn();
  const onAdmin = vi.fn();
  render(<Grow token="secret" sandbox={sandbox} onLeave={onLeave} onAdmin={onAdmin} />);
  await waitFor(() => expect(screen.queryByText("Loading your tree")).toBeNull());
  // The screen can show a moment before its touch listeners are attached.
  await act(async () => {});
  return { sandbox, onLeave, onAdmin };
}

/** A server that knows one person, answering the calls the app really sends. */
function serve(replies: Record<string, (body: any) => Response | object | undefined> = {}) {
  const sandbox = createSandbox();
  sandbox.grow(4);
  const calls: { call: string; token: string | undefined; body: any }[] = [];
  vi.stubGlobal("fetch", async (path: string, init: { method: string; headers: Record<string, string>; body?: string }) => {
    const call = `${init.method} ${path.replace("/v1", "").replace(/\?.*/, "")}`;
    const body = init.body && JSON.parse(init.body);
    calls.push({ call, token: init.headers.authorization?.replace("Bearer ", ""), body });
    const reply = await replies[call]?.(body);
    if (reply instanceof Response) return reply;
    if (reply) return Response.json(reply);
    const { api } = sandbox;
    const known: Record<string, () => Promise<Result<unknown>>> = {
      "GET /tree": api.tree, "GET /settings": api.settings, "GET /progress": api.progress, "GET /forest": () => api.forest(null),
      "GET /me": () => ok({ name: "Alex", owner: true }), "GET /people": () => ok({ people: [{ id: 2, name: "Sam" }] }),
      "GET /history": () => api.history("2000-01-01", "2100-01-01"),
    };
    const result = await known[call]?.();
    return result?.kind === "ok" ? Response.json(result.data) : new Response(null, { status: 204 });
  });
  return { calls, sandbox, sent: (call: string) => calls.filter((one) => one.call === call) };
}

describe("the landing page", () => {
  it("greets a visitor, without contacting the server, and leads to the demo or an invitation", async () => {
    const { calls } = serve();
    render(<App />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/^Grow a.tree with every workout$/);
    expect(screen.getAllByRole("link", { name: "Try the demo" })[0]!.getAttribute("href")).toBe("/demo");
    expect(screen.getAllByRole("link", { name: "I have an invitation" })[0]!.getAttribute("href")).toBe("/join");
    expect(screen.getByRole("img", { name: /^An oak/ })).toBeTruthy();
    expect(calls).toEqual([]);
  });

  it("welcomes someone invited, and joins only once they choose to", () => {
    const { calls } = serve();
    render(<App />);
    act(() => {
      history.replaceState(null, "", "/#join=ABCD-EFGH-JK23");
      dispatchEvent(new Event("hashchange"));
    });
    expect(screen.getByText(/^You're invited/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "I have an invitation" })).toBeNull();
    // Both keep the code, so a look at the demo doesn't lose it.
    expect(screen.getAllByRole("link", { name: "Join the forest" })[0]!.getAttribute("href")).toBe("/join#join=ABCD-EFGH-JK23");
    expect(screen.getAllByRole("link", { name: "Try the demo" })[0]!.getAttribute("href")).toBe("/demo#join=ABCD-EFGH-JK23");
    expect(calls).toEqual([]);
  });

  it("keeps the code when an iPhone adds this page to the Home Screen", () => {
    vi.stubGlobal("navigator", { ...navigator, userAgent: "iPhone", serviceWorker: undefined });
    document.head.innerHTML = '<link rel="manifest" href="/manifest.webmanifest">';
    const { unmount } = render(<App />);
    expect(document.querySelector('link[rel="manifest"]')).toBeTruthy();
    unmount();
    history.replaceState(null, "", "/#join=ABCD-EFGH-JK23");
    render(<App />);
    expect(document.querySelector('link[rel="manifest"]')).toBeNull();
  });

  it("joins straight away in the installed app", async () => {
    vi.stubGlobal("webkit", { messageHandlers: { grow: { postMessage: () => {} } } });
    history.replaceState(null, "", "/#join=ABCD-EFGH-JK23");
    const { sent } = serve({ "POST /join": () => ({ readToken: "r", writeToken: "w" }) });
    render(<App />);
    expect(await screen.findByRole("region", { name: "Forest" })).toBeTruthy();
    expect(sent("POST /join")).toHaveLength(1);
  });

  it("never stands between someone and their tree", async () => {
    // The iPhone app and the Home Screen app are already installed, so they ask for the invitation.
    vi.stubGlobal("webkit", { messageHandlers: { grow: { postMessage: () => {} } } });
    const { unmount } = render(<App />);
    expect(screen.getByLabelText("Invite code")).toBeTruthy();
    unmount();
    vi.unstubAllGlobals();
    saveTokens("w");
    serve();
    render(<App />);
    expect(await screen.findByRole("region", { name: "Forest" })).toBeTruthy();
  });

  it("is always at /about, where someone signed in can open their forest", () => {
    expect(["/about", "/about/", "/", "/aboutus"].map(isAbout)).toEqual([true, true, false, false]);
    saveTokens("w");
    render(<Landing />);
    expect(screen.getAllByRole("link", { name: "Open your forest" })[0]!.getAttribute("href")).toBe("/");
    expect(screen.queryByRole("link", { name: "I have an invitation" })).toBeNull();
  });
});

describe("the story on the landing page", () => {
  const current = () => screen.getByRole("group", { name: "Parts of the story" }).querySelector("[aria-current=true]")!.getAttribute("aria-label");
  const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
  const play = () => {
    setStill(false);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    // Drawing half a minute of frames is slow, and the test without motion draws every kind of scene.
    vi.stubGlobal("requestAnimationFrame", () => 0);
    render(<Landing />);
  };

  it("grows a tree from a seed by itself, then waits when paused", async () => {
    play();
    expect(screen.getByText("Seed, 0 workouts")).toBeTruthy();
    await wait(2100);
    expect(screen.getByText("Sprout, 2 workouts")).toBeTruthy();
    fireEvent.click(button("Pause"));
    await wait(10_000);
    expect(screen.getByText("Sprout, 2 workouts")).toBeTruthy();
    fireEvent.click(button("Play"));
    await wait(2100);
    expect(screen.getByText(/, 6 workouts$/)).toBeTruthy();
  });

  it("shows the other kinds fully grown, then the forest and cheers, and starts over", async () => {
    play();
    fireEvent.click(button("Kinds of tree"));
    for (const kind of ["Giant sequoia", "Rainforest tree", "Cypress", "Banyan"]) {
      expect(screen.getByText(`${kind}, fully grown`)).toBeTruthy();
      await wait(2400);
    }
    expect(current()).toBe("Family forest");
    fireEvent.click(button("Family forest"));
    await wait(100);
    for (const name of ["You", "Maya", "Theo", "Priya"]) expect(screen.getByText(name)).toBeTruthy();
    // It is only a picture here.
    expect(screen.queryByRole("button", { name: /see it up close/ })).toBeNull();
    for (let i = 0; i < 3; i++) await wait(2300);
    expect(current()).toBe("Cheers");
    expect(screen.getByText("Theo cheered for you")).toBeTruthy();
    await wait(3000);
    expect(screen.getByText("Maya cheered for you")).toBeTruthy();
    await wait(3000);
    expect(current()).toBe("Growing");
  });

  it("rests while the page is hidden", async () => {
    play();
    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    fireEvent(document, new Event("visibilitychange"));
    await wait(10_000);
    expect(screen.getByText("Seed, 0 workouts")).toBeTruthy();
    hidden.mockRestore();
    fireEvent(document, new Event("visibilitychange"));
    await wait(2100);
    expect(screen.getByText("Sprout, 2 workouts")).toBeTruthy();
  });

  it("stands still for someone who wants less motion, with every part a tap away", () => {
    render(<Landing />);
    expect(screen.getByText("Ancient oak, 80 workouts")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^(Pause|Play)$/ })).toBeNull();
    fireEvent.click(button("Family forest"));
    expect(screen.getByText("Grow a forest together")).toBeTruthy();
    fireEvent.click(button("Cheers"));
    expect(screen.getByText("Maya cheered for you")).toBeTruthy();
  });
});

describe("connecting", () => {
  it("joins with a typed code, then keeps both tokens and tells the phone app", async () => {
    const told: any[] = [];
    vi.stubGlobal("webkit", { messageHandlers: { grow: { postMessage: (message: any) => told.push(message) } } });
    const { sent } = serve({ "POST /join": () => ({ readToken: "r", writeToken: "w" }) });
    history.replaceState(null, "", "/join");
    render(<App />);
    await userEvent.type(screen.getByLabelText("Invite code"), "abcd-efgh-jk23");
    await press("Join the forest");
    await screen.findByRole("region", { name: "Forest" });
    expect(sent("POST /join")).toMatchObject([{ body: { code: "abcdefghjk23" }, token: undefined }]);
    expect([loadToken(), loadReadToken()]).toEqual(["w", "r"]);
    expect(told[0]).toEqual({ type: "disconnect" });
    await waitFor(() => expect(told).toContainEqual({ type: "connect", token: "w" }));
  });

  it("joins by itself after an invited person chooses to, once, and forgets the code", async () => {
    history.replaceState(null, "", "/join#join=ABCD-EFGH-JK23");
    const { sent } = serve({ "POST /join": () => ({ readToken: "r", writeToken: "w" }) });
    render(<App />);
    await screen.findByRole("region", { name: "Forest" });
    expect(sent("POST /join")).toHaveLength(1);
    expect(location.hash).toBe("");
  });

  it("offers the app instead of spending the code in Safari on an iPhone", async () => {
    vi.stubGlobal("navigator", { ...navigator, userAgent: "iPhone", serviceWorker: undefined });
    history.replaceState(null, "", "/join#join=ABCD-EFGH-JK23");
    const { calls } = serve({ "POST /join": () => ({ readToken: "r", writeToken: "w" }) });
    render(<App />);
    expect(screen.getByRole("link", { name: "I already have the FitGrove app" }).getAttribute("href")).toBe("grow://join?code=ABCD-EFGH-JK23");
    expect(calls).toEqual([]);
    fireEvent.click(button("Use it in the browser instead"));
    await screen.findByRole("region", { name: "Forest" });
  });

  it("explains a wrong code, and text that is neither a code nor a token", async () => {
    serve({ "POST /join": () => Response.json({ error: "That code is wrong" }, { status: 400 }) });
    history.replaceState(null, "", "/join");
    render(<App />);
    const box = screen.getByLabelText("Invite code");
    await userEvent.type(box, "two words");
    await press("Join the forest");
    expect(screen.getByRole("alert").textContent).toContain("isn't an invite code");
    await userEvent.clear(box);
    await userEvent.type(box, "ABCDEFGHJK23");
    await press("Join the forest");
    expect(await screen.findByText("That code is wrong")).toBeTruthy();
    expect(loadToken()).toBeNull();
  });

  it("still takes a token, under other ways to connect", async () => {
    serve();
    history.replaceState(null, "", "/join");
    render(<App />);
    fireEvent.click(screen.getByText("Other ways to connect"));
    await userEvent.type(screen.getByLabelText("Token"), "secret-token");
    await press("Connect");
    await screen.findByRole("region", { name: "Forest" });
    expect(loadToken()).toBe("secret-token");
  });

  it("asks again after the server rejects a token twice, without forgetting it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    saveTokens("old", "read");
    serve(Object.fromEntries(["tree", "settings", "progress", "forest"].map((path) => [`GET /${path}`, () => new Response("{}", { status: 401 })])));
    render(<App />);
    await act(() => vi.advanceTimersByTimeAsync(2500));
    expect(screen.getByLabelText("Invite code")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("rejected");
    expect(loadToken()).toBe("old");
  });

  it("never shows the last person's tree to someone else on the same device", async () => {
    saveTokens("sam", "sam-read");
    saveSnapshot({ tree: (await createSandbox().api.tree() as { data: any }).data, fetchedAt: Date.now() });
    // The same person again, such as after a rejected token, keeps their copy.
    saveTokens("sam");
    expect([loadSnapshot() !== null, loadReadToken()]).toEqual([true, "sam-read"]);
    saveTokens("kim");
    expect([loadToken(), loadSnapshot(), loadReadToken()]).toEqual(["kim", null, null]);
  });

  it("disconnects even when the server never answers", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    saveTokens("w", "r");
    serve({ "DELETE /session": () => new Promise(() => {}) });
    render(<App />);
    await pressHidden(/^Privacy and data/);
    await press("Disconnect this device");
    await press("Disconnect");
    await act(() => vi.advanceTimersByTimeAsync(5100));
    expect(await screen.findByLabelText("Invite code")).toBeTruthy();
    expect(localStorage.length).toBe(0);
  });

  it("shows only the tree to a read token", async () => {
    saveTokens("read-only");
    const no = () => new Response("{}", { status: 403 });
    serve({ "GET /settings": no, "GET /progress": no, "GET /forest": no });
    render(<App />);
    await screen.findByRole("region", { name: "Your tree" });
    expect(screen.queryByText("Log a workout")).toBeNull();
    expect(screen.queryByRole("button", { name: "Back to the forest" })).toBeNull();
  });

  it("disconnects only after asking, and leaves nothing on the device", async () => {
    saveTokens("w", "r");
    const { sent } = serve();
    render(<App />);
    await pressHidden(/^Privacy and data/);
    await press("Disconnect this device");
    await press("Stay connected");
    await press("Disconnect this device");
    expect(sent("DELETE /session")).toEqual([]);
    await press("Disconnect");
    expect(await screen.findByLabelText("Invite code")).toBeTruthy();
    expect(sent("DELETE /session")).toMatchObject([{ token: "w" }]);
    expect(localStorage.length).toBe(0);
  });
});

describe("Apple", () => {
  type Reply = { state: "ok"; token: string } | { state: "cancelled" } | { state: "failed"; message: string };
  /** An iPhone app that can sign in with Apple, and how its sheet was answered. */
  const phone = (...replies: Reply[]) => {
    const told: any[] = [];
    vi.stubGlobal("growApp", { can: ["apple", "health"] });
    vi.stubGlobal("webkit", { messageHandlers: { grow: { postMessage: (message: any) => {
      told.push(message);
      if (message.type === "apple") setTimeout(() => act(() => void dispatchEvent(new CustomEvent("grow:apple", { detail: replies.shift() }))));
    } } } });
    return { told };
  };
  const hashed = async (text: string) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))).toString("hex");

  it("starts a tree with only a name, and shows Apple just the hash of the nonce", async () => {
    const { told } = phone({ state: "ok", token: "from-apple" });
    const { sent } = serve({ "POST /apple": (body) => (body.name ? { readToken: "r", writeToken: "w" } : { new: true }) });
    render(<App />);
    expect(screen.queryByLabelText("Invite code")).toBeNull();
    await press("Continue with Apple");
    await userEvent.type(await screen.findByLabelText("Your name"), "Sam");
    await press("Start my tree");
    await screen.findByRole("region", { name: "Forest" });
    const [first, second] = sent("POST /apple").map((one) => one.body);
    expect(second).toEqual({ ...first, name: "Sam" });
    expect(told.find((one) => one.type === "apple").nonce).toBe(await hashed(first.nonce));
    expect([loadToken(), loadReadToken()]).toEqual(["w", "r"]);
  });

  it("brings back someone it knows without asking anything", async () => {
    phone({ state: "ok", token: "from-apple" });
    const { sent } = serve({ "POST /apple": () => ({ readToken: "r", writeToken: "w" }) });
    render(<App />);
    await press("Continue with Apple");
    await screen.findByRole("region", { name: "Forest" });
    expect(sent("POST /apple")).toHaveLength(1);
  });

  it("says nothing when the sheet is closed, and explains anything else", async () => {
    phone({ state: "cancelled" }, { state: "failed", message: "No Apple Account on this phone" }, { state: "ok", token: "t" }, { state: "ok", token: "t" });
    const replies: (object | Response)[] = [Response.json({ error: "FitGrove is full for now" }, { status: 400 }), { new: true }];
    serve({ "POST /apple": () => replies.shift() });
    render(<App />);
    await press("Continue with Apple");
    await waitFor(() => expect((button("Continue with Apple") as HTMLButtonElement).disabled).toBe(false));
    expect(screen.getByRole("alert").textContent).toBe("");
    await press("Continue with Apple");
    expect(await screen.findByText("No Apple Account on this phone")).toBeTruthy();
    await press("Continue with Apple");
    expect(await screen.findByText("FitGrove is full for now")).toBeTruthy();
    await press("Continue with Apple");
    await screen.findByLabelText("Your name");
    await press("Back");
    await press("I have an invitation");
    expect(screen.getByLabelText("Invite code")).toBeTruthy();
  });

  it("isn't offered by a browser or an older app", () => {
    vi.stubGlobal("webkit", { messageHandlers: { grow: { postMessage: () => {} } } });
    render(<App />);
    expect(screen.queryByRole("button", { name: "Continue with Apple" })).toBeNull();
    expect(screen.getByLabelText("Invite code")).toBeTruthy();
  });

  it("protects a tree that began with an invitation", async () => {
    phone({ state: "ok", token: "t" }, { state: "ok", token: "t" });
    saveTokens("w");
    let taken = true;
    const { sent } = serve({
      "GET /me": () => ({ name: "Sam", owner: false, apple: false }),
      "PUT /me/apple": () => (taken ? Response.json({ error: "That Apple Account already has a tree" }, { status: 400 }) : undefined),
    });
    render(<App />);
    await pressHidden(/^Privacy and data/);
    await press("Continue with Apple");
    expect(await screen.findByText("That Apple Account already has a tree")).toBeTruthy();
    taken = false;
    await press("Continue with Apple");
    expect(await screen.findByText(/^Your tree is protected/)).toBeTruthy();
    expect(sent("PUT /me/apple").at(-1)).toMatchObject({ token: "w", body: { token: "t", nonce: expect.any(String) } });
  });

  it("tells someone who deletes their tree how to remove FitGrove from Apple too", async () => {
    saveTokens("w");
    serve({ "GET /me": () => ({ name: "Sam", owner: false, apple: true }) });
    render(<App />);
    await pressHidden(/^Privacy and data/);
    await press("Delete my tree and data");
    expect(screen.getByText(/Sign in with Apple, then FitGrove/)).toBeTruthy();
  });

  it("opens the phone's own Health screen over the page", async () => {
    const { told } = phone();
    saveTokens("w");
    serve();
    render(<App />);
    await pressHidden(/^Apple Health/);
    expect(told).toContainEqual({ type: "health", units: "lb" });
    expect(screen.getByRole("region", { name: "Forest" })).toBeTruthy();
  });
});

describe("the owner", () => {
  it("opens admin mode without sending or saving anything, then gets the real tree back", async () => {
    saveTokens("w");
    const { calls } = serve();
    render(<App />);
    await pressHidden(/^Admin mode/);
    const panel = await screen.findByRole("complementary", { name: "Admin mode" });
    const [before, saved] = [calls.length, JSON.stringify(localStorage)];
    for (const name of ["One more workout", "Next day", "Skip a week", "Drink water", "All five trees side by side", "Oak", "Winter", "Night", "Wilting", "Starting", "Full", "Fox", "None", "3", "A friend cheers for you", "Play the whole story", "Stop"]) {
      await userEvent.click(within(panel).getByRole("button", { name }));
    }
    fireEvent.change(within(panel).getByRole("slider", { name: "Workouts" }), { target: { value: "50" } });
    await userEvent.click(within(panel).getByRole("button", { name: /^Come back after a week/ }));
    await userEvent.click(within(panel).getByRole("button", { name: "Controls" }));
    await userEvent.click(within(panel).getByRole("button", { name: "Start as a new person" }));
    expect(await screen.findByRole("heading", { name: "Choose your tree" })).toBeTruthy();
    expect(calls.length).toBe(before);
    expect(JSON.stringify(localStorage)).toBe(saved);
    await userEvent.click(within(panel).getByRole("button", { name: "Leave" }));
    expect(await screen.findByRole("region", { name: "Forest" })).toBeTruthy();
    expect(document.body.className).toBe("");
  });

  it("replaces lost access, and removes someone only after asking", async () => {
    const api = {
      people: vi.fn(() => ok({ people: [{ id: 2, name: "Sam" }] })),
      invite: vi.fn(() => ok({ code: "ABCD-EFGH-JK23", name: "Sam" })),
      removePerson: vi.fn(() => ok(undefined)),
    };
    const share = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, share });
    render(<People api={api as unknown as Client} />);
    fireEvent.click(await screen.findByRole("button", { name: "Replace lost access" }));
    await waitFor(() => expect(api.invite).toHaveBeenCalledWith({ personId: 2 }));
    fireEvent.click(await screen.findByRole("button", { name: "Send invitation" }));
    expect(share).toHaveBeenCalledWith({ text: expect.stringContaining("/#join=ABCD-EFGH-JK23") });
    fireEvent.click(button("Remove Sam"));
    fireEvent.click(button("Keep them"));
    expect(api.removePerson).not.toHaveBeenCalled();
    fireEvent.click(button("Remove Sam"));
    fireEvent.click(button("Delete for good"));
    await waitFor(() => expect(api.removePerson).toHaveBeenCalledWith({ id: 2, name: "Sam" }));
  });

  it("says why an invitation or removal failed", async () => {
    const api = { people: () => ok({ people: [{ id: 2, name: "Sam" }] }), invite: () => failed("Server is busy"), removePerson: refused };
    render(<People api={api as unknown as Client} />);
    fireEvent.click(await screen.findByRole("button", { name: "Replace lost access" }));
    expect(await screen.findByText("Server is busy")).toBeTruthy();
    fireEvent.click(button("Remove Sam"));
    fireEvent.click(button("Delete for good"));
    expect(await screen.findByText("Only the owner can remove people")).toBeTruthy();
  });
});

describe("the demo", () => {
  it("has its own address", () => {
    expect(["/demo", "/demo/", "/", "/demos", "/v1/demo"].map(isDemo)).toEqual([true, true, false, false, false]);
  });

  it("needs no account, and never contacts the server or the phone app", async () => {
    const told = vi.fn();
    const fetch = vi.fn();
    vi.stubGlobal("webkit", { messageHandlers: { grow: { postMessage: told } } });
    vi.stubGlobal("fetch", fetch);
    render(<Demo />);
    expect(await screen.findByText("4 trees growing")).toBeTruthy();
    await press(/^Drink a glass/);
    await press("Watch it grow");
    await press("Stop");
    await press("Controls");
    await press("One more workout");
    expect(button("Exit demo")).toBeTruthy();
    // Nothing here belongs to a real account.
    for (const name of [/^People/, /^Admin mode/, /^Privacy and data/, /^Widget and watch/, /^About FitGrove/]) expect(screen.queryByRole("button", { name, hidden: true })).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(told).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it("grows one tree, then shows every kind fully grown, and can start over", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<Demo />);
    await screen.findByText("4 trees growing");
    fireEvent.click(button("Watch it grow"));
    const end = () => screen.queryByText("5 trees growing");
    for (let i = 0; i < 9 && !end(); i++) await act(async () => void (await vi.advanceTimersByTimeAsync(2600)));
    expect(end()).toBeTruthy();
    fireEvent.click(button("Watch it grow"));
    expect(await screen.findByText("4 trees growing")).toBeTruthy();
  });

  it("leaves the saved tree of someone who is signed in alone", async () => {
    saveTokens("w", "r");
    saveSnapshot({ tree: (await createSandbox().api.tree() as { data: any }).data, fetchedAt: 1 });
    const saved = JSON.stringify(localStorage);
    render(<Demo />);
    await screen.findByText("4 trees growing");
    await press(/^Log a workout/);
    await press(/^Send 30 minutes/);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(JSON.stringify(localStorage)).toBe(saved);
  });
});

describe("a newcomer", () => {
  it("chooses a tree and goals, then opens the first gift", async () => {
    const { sandbox } = await open((s) => s.newcomer());
    expect(await screen.findByRole("heading", { name: "Choose your tree" })).toBeTruthy();
    await press("Oak");
    await press("Autumn");
    await userEvent.click(screen.getByLabelText("Drinking water"));
    await press("Plant it");
    await press(/A gift for your new tree/);
    expect(await screen.findByText(/watering can/i)).toBeTruthy();
    expect(sandbox.look()).toMatchObject({ tree: "oak", season: "golden", leafGoals: ["water"] });
  });
});

describe("goals", () => {
  const save = (result: () => Promise<Result<any>> = () => ok({})) => {
    const saveSettings = vi.fn((_: object) => result());
    const onSaved = vi.fn();
    render(<SettingsScreen api={{ saveSettings } as unknown as Client} settings={{ ...SETTINGS, leafGoals: ["weight", "water"], goalWeightKg: 80 }} onSaved={onSaved} onBack={() => {}} />);
    return { saveSettings, onSaved };
  };

  it("converts units without changing what is stored", async () => {
    const { saveSettings, onSaved } = save();
    const goal = screen.getByLabelText(/Goal weight in lb/) as HTMLInputElement;
    expect(goal.value).toBe("176.4");
    await userEvent.selectOptions(screen.getByLabelText("Units"), "kg");
    expect((screen.getByLabelText(/Goal weight in kg/) as HTMLInputElement).value).toBe("80");
    await userEvent.click(screen.getByLabelText("Daily steps"));
    await userEvent.click(screen.getByLabelText("Drinking water"));
    await press("Save goals");
    expect(onSaved).toHaveBeenCalled();
    expect(saveSettings.mock.calls[0]![0]).toMatchObject({ units: "kg", goalWeightKg: 80, leafGoals: ["weight", "steps"], calorieTarget: null });
  });

  it("warns about a low calorie target, but still saves it", async () => {
    const { saveSettings } = save();
    fireEvent.change(screen.getByLabelText(/Daily calorie target/), { target: { value: "1000" } });
    expect(screen.getByRole("status", { hidden: true }).textContent).toContain("clinician");
    await press("Save goals");
    expect(saveSettings.mock.calls[0]![0]).toMatchObject({ calorieTarget: 1000 });
  });

  it("stays open and explains when saving fails", async () => {
    const { onSaved } = save(() => failed("Can't reach the server"));
    await press("Save goals");
    expect(screen.getByRole("alert").textContent).toBe("Not saved. Can't reach the server.");
    expect(onSaved).not.toHaveBeenCalled();
  });
});

describe("logging", () => {
  const everything = { ...SETTINGS, leafGoals: ["water", "steps", "weight"] as ("water" | "steps" | "weight")[], units: "kg" as const };
  function buttons(change: Partial<Record<keyof Client, any>> = {}) {
    const api = { addWorkout: vi.fn(() => ok({ id: 1 })), setWeight: vi.fn(() => ok(undefined)), setDaily: vi.fn(() => ok(undefined)), history: vi.fn(() => ok({ days: [], workouts: [], weights: [{ date: today(), kg: 80 }] })), ...change };
    const onSaved = vi.fn();
    render(<LogButtons api={api as unknown as Client} settings={everything} daily={[]} onSaved={onSaved} />);
    return { api, onSaved };
  }

  it("saves a workout, and offers the same one next time", async () => {
    const { api, onSaved } = buttons();
    await press(/^Log a workout/);
    await userEvent.click(screen.getByLabelText("Yoga"));
    fireEvent.change(screen.getByLabelText("Minutes"), { target: { value: "15" } });
    expect(screen.getByText(/Counts from 20 minutes/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Minutes"), { target: { value: "45" } });
    await press("Send 45 minutes to your tree");
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith("workout"));
    expect(api.addWorkout).toHaveBeenCalledWith({ start: expect.any(String), minutes: 45, type: "Yoga" });
    expect(loadLastWorkout()).toEqual({ type: "Yoga", minutes: 45 });
    await press(/^Log a workout/);
    expect((screen.getByLabelText("Yoga") as HTMLInputElement).checked).toBe(true);
  });

  it("saves another kind on another day", async () => {
    const { api } = buttons();
    await press(/^Log a workout/);
    fireEvent.change(screen.getByLabelText("Other kind"), { target: { value: "Tennis" } });
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: addDays(today(), -2) } });
    await press(/^Send 30 minutes/);
    const [sent] = api.addWorkout.mock.calls[0] as unknown as [{ start: string; type: string }];
    expect(sent.type).toBe("Tennis");
    expect(dateIn(ZONE, Date.parse(sent.start))).toBe(addDays(today(), -2));
  });

  it("sends the ball when it is flicked up, and drops it back after a short drag", async () => {
    const { api } = buttons();
    await press(/^Log a workout/);
    const orb = button(/^Send 30 minutes/);
    const drag = (to: number) => {
      fireEvent.pointerDown(orb, { clientX: 0, clientY: 200 });
      fireEvent.pointerMove(orb, { clientX: 0, clientY: to });
      fireEvent.pointerUp(orb, { clientX: 0, clientY: to });
      fireEvent.click(orb);
    };
    drag(180);
    expect(api.addWorkout).not.toHaveBeenCalled();
    fireEvent.pointerDown(orb, { clientX: 0, clientY: 200 });
    fireEvent.pointerCancel(orb);
    drag(100);
    await waitFor(() => expect(api.addWorkout).toHaveBeenCalledTimes(1));
  });

  it("starts a weigh-in at the last weight", async () => {
    const { api, onSaved } = buttons();
    await press(/^Weigh in/);
    const box = await screen.findByDisplayValue("80");
    await press("More, by 0.2 kg");
    await press("More, by 0.2 kg");
    await press("Less, by 0.2 kg");
    expect((box as HTMLInputElement).value).toBe("80.2");
    await press("Water your tree");
    expect(api.setWeight).toHaveBeenCalledWith(today(), 80.2);
    expect(onSaved).toHaveBeenCalledWith("weight");
  });

  it("saves the day's steps", async () => {
    const { api, onSaved } = buttons();
    await press(/^Log steps/);
    await userEvent.type(screen.getByLabelText("Total steps for the day"), "9100");
    await press("Save steps");
    expect(api.setDaily).toHaveBeenCalledWith("steps", today(), 9100);
    expect(onSaved).toHaveBeenCalledWith("steps");
  });

  it("counts every tap on water, even before the server answers", async () => {
    const answers: ((result: Result<undefined>) => void)[] = [];
    const { api } = buttons({ setDaily: vi.fn(() => new Promise((resolve) => answers.push(resolve))) });
    fireEvent.click(button(/^Drink a glass/));
    fireEvent.click(button(/^Drink a glass/));
    expect(api.setDaily.mock.calls.map((call: any[]) => call[2])).toEqual([250, 500]);
    await act(async () => answers.forEach((answer) => answer({ kind: "failed", message: "Offline" })));
    expect(screen.getByRole("alert").textContent).toBe("Not saved. Offline.");
  });

  it("keeps the sheet open when saving fails, and closes it on Cancel", async () => {
    const { onSaved } = buttons({ addWorkout: refused });
    await press(/^Log a workout/);
    await press(/^Send 30 minutes/);
    expect(await screen.findByText("Not saved. Your token no longer works.")).toBeTruthy();
    await press("Cancel");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();
    expect(loadLastWorkout()).toBeNull();
  });
});

describe("the forest and your tree", () => {
  it("goes up close to a friend, cheers once, and comes back", async () => {
    const { sandbox } = await open((s) => {
      s.grow(10);
      s.setFriends(2);
    });
    expect(screen.getByText("3 trees growing")).toBeTruthy();
    await press("Maya's tree, see it up close");
    expect(screen.getByRole("heading", { name: "Maya's tree" })).toBeTruthy();
    expect(screen.getByText(/34 workouts so far/)).toBeTruthy();
    await press("Cheer for Maya");
    await waitFor(() => expect((button("You cheered for Maya today") as HTMLButtonElement).disabled).toBe(true));
    const { data } = await sandbox.api.forest(null) as { data: Forest };
    expect(data.trees.filter((t) => t.cheered).map((t) => t.name)).toEqual(["Maya"]);
    await press("Back to the forest");
    expect(screen.getByRole("region", { name: "Forest" })).toBeTruthy();
  });

  it("puts your tree at the center, with the others in order around it", async () => {
    await open((s) => s.setFriends(3));
    const names = screen.getAllByRole("button", { name: /see it up close$/ }).map((one) => one.getAttribute("aria-label")!.split(/'s| tree/)[0]);
    expect(names).toEqual(["Maya", "Theo", "Your", "Priya"]);
    expect(screen.getByText("You").style.left).toBe("50%");
  });

  it("tells you who cheered", async () => {
    const { sandbox } = await open((s) => s.setFriends(1));
    await act(async () => sandbox.getCheered());
    expect((await screen.findAllByText(/Maya cheered/)).length).toBeGreaterThan(0);
  });

  it("gives a hint, opens a week's memories, and leads to recent days", async () => {
    await open((s) => s.grow(40));
    await press("Your tree, see it up close");
    fireEvent.click(button("Ask your tree what's coming"));
    expect(document.querySelector(".hint")!.textContent).not.toBe("");
    const [lantern] = await screen.findAllByRole("button", { name: /^Memories, Week of/ });
    fireEvent.click(lantern!);
    expect(within(screen.getByRole("dialog")).getAllByText(/30 min/).length).toBeGreaterThan(0);
    await press("Close");
    await press("Recent days");
    expect(await screen.findByRole("heading", { name: "Recent days" })).toBeTruthy();
  });

  it("keeps goals and calories behind the acorn", async () => {
    const { sandbox } = await open((s) => {
      s.grow(8);
      s.leaves("starting");
    });
    await press("Your goals");
    expect(screen.getByText("8 of 14")).toBeTruthy();
    await press("Log calories");
    fireEvent.change(screen.getByLabelText("Total for the day"), { target: { value: "1900" } });
    await press("Save");
    const { data } = await sandbox.api.history(today(), today()) as { data: { days: { kcal: number }[] } };
    expect(data.days.at(-1)!.kcal).toBe(1900);
    await press("Change goals");
    expect(await screen.findByRole("heading", { name: "Goals" })).toBeTruthy();
  });

  it("changes the kind of tree, and puts it back if that can't be saved", async () => {
    const { sandbox } = await open((s) => s.grow(8));
    await pressHidden(/^My tree/);
    await press("Oak");
    await waitFor(() => expect(sandbox.look().tree).toBe("oak"));
    sandbox.api.saveSettings = () => failed("Offline");
    await press("Cypress");
    expect(await screen.findByText(/Couldn't change your tree. Offline/)).toBeTruthy();
    expect(button("Oak").getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(screen.getByRole("slider", { name: "Workouts" }), { target: { value: "80" } });
    expect(screen.getByText("80")).toBeTruthy();
    await press("Night");
    await press("Back to today");
    await press("See it fully grown");
    expect(sandbox.growth()).toBe(8);
  });

  it("plants a finished tree and starts a new seed", async () => {
    const { sandbox } = await open((s) => s.grow(CONFIG.stages.at(-1)!));
    await press("Your tree, see it up close");
    await press("Plant it for good, and start a new seed");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /oak/i }));
    await waitFor(() => expect(sandbox.growth()).toBe(0));
    expect(sandbox.look().tree).toBe("oak");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("explains why a tree wasn't planted", async () => {
    render(<PlantDialog api={{ plant: () => failed("Offline") } as unknown as Client} tree="oak" season="home" onClose={() => {}} />);
    fireEvent.click(within(screen.getByRole("dialog")).getAllByRole("button")[0]!);
    expect(await screen.findByText("Not planted. Offline.")).toBeTruthy();
  });

  it("plays the tree from seed to today", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["setTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    await open((s) => s.grow(8));
    fireEvent.click(button("Your tree, see it up close"));
    fireEvent.click(button("Seed to today"));
    expect((button("Play again") as HTMLButtonElement).disabled).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(6500));
    expect(screen.getByText(/can't make a video/)).toBeTruthy();
    fireEvent.click(button("Play again"));
    expect((button("Play again") as HTMLButtonElement).disabled).toBe(true);
  });

  it("opens the last tree at once when the server can't be reached", async () => {
    const sandbox = createSandbox();
    sandbox.grow(8);
    const { data } = await sandbox.api.tree() as { data: any };
    saveTokens("w");
    saveSnapshot({ tree: data, fetchedAt: Date.now() - 3_600_000 });
    vi.stubGlobal("fetch", async () => { throw new TypeError("offline"); });
    render(<App />);
    expect(await screen.findByText(/Can't reach the server. Showing your tree from/)).toBeTruthy();
    expect(loadSnapshot()!.tree.growth).toBe(8);
  });
});

describe("coming back", () => {
  it("replays each workout from the tree you last saw, then sums them up", async () => {
    setStill(false);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { sandbox } = await open((s) => s.grow(5));
    await act(async () => sandbox.comeBack());
    expect(await screen.findByText("Watch your tree catch up")).toBeTruthy();
    expect(screen.queryByText("Since you were last here")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(screen.getByText("Since you were last here")).toBeTruthy();
    fireEvent.click(button("Watch again"));
    fireEvent.click(button("Skip"));
    expect(screen.getByText("Since you were last here")).toBeTruthy();
    fireEvent.click(button("Close"));
    expect(screen.queryByText("Since you were last here")).toBeNull();
  });

  it("goes straight to the sum when the phone asks for less motion", async () => {
    const { sandbox } = await open((s) => s.grow(5));
    await act(async () => sandbox.comeBack());
    expect(await screen.findByText("Since you were last here")).toBeTruthy();
    expect(screen.queryByText("Watch your tree catch up")).toBeNull();
  });
});

describe("your forests", () => {
  const tree = (id: number, name: string, more: Partial<ForestTree> = {}): ForestTree =>
    ({ id, name, you: id === 1, tree: "oak", season: "home", stage: 2, growth: 7, health: null, planted: [], cheered: false, ...more });
  const FAMILY: Forest = {
    id: 1, title: "Family", mine: true, forests: [{ id: 1, name: "Family", mine: true, people: [] }, { id: 2, name: "Friends", mine: true, people: [] }], invitations: [], known: [{ id: 5, name: "Lee", invited: false }, { id: 6, name: "Max", invited: true }],
    name: "Alex", sharing: "growth", planted: [], cheers: [], trees: [tree(1, "Alex"), tree(2, "Sam", { health: 95, planted: ["cypress"] })],
  };
  const NONE: Forest = { ...FAMILY, id: null, title: null, mine: false, forests: [], known: [], sharing: "none", trees: [] };
  const invitation = { id: 9, name: "Runners", from: "Kim", people: ["Kim", "Lee"] };

  function page(change: Partial<Forest> = {}, replies: Partial<Client> = {}) {
    const forest = { ...FAMILY, ...change };
    const done = () => vi.fn(() => ok(undefined));
    const api = { saveForest: done(), startForest: vi.fn(() => ok({ id: 3 })), renameForest: done(), leaveForest: done(), deleteForest: done(), inviteMember: done(), removeMember: done(), invite: vi.fn(() => ok({ code: "ABCD-EFGH-JK23", name: "Zoe" })), ...replies };
    const [onVisit, onCheer, onSwitch, onList, onGone, onChanged] = [vi.fn(), vi.fn(async () => {}), vi.fn(), vi.fn(), vi.fn(), vi.fn()];
    render(<FamilyPage api={api as unknown as Client} forest={forest} trees={forest.trees} problem={null} onCheer={onCheer} onVisit={onVisit} onSwitch={onSwitch} onList={onList} onGone={onGone} onChanged={onChanged} />);
    return { api, onVisit, onCheer, onSwitch, onGone, onChanged };
  }

  it("accepts an invitation without sharing leaves unless you choose to", async () => {
    const { api, onSwitch } = page({ ...NONE, invitations: [invitation] });
    expect(screen.getByText("Kim invited you. Already there: Kim and Lee.")).toBeTruthy();
    await press("Join");
    expect(api.saveForest).not.toHaveBeenCalled();
    await press("Join");
    expect(api.saveForest).toHaveBeenCalledWith(9, "Alex", "growth");
    expect(onSwitch).toHaveBeenCalledWith(9);
  });

  it("turns an invitation down, and says when joining fails", async () => {
    const { api, onSwitch } = page({ invitations: [{ ...invitation, from: null, people: [] }] }, { saveForest: () => failed("Offline") });
    expect(screen.getByRole("heading", { name: "You're invited to Runners" })).toBeTruthy();
    await press("Join");
    await press("Join");
    expect(screen.getByText("Nothing changed. Offline.")).toBeTruthy();
    expect(onSwitch).not.toHaveBeenCalled();
    await press("Cancel");
    await press("No thanks");
    expect(api.leaveForest).toHaveBeenCalledWith(9);
  });

  it("deletes a forest only after asking, and says when that fails", async () => {
    const { api, onGone } = page();
    await press("Delete this forest");
    expect(screen.getByText(/Delete Family for all 2 people in it\?/)).toBeTruthy();
    await press("Keep it");
    expect(api.deleteForest).not.toHaveBeenCalled();
    await press("Delete this forest");
    await press("Delete");
    expect(api.deleteForest).toHaveBeenCalledWith(1);
    expect(onGone).toHaveBeenCalled();
    cleanup();
    const failing = page({ trees: [tree(1, "Alex")] }, { deleteForest: () => failed("Offline") });
    await press("Delete this forest");
    expect(screen.getByText(/^Delete Family\?/)).toBeTruthy();
    await press("Delete");
    expect(screen.getByText("Nothing changed. Offline.")).toBeTruthy();
    expect(failing.onGone).not.toHaveBeenCalled();
  });

  it("offers a first forest to someone in none, and explains a failure", async () => {
    await open(() => {}, { forest: () => ok({ ...NONE, invitations: [invitation] }), startForest: () => failed("Offline") });
    await press(/^Your forest/);
    await press("Start a new forest");
    await userEvent.type(screen.getByLabelText("Forest name"), "Friends");
    await press("Start");
    expect(await screen.findByText("Nothing changed. Offline.")).toBeTruthy();
    await press("Cancel");
    await press("See 1 invitation");
    expect(await screen.findByRole("heading", { name: "You're invited to Runners" })).toBeTruthy();
  });

  it("invites people you know in the app, and anyone else with a link", async () => {
    const share = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, share });
    const { api, onChanged } = page();
    await press("Invite someone");
    expect(button("Max is invited")).toHaveProperty("disabled", true);
    await press("Invite Lee");
    expect(api.inviteMember).toHaveBeenCalledWith(1, 5);
    expect(onChanged).toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText("Or someone else's name"), "Zoe");
    await press("Create invitation");
    expect(api.invite).toHaveBeenCalledWith({ name: "Zoe", forestId: 1 });
    await press("Send invitation");
    expect(share).toHaveBeenCalledWith({ text: expect.stringContaining("/#join=ABCD-EFGH-JK23") });
    await press("Done");
    expect(button("Invite someone")).toBeTruthy();
  });

  it("says why nobody was invited", async () => {
    page({ known: [] }, { invite: () => failed("FitGrove is full for now") });
    await press("Invite someone");
    await userEvent.type(screen.getByLabelText("Their name"), "Zoe");
    await press("Create invitation");
    expect(await screen.findByText("Not invited. FitGrove is full for now.")).toBeTruthy();
  });

  it("shares leaves in one forest, and leaves it", async () => {
    const { api } = page();
    await press("What you share");
    await userEvent.click(screen.getByLabelText("Show my real leaves here"));
    await press("Save");
    expect(api.saveForest).toHaveBeenCalledWith(1, "Alex", "leaves");
    await press("What you share");
    await press("Leave Family");
    expect(api.leaveForest).toHaveBeenCalledWith(1);
  });

  it("lets whoever started a forest rename it, and remove someone only after asking", async () => {
    const { api } = page();
    await press("Rename this forest");
    await userEvent.clear(screen.getByLabelText("Forest name"));
    await userEvent.type(screen.getByLabelText("Forest name"), "Home");
    await press("Save");
    expect(api.renameForest).toHaveBeenCalledWith(1, "Home");
    await press("Remove Sam");
    await press("Keep them");
    expect(api.removeMember).not.toHaveBeenCalled();
    await press("Remove Sam");
    await press("Remove");
    expect(api.removeMember).toHaveBeenCalledWith(1, expect.objectContaining({ id: 2, name: "Sam" }));
  });

  it("shows neither to anyone else", () => {
    page({ mine: false });
    for (const name of ["Rename this forest", "Delete this forest", "Remove Sam"]) expect(screen.queryByRole("button", { name })).toBeNull();
  });

  it("explains a failure, and visits or cheers for a friend", async () => {
    const { onVisit, onCheer, onChanged } = page({ cheers: [{ name: "Sam", date: today() }] }, { saveForest: refused });
    expect(screen.getByText(/Sam cheered/)).toBeTruthy();
    await press("Visit Sam's tree");
    expect(onVisit.mock.calls[0]![0]).toMatchObject({ id: 2 });
    await press("Cheer for Sam");
    expect(onCheer).toHaveBeenCalledWith(2);
    await press("What you share");
    await press("Save");
    expect(screen.getByText("Nothing changed. Your token no longer works.")).toBeTruthy();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("works from the first screen, with different people in each forest", async () => {
    await open((sandbox) => sandbox.setFriends(3));
    await press(/^Family forest/);
    await press("Start a new forest");
    await userEvent.type(screen.getByLabelText("Forest name"), "Friends");
    await press("Start");
    expect(await screen.findByRole("heading", { name: "Friends" })).toBeTruthy();
    await press("Invite someone");
    await press("Invite Theo");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Invite Theo" })).toBeNull());
    await press("Done");
    await press("Back");
    expect(await screen.findByRole("button", { name: /^Theo's tree/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Maya's tree/ })).toBeNull();
    await press(/^Friends/);
    expect(button(/^Friends2 people/).getAttribute("aria-current")).toBe("true");
    await press(/^Family forest4 people/);
    expect(await screen.findByRole("button", { name: /^Maya's tree/ })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Your forests" })).toBeNull();
    // The list also leads to the people in a forest that isn't on screen, where it can be deleted.
    await press(/^Family forest/);
    await press("People in Friends");
    expect(await screen.findByRole("heading", { name: "Friends" })).toBeTruthy();
    await press("Delete this forest");
    await press("Delete");
    expect(await screen.findByRole("dialog", { name: "Your forests" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "People in Friends" })).toBeNull();
  });

  it("stays in the forest on screen when another can't be loaded", async () => {
    const { sandbox } = await open((s) => s.setFriends(1));
    for (const name of ["Friends", "Runners"]) await sandbox.api.startForest(name);
    await press(/^Family forest/);
    // Three are started, so there is no room for another.
    expect(await screen.findByText(/You can start 3 forests/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Start a new forest" })).toBeNull();
    sandbox.api.forest = () => failed("Offline");
    await press(/^FriendsOnly you/);
    expect(await screen.findByText(/Can't load your forest. Offline/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Family forest" })).toBeTruthy();
  });

  it("invites someone from their tree, to a forest you have or a new one", async () => {
    const { sandbox } = await open((s) => s.setFriends(2));
    await sandbox.api.startForest("Friends");
    await press("Maya's tree, see it up close");
    await press("Invite to another forest");
    await press("Invite to Friends");
    expect(await screen.findByText("Already in")).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Or start a new forest"), "Runners");
    await press("Start and invite Maya");
    await waitFor(() => expect(screen.getAllByText("Already in")).toHaveLength(2));
    const { data } = await sandbox.api.forest(null) as { data: Forest };
    expect(data.forests.map((one) => [one.name, one.people.map((person) => person.id)])).toEqual([["Family forest", [2, 3]], ["Friends", [2]], ["Runners", [2]]]);
    await press("Close");
    expect(screen.getByRole("heading", { name: "Maya's tree" })).toBeTruthy();
  });

  it("says who is only invited, and why an invitation failed", async () => {
    const trees = [tree(1, "Alex"), tree(2, "Sam")];
    const reply = { ...FAMILY, trees, forests: [{ id: 1, name: "Family", mine: true, people: [] }, { id: 2, name: "Friends", mine: true, people: [{ id: 2, invited: true }] }] };
    await open(() => {}, { forest: () => ok(reply), startForest: () => failed("You can be in 10 forests") });
    await press("Sam's tree, see it up close");
    await press("Invite to another forest");
    expect(screen.getByText("Invited")).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Or start a new forest"), "More");
    await press("Start and invite Sam");
    expect(await screen.findByText("Not invited. You can be in 10 forests.")).toBeTruthy();
  });

  it("turns a link opened by someone with a tree into an invitation, and forgets the code", async () => {
    saveTokens("secret");
    history.replaceState(null, "", "/#join=ABCD-EFGH-JK23");
    const { sent } = serve({ "GET /forest": () => ({ ...NONE, invitations: [invitation] }) });
    render(<App />);
    expect(await screen.findByText(/^Kim invited you/)).toBeTruthy();
    expect(sent("POST /forests/code").map((one) => one.body)).toEqual([{ code: "ABCD-EFGH-JK23" }]);
    expect(location.hash).toBe("");
  });

  it("says when that link no longer works", async () => {
    saveTokens("secret");
    history.replaceState(null, "", "/#join=ABCD-EFGH-JK23");
    serve({ "POST /forests/code": () => Response.json({ error: "That invitation is expired" }, { status: 400 }) });
    render(<App />);
    expect(await screen.findByText(/That invitation is expired/)).toBeTruthy();
  });
});

describe("recent days", () => {
  const day = (date: string, more = {}) => ({ date, growth: 3, health: 80, kcal: null, calories: "not logged", workout: false, workoutScored: false, ...more });
  it("says what each day held, without a word about empty ones", async () => {
    const [a, b, c] = [today(), addDays(today(), -1), addDays(today(), -2)];
    let workouts = [{ id: 7, date: a, minutes: 10, type: "Walk" }, { id: 8, date: b, minutes: 40, type: "Run" }];
    const deleteWorkout = vi.fn((id: number) => {
      workouts = workouts.filter((w) => w.id !== id);
      return ok(undefined);
    });
    const onChanged = vi.fn();
    const history = () => ok({ days: [day(c), day(b, { workout: true, kcal: 1900, calories: "in range" }), day(a)], workouts, weights: [{ date: b, kg: 80 }] });
    render(<RecentDays api={{ history, deleteWorkout } as unknown as Client} settings={{ ...SETTINGS, units: "kg" }} onChanged={onChanged} onBack={() => {}} />);
    expect(await screen.findByText("Too short to count")).toBeTruthy();
    expect(screen.getByText(/Past this week's limit/)).toBeTruthy();
    expect(screen.getByText(/kcal, on target/)).toBeTruthy();
    expect(screen.getByText("80 kg")).toBeTruthy();
    expect(screen.getAllByText("Nothing logged")).toHaveLength(1);
    fireEvent.click(button("Delete Walk, 10 minutes"));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(screen.queryByText("Walk, 10 min")).toBeNull();
  });

  it("explains when a day can't be loaded or a workout can't be deleted", async () => {
    let history: () => Promise<Result<any>> = () => failed("Offline");
    const api = { history: () => history(), deleteWorkout: () => failed("Busy") } as unknown as Client;
    const { rerender } = render(<RecentDays api={api} settings={SETTINGS} onChanged={() => {}} onBack={() => {}} />);
    expect(await screen.findByText("Offline")).toBeTruthy();
    history = () => ok({ days: [day(today())], workouts: [{ id: 7, date: today(), minutes: 10, type: "Walk" }], weights: [] });
    rerender(<RecentDays api={api} settings={{ ...SETTINGS }} onChanged={() => {}} onBack={() => {}} />);
    await press("Delete Walk, 10 minutes");
    expect(await screen.findByText("Not deleted. Busy")).toBeTruthy();
  });
});

describe("About", () => {
  it("opens from Settings, and leads back to your tree", async () => {
    saveTokens("w");
    serve();
    render(<App />);
    await pressHidden(/^About FitGrove/);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/with every workout$/);
    expect(screen.queryByRole("link", { name: "I have an invitation" })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Back to your tree" })[0]!);
    expect(await screen.findByRole("region", { name: "Forest" })).toBeTruthy();
  });
});

describe("privacy", () => {
  it("deletes everything only after asking, and hides that from the owner", async () => {
    saveTokens("w");
    const { sent } = serve({ "GET /me": () => ({ name: "Sam", owner: false }) });
    render(<App />);
    await pressHidden(/^Privacy and data/);
    await press("Delete my tree and data");
    await press("Keep my tree");
    expect(sent("DELETE /me")).toEqual([]);
    await press("Delete my tree and data");
    await press("Delete for good");
    await waitFor(() => expect(sent("DELETE /me")).toMatchObject([{ token: "w" }]));
    expect(await screen.findByLabelText("Invite code")).toBeTruthy();
    expect(loadForestCopy()).toBeNull();
  });

  it("copies only the read token for the widget", async () => {
    saveTokens("w", "r");
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText }, storage: undefined });
    serve();
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /^Widget and watch/, hidden: true }));
    fireEvent.click(button("Copy read token"));
    expect(writeText).toHaveBeenCalledWith("r");
    expect(await screen.findByText("Copied")).toBeTruthy();
  });
});

describe("Apple Health", () => {
  it("shows how the last sync went, starts another, and refreshes the tree", async () => {
    const told: any[] = [];
    vi.stubGlobal("webkit", { messageHandlers: { grow: { postMessage: (message: any) => told.push(message) } } });
    saveTokens("w");
    const { sent } = serve();
    render(<App />);
    await pressHidden(/^Apple Health/);
    await press("Sync now");
    expect(told).toContainEqual({ type: "sync" });
    const before = sent("GET /tree").length;
    act(() => void dispatchEvent(new CustomEvent("grow:health", { detail: { state: "syncing" } })));
    expect((button("Sync now") as HTMLButtonElement).disabled).toBe(true);
    act(() => void dispatchEvent(new CustomEvent("grow:health", { detail: { state: "ok", at: Date.now(), found: { workouts: 2, steps: 7, water: 0, calories: 0, weights: 1 } } })));
    expect(screen.getByText(/2 workouts/)).toBeTruthy();
    await waitFor(() => expect(sent("GET /tree").length).toBeGreaterThan(before));
  });
});

describe("notifications", () => {
  /** An iPhone app that answers like the real one. */
  const phone = (allowed: "yes" | "no" = "yes") => {
    const told: any[] = [];
    let now = { grew: false, days: [] as number[], time: "17:30", allowed: "unasked" };
    const answer = () => act(() => void dispatchEvent(new CustomEvent("grow:notices", { detail: now })));
    vi.stubGlobal("webkit", { messageHandlers: { grow: { postMessage: (message: any) => {
      told.push(message);
      if (message.type === "notify") now = { grew: message.grew === "yes", days: message.days ? message.days.split(",").map(Number) : [], time: message.time, allowed };
      if (message.type === "notify" || message.type === "notices") setTimeout(answer);
    } } } });
    return { told, of: (type: string) => told.filter((one) => one.type === type) };
  };

  it("start off, and are chosen on a page of their own", async () => {
    const { of } = phone();
    saveTokens("w");
    serve();
    render(<App />);
    await pressHidden(/^Reminders/);
    expect((await screen.findByRole("checkbox", { name: "Tell me when my tree grows" }) as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByLabelText("Time")).toBeNull();
    await userEvent.click(screen.getByRole("checkbox", { name: "Tell me when my tree grows" }));
    await waitFor(() => expect(of("notify").at(-1)).toEqual({ type: "notify", grew: "yes", days: "", time: "17:30" }));
    await waitFor(() => expect((screen.getByRole("checkbox", { name: "Tell me when my tree grows" }) as HTMLInputElement).checked).toBe(true));
    await userEvent.click(screen.getByRole("checkbox", { name: "Tuesday" }));
    fireEvent.change(await screen.findByLabelText("Time"), { target: { value: "07:15" } });
    await waitFor(() => expect(of("notify").at(-1)).toEqual({ type: "notify", grew: "yes", days: "2", time: "07:15" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Tuesday" }));
    await waitFor(() => expect(of("notify").at(-1).days).toBe(""));
    expect(screen.queryByRole("button", { name: "Open phone settings" })).toBeNull();
  });

  it("lead to the phone's settings when it refuses", async () => {
    const { told } = phone("no");
    saveTokens("w");
    serve();
    render(<App />);
    await pressHidden(/^Reminders/);
    await userEvent.click(await screen.findByRole("checkbox", { name: "Tell me when my tree grows" }));
    await press("Open phone settings");
    expect(told).toContainEqual({ type: "phoneSettings" });
  });

  it("tell the phone which tree was seen, only after connecting", async () => {
    const { told, of } = phone();
    saveTokens("w");
    serve();
    render(<App />);
    await waitFor(() => expect(of("seen").length).toBeGreaterThan(0));
    expect(of("seen").at(-1)).toMatchObject({ growth: "4", moved: expect.stringMatching(/^(yes|no)$/) });
    expect(of("seen").at(-1).lines.split("\n")).toHaveLength(4);
    const types = told.map((one) => one.type);
    expect(types.indexOf("connect")).toBeLessThan(types.indexOf("seen"));
  });

  it("are offered to a newcomer, and asked about before Health", async () => {
    const { told, of } = phone();
    saveTokens("w");
    let settings: object | null = null;
    const { sandbox } = serve({ "GET /settings": () => ({ settings }), "PUT /settings": (body) => ({ settings: (settings = body) }) });
    render(<App />);
    await userEvent.click(await screen.findByRole("checkbox", { name: "Monday" }));
    await press("Plant it");
    await waitFor(() => expect(of("connect")).toHaveLength(1));
    expect(of("notify")).toEqual([{ type: "notify", grew: "no", days: "1", time: "17:30" }]);
    const types = told.map((one) => one.type);
    expect(types.indexOf("notify")).toBeLessThan(types.indexOf("connect"));
    expect(sandbox).toBeTruthy();
  });

  it("stay out of admin mode and the demo, even on a phone that has them", async () => {
    const { told } = phone();
    act(() => void dispatchEvent(new CustomEvent("grow:notices", { detail: { grew: true, days: [1], time: "08:00", allowed: "yes" } })));
    setTesting(true);
    await open();
    expect(screen.queryByRole("button", { name: /^Reminders/, hidden: true })).toBeNull();
    expect(told).toEqual([]);
  });
});

describe("one finger", () => {
  const at = (x: number, y: number) => ({ touches: [{ clientX: x, clientY: y }] });
  const swipe = (x: number, y: number, from = 200) => {
    const view = document.querySelector<HTMLElement>(".view")!;
    fireEvent.touchStart(view, at(from, 200));
    fireEvent.touchMove(view, at(from + x / 2, 200 + y / 2));
    fireEvent.touchMove(view, at(from + x, 200 + y));
    const pulled = view.style.translate;
    fireEvent.touchEnd(view, { touches: [] });
    return pulled;
  };
  const sign = (name: string) => screen.findByRole("heading", { name });

  it("goes from tree to tree sideways, and around at the ends", async () => {
    await open((s) => s.setFriends(2));
    await press("Maya's tree, see it up close");
    // Too short, from the very edge, or the wrong way.
    for (const [x, y, from] of [[-30, 0], [-100, 0, 5], [0, -100]] as const) swipe(x, y, from);
    expect(await sign("Maya's tree")).toBeTruthy();
    const order = [];
    for (let i = 0; i < 3; i++) {
      swipe(-100, 5);
      order.push(await waitFor(() => screen.getByRole("region", { name: /tree$/ }).getAttribute("aria-label")));
    }
    expect(order).toEqual(["Your tree", "Theo's tree", "Maya's tree"]);
    swipe(100, 5);
    expect(await sign("Theo's tree")).toBeTruthy();
  });

  it("goes from forest to forest up and down, and leaves sideways to scrolling", async () => {
    const { sandbox } = await open((s) => s.setFriends(2));
    expect(swipe(0, -100)).toBe("");
    await act(async () => void (await sandbox.api.startForest("Friends")));
    await waitFor(() => expect(swipe(0, -100)).not.toBe(""));
    expect(await sign("Friends")).toBeTruthy();
    expect(swipe(-100, 0)).toBe("");
    swipe(0, 100);
    expect(await sign("Family forest")).toBeTruthy();
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(5000);
    expect(swipe(0, -100)).toBe("");
  });

  it("slides one picture out as the next comes in, and clears it away", async () => {
    setStill(false);
    const animate = vi.spyOn(HTMLElement.prototype, "animate");
    await open((s) => s.setFriends(2));
    await press("Maya's tree, see it up close");
    expect(animate).not.toHaveBeenCalled();
    swipe(-100, 5);
    expect(await screen.findByRole("region", { name: "Your tree" })).toBeTruthy();
    // The old one starts from where the finger left it.
    expect(animate.mock.calls.map(([frames]) => (frames as Keyframe[]).map((one) => one.transform))).toEqual([
      ["translateX(210px)", "translateX(0px)"], ["translateX(-30px)", "translateX(-240px)"],
    ]);
    await waitFor(() => expect(document.querySelectorAll(".stage > canvas")).toHaveLength(0));
    expect(document.querySelector(".whose")!.textContent).toBe("My tree");
    animate.mockRestore();
  });

  it("stops when a second finger lands or the phone takes over", async () => {
    await open((s) => s.setFriends(2));
    await press("Maya's tree, see it up close");
    const view = document.querySelector<HTMLElement>(".view")!;
    for (const end of [() => fireEvent.touchMove(view, { touches: [at(60, 200).touches[0], at(90, 200).touches[0]] }), () => fireEvent.touchCancel(view)]) {
      fireEvent.touchStart(view, at(200, 200));
      fireEvent.touchMove(view, at(60, 200));
      end();
      fireEvent.touchEnd(view, { touches: [] });
      expect(await sign("Maya's tree")).toBeTruthy();
    }
  });
});

describe("looking around a forest", () => {
  const fingers = (...xs: number[]) => ({ touches: xs.map((clientX) => ({ clientX, clientY: 100 })) });
  const spread = (box: Element, from: number, to: number) => {
    fireEvent.touchStart(box, fingers(120 - from / 2, 120 + from / 2));
    fireEvent.touchMove(box, fingers(120 - to / 2, 120 + to / 2));
    // Phones report lifting two fingers one at a time.
    fireEvent.touchEnd(box, fingers(120 - to / 2));
    fireEvent.touchEnd(box, fingers());
  };
  const start = async () => {
    for (const [name, value] of [["offsetWidth", 400], ["offsetHeight", 300]] as const) vi.spyOn(HTMLElement.prototype, name, "get").mockReturnValue(value);
    await open((s) => s.setFriends(2));
    const box = document.querySelector(".grove")!;
    return { box, how: () => (box.firstElementChild as HTMLElement).style.transform };
  };
  afterEach(() => void vi.restoreAllMocks());

  it("zooms in, moves around with one finger, and back out", async () => {
    const { box, how } = await start();
    spread(box, 50, 100);
    const near = how();
    expect(near).toContain("scale(2)");
    // A tap moves nothing.
    fireEvent.touchStart(box, fingers(150));
    fireEvent.touchMove(box, fingers(147));
    fireEvent.touchEnd(box, fingers());
    expect(how()).toBe(near);
    fireEvent.touchStart(box, fingers(150));
    for (const x of [140, 100]) fireEvent.touchMove(box, fingers(x));
    fireEvent.touchEnd(box, fingers());
    expect(how()).toContain("scale(2)");
    expect(how()).not.toBe(near);
    spread(box, 100, 30);
    expect(how()).toBe("");
  });

  it("never opens a tree, however far the fingers spread, and stops at the most", async () => {
    const { box, how } = await start();
    spread(box, 20, 230);
    expect(how()).toContain("scale(3)");
    expect(screen.getByRole("region", { name: "Forest" })).toBeTruthy();
    // Nor does one finger go to another forest from here.
    expect(box.hasAttribute("data-zoomed")).toBe(true);
  });

  it("gives a little past the edge, settles back, and can be caught on the way", async () => {
    setStill(false);
    const { box, how } = await start();
    fireEvent.touchStart(box, fingers(100, 140));
    fireEvent.touchMove(box, fingers(0, 240));
    const over = Number(/scale\((.+)\)/.exec(how())![1]);
    expect(over).toBeGreaterThan(3);
    expect(over).toBeLessThan(6);
    fireEvent.touchEnd(box, fingers());
    await waitFor(() => expect(how()).toContain("scale(3)"), { timeout: 3000 });
    // Squeezed to less than the whole, it returns to it. A finger stops it halfway.
    spread(box, 100, 20);
    fireEvent.touchStart(box, fingers(120));
    const caught = how();
    await new Promise((done) => setTimeout(done, 60));
    expect(how()).toBe(caught);
    // Letting go of something caught isn't a tap.
    expect(fireEvent.touchEnd(box, { ...fingers(), cancelable: true })).toBe(false);
    await waitFor(() => expect(how()).toBe(""), { timeout: 3000 });
  });

  it("zooms with a trackpad, and then follows two fingers", async () => {
    const { box, how } = await start();
    fireEvent.wheel(box, { deltaX: 30 });
    expect(how()).toBe("");
    fireEvent.wheel(box, { deltaY: -60, ctrlKey: true });
    const near = how();
    expect(near).toContain("scale(1.8");
    fireEvent.wheel(box, { deltaX: 30 });
    expect(how()).not.toBe(near);
  });
});

describe("touching an animal", () => {
  it("startles it instead of opening a tree, and leaves the next tap alone", async () => {
    setStill(false);
    await open((s) => s.setFriends(1));
    const touch = vi.spyOn(Shy.prototype, "touch").mockReturnValueOnce(true).mockReturnValue(false);
    const mine = button("Your tree, see it up close");
    const tap = () => {
      fireEvent(mine, Object.assign(new MouseEvent("pointerdown", { bubbles: true, clientX: 120, clientY: 150 }), { isPrimary: true }));
      fireEvent.click(mine, { detail: 1 });
    };
    tap();
    // Shares of the picture's width, on both axes.
    expect(touch).toHaveBeenLastCalledWith(0.5, 0.625);
    expect(screen.getByRole("region", { name: "Forest" })).toBeTruthy();
    tap();
    expect(await screen.findByRole("region", { name: "Your tree" })).toBeTruthy();
    touch.mockRestore();
  });
});

describe("two fingers", () => {
  const touch = (gap: number) => ({ touches: [{ clientX: 60 - gap / 2, clientY: 50 }, { clientX: 60 + gap / 2, clientY: 50 }] });
  const pinch = (on: Element, from: number, to: number) => {
    fireEvent.touchStart(on, touch(from));
    fireEvent.touchMove(on, touch(to));
    fireEvent.touchEnd(on, { touches: [] });
  };
  it("close to go back to the forest", async () => {
    await open((s) => s.grow(8));
    const view = () => document.querySelector(".view")!;
    await press("Your tree, see it up close");
    expect(await screen.findByRole("region", { name: "Your tree" })).toBeTruthy();
    pinch(view(), 90, 40);
    expect(await screen.findByRole("region", { name: "Forest" })).toBeTruthy();
    await press("Your tree, see it up close");
    fireEvent.wheel(view(), { deltaY: 80 });
    expect(screen.getByRole("region", { name: "Your tree" })).toBeTruthy();
    fireEvent.wheel(view(), { deltaY: 80, ctrlKey: true });
    expect(await screen.findByRole("region", { name: "Forest" })).toBeTruthy();
  });
});
