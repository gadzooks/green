// @vitest-environment jsdom
import { setStill } from "./browser.ts";
import { addDays, type Cheer, CONFIG, DEFAULT_SETTINGS, dateIn, type Forest, type ForestTree } from "@grow/engine";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
    const reply = replies[call]?.(body);
    if (reply instanceof Response) return reply;
    if (reply) return Response.json(reply);
    const { api } = sandbox;
    const known: Record<string, () => Promise<Result<unknown>>> = {
      "GET /tree": api.tree, "GET /settings": api.settings, "GET /progress": api.progress, "GET /forest": api.forest,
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
    expect(screen.getByLabelText("Invite code or token")).toBeTruthy();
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
    await userEvent.type(screen.getByLabelText("Invite code or token"), "abcd-efgh-jk23");
    await press("Connect");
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
    const box = screen.getByLabelText("Invite code or token");
    await userEvent.type(box, "two words");
    await press("Connect");
    expect(screen.getByRole("alert").textContent).toContain("isn't an invite code");
    await userEvent.clear(box);
    await userEvent.type(box, "ABCDEFGHJK23");
    await press("Connect");
    expect(await screen.findByText("That code is wrong")).toBeTruthy();
    expect(loadToken()).toBeNull();
  });

  it("asks again after the server rejects a token twice, without forgetting it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    saveTokens("old", "read");
    serve(Object.fromEntries(["tree", "settings", "progress", "forest"].map((path) => [`GET /${path}`, () => new Response("{}", { status: 401 })])));
    render(<App />);
    await act(() => vi.advanceTimersByTimeAsync(2500));
    expect(screen.getByLabelText("Invite code or token")).toBeTruthy();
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
    serve();
    render(<App />);
    await pressHidden(/^Privacy and data/);
    await press("Disconnect this device");
    await press("Stay connected");
    await press("Disconnect this device");
    await press("Disconnect");
    expect(screen.getByLabelText("Invite code or token")).toBeTruthy();
    expect(localStorage.length).toBe(0);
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

  it("invites, replaces lost access, and removes someone only after asking", async () => {
    const api = {
      people: vi.fn(() => ok({ people: [{ id: 2, name: "Sam" }] })),
      invite: vi.fn((who: object) => ok({ code: "ABCD-EFGH-JK23", name: "name" in who ? "Kim" : "Sam" })),
      removePerson: vi.fn(() => ok(undefined)),
    };
    const share = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, share });
    render(<People api={api as unknown as Client} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Kim" } });
    fireEvent.click(button("Create invitation"));
    await waitFor(() => expect(api.invite).toHaveBeenCalledWith({ name: "Kim" }));
    fireEvent.click(await screen.findByRole("button", { name: "Send invitation" }));
    expect(share).toHaveBeenCalledWith({ text: expect.stringContaining("/#join=ABCD-EFGH-JK23") });
    fireEvent.click(button("Replace lost access"));
    await waitFor(() => expect(api.invite).toHaveBeenLastCalledWith({ personId: 2 }));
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
    const { data } = await sandbox.api.forest() as { data: Forest };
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

describe("the family page", () => {
  const tree = (id: number, name: string, more: Partial<ForestTree> = {}): ForestTree =>
    ({ id, name, you: id === 1, tree: "oak", season: "home", stage: 2, growth: 7, health: null, planted: [], cheered: false, ...more });
  function page(sharing: Forest["sharing"], saveForest: Client["saveForest"] = () => ok(undefined), cheers: Cheer[] = []) {
    const trees = [tree(1, "Alex"), tree(2, "Sam", { health: 95, planted: ["cypress"] })];
    const [save, onVisit, onCheer, onChanged] = [vi.fn(saveForest), vi.fn(), vi.fn(async () => {}), vi.fn()];
    render(<FamilyPage api={{ saveForest: save } as unknown as Client} forest={{ name: "Alex", sharing, trees, planted: [], cheers }} trees={trees} problem={null} onCheer={onCheer} onVisit={onVisit} onChanged={onChanged} />);
    return { save, onVisit, onCheer, onChanged };
  }

  it("joins without sharing leaves unless you choose to", async () => {
    const { save, onChanged } = page("none");
    await press("Join the family forest");
    await press("Join");
    expect(save).toHaveBeenCalledWith("Alex", "growth");
    expect(onChanged).toHaveBeenCalled();
  });

  it("shares leaves, and leaves the forest", async () => {
    const { save } = page("growth");
    await press("What you share");
    await userEvent.click(screen.getByLabelText("Show my real leaves too"));
    await press("Save");
    expect(save).toHaveBeenLastCalledWith("Alex", "leaves");
    await press("What you share");
    await press("Leave the forest");
    expect(save).toHaveBeenLastCalledWith("Alex", "none");
  });

  it("explains a failure, and visits or cheers for a friend", async () => {
    const { onVisit, onCheer, onChanged } = page("growth", () => failed("Offline"), [{ name: "Sam", date: today() }]);
    expect(screen.getByText(/Sam cheered/)).toBeTruthy();
    await press("What you share");
    await press("Save");
    expect(screen.getByRole("alert").textContent).toBe("Not saved. Offline.");
    expect(onChanged).not.toHaveBeenCalled();
    await press("Visit Sam's tree");
    expect(onVisit.mock.calls[0]![0]).toMatchObject({ id: 2 });
    await press("Cheer for Sam");
    expect(onCheer).toHaveBeenCalledWith(2);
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
    expect(await screen.findByLabelText("Invite code or token")).toBeTruthy();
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

describe("two fingers", () => {
  const touch = (gap: number) => ({ touches: [{ clientX: 60 - gap / 2, clientY: 50 }, { clientX: 60 + gap / 2, clientY: 50 }] });
  const pinch = (on: Element, from: number, to: number) => {
    fireEvent.touchStart(on, touch(from));
    fireEvent.touchMove(on, touch(to));
    fireEvent.touchEnd(on, { touches: [] });
  };
  it("spread to go up close, and close to come back", async () => {
    await open((s) => s.grow(8));
    const view = () => document.querySelector(".view")!;
    pinch(view(), 40, 44);
    expect(screen.getByRole("region", { name: "Forest" })).toBeTruthy();
    pinch(view(), 40, 90);
    expect(await screen.findByRole("region", { name: "Your tree" })).toBeTruthy();
    pinch(view(), 90, 40);
    expect(await screen.findByRole("region", { name: "Forest" })).toBeTruthy();
    fireEvent.wheel(view(), { deltaY: -80 });
    expect(screen.getByRole("region", { name: "Forest" })).toBeTruthy();
    fireEvent.wheel(view(), { deltaY: -80, ctrlKey: true });
    expect(await screen.findByRole("region", { name: "Your tree" })).toBeTruthy();
  });
});
