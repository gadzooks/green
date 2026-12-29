import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Runs the real script against stand-ins for Scriptable's globals. It checks our logic,
// not Scriptable itself.
const source = readFileSync(new URL("../grow.js", import.meta.url), "utf8");
const AsyncFunction = (async () => {}).constructor;

const TREE = { v: 1, stage: 1, cond: "thriving", health: 90, growth: 45, next: 60, asOf: 1798351200 };
const CONNECTED = { "grow.url": "https://grow.test", "grow.readToken": "secret" };

function phone({ keychain = {}, inWidget = true, answers = [] } = {}) {
  const p = { keychain: new Map(Object.entries(keychain)), files: new Map(), requests: [], alerts: [], widget: null, completed: false };
  p.server = { status: 200, tree: TREE, offline: false, imageFails: false };

  class Request {
    constructor(url) { this.url = url; this.headers = {}; p.requests.push(this); }
    async loadJSON() {
      if (p.server.offline) throw new Error("offline");
      this.response = { statusCode: p.server.status };
      return p.server.status === 200 ? p.server.tree : { error: "no" };
    }
    async loadImage() {
      if (p.server.offline || p.server.imageFails) throw new Error("no image");
      return `image:${this.url}`;
    }
  }
  class ListWidget {
    texts = []; images = [];
    setPadding() {}
    addText(text) { this.texts.push(text); return { centerAlignText() {} }; }
    addImage(image) { this.images.push(image); return { centerAlignImage() {} }; }
    async presentSmall() { p.widget = this; }
  }
  class Alert {
    constructor() { p.alerts.push(this); }
    addAction() {} addCancelAction() {} addTextField() {} addSecureTextField() {}
    async presentAlert() { this.answer = answers.shift() ?? { choice: 0 }; return this.answer.choice; }
    textFieldValue(i) { return this.answer.fields[i]; }
  }
  const globals = {
    Request, ListWidget, Alert,
    Color: class {},
    Font: { mediumRoundedSystemFont: () => ({}) },
    config: { runsInWidget: inWidget },
    Script: { setWidget: (w) => { p.widget = w; }, complete: () => { p.completed = true; } },
    Keychain: {
      contains: (k) => p.keychain.has(k),
      get: (k) => { if (!p.keychain.has(k)) throw new Error("missing key"); return p.keychain.get(k); },
      set: (k, v) => p.keychain.set(k, v),
    },
    FileManager: { local: () => ({
      documentsDirectory: () => "/docs",
      joinPath: (a, b) => `${a}/${b}`,
      fileExists: (f) => p.files.has(f),
      readString: (f) => p.files.get(f), writeString: (f, v) => p.files.set(f, v),
      readImage: (f) => p.files.get(f), writeImage: (f, v) => p.files.set(f, v),
    }) },
  };
  p.run = async () => {
    p.widget = null; p.completed = false;
    await new AsyncFunction(...Object.keys(globals), source)(...Object.values(globals));
    expect(p.completed).toBe(true);
    return p.widget;
  };
  return p;
}

describe("on the Home Screen", () => {
  it("shows the tree and opens the PWA when tapped", async () => {
    const p = phone({ keychain: CONNECTED });
    const widget = await p.run();
    expect(widget.images).toEqual(["image:https://grow.test/art/1-thriving.png"]);
    expect(widget.texts).toEqual(["Health 90"]);
    expect(widget.url).toBe("https://grow.test");
    const minutes = (widget.refreshAfterDate - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15);
  });

  it("sends the token only to the API, and only in a header", async () => {
    const p = phone({ keychain: CONNECTED });
    await p.run();
    expect(p.requests.map((r) => [r.url, r.headers])).toEqual([
      ["https://grow.test/v1/tree", { Authorization: "Bearer secret" }],
      ["https://grow.test/art/1-thriving.png", {}],
    ]);
  });

  it("falls back to the cached tree with its age when offline", async () => {
    const p = phone({ keychain: CONNECTED });
    await p.run();
    const cached = JSON.parse(p.files.get("/docs/grow-state.json"));
    p.files.set("/docs/grow-state.json", JSON.stringify({ ...cached, fetchedAt: Date.now() - 3 * 3600_000 }));
    p.server.offline = true;
    const widget = await p.run();
    expect(widget.images).toHaveLength(1);
    expect(widget.texts).toEqual(["Health 90", "3 h old"]);
  });

  it("keeps the cached state and picture together when only the new picture fails", async () => {
    const p = phone({ keychain: CONNECTED });
    await p.run();
    p.server.tree = { ...TREE, stage: 2, health: 40, cond: "drooping" };
    p.server.imageFails = true;
    const widget = await p.run();
    expect(widget.images).toEqual(["image:https://grow.test/art/1-thriving.png"]);
    expect(widget.texts).toEqual(["Health 90", "0 min old"]);
  });

  it("says so when offline with nothing cached", async () => {
    const p = phone({ keychain: CONNECTED });
    p.server.offline = true;
    expect((await p.run()).texts).toEqual(["Can't reach Grow yet"]);
  });

  it("reports a rejected token, with or without a cache", async () => {
    const p = phone({ keychain: CONNECTED });
    p.server.status = 401;
    expect((await p.run()).texts[0]).toMatch(/^Token rejected/);
    p.server.status = 200;
    await p.run();
    p.server.status = 401;
    expect((await p.run()).texts).toEqual(["Health 90", "Token rejected, 0 min old"]);
  });

  it("asks for setup without prompting or fetching", async () => {
    const p = phone();
    expect((await p.run()).texts[0]).toMatch(/run this script/);
    expect(p.requests).toHaveLength(0);
    expect(p.alerts).toHaveLength(0);
  });
});

describe("in the Scriptable app", () => {
  it("saves the address and token, then previews", async () => {
    const p = phone({ inWidget: false, answers: [{ choice: 0, fields: [" https://grow.test/ ", " secret "] }] });
    const widget = await p.run();
    expect(Object.fromEntries(p.keychain)).toEqual(CONNECTED);
    expect(widget.images).toHaveLength(1);
  });

  it.each([["http://grow.test", "secret"], ["grow.test", "secret"], ["https://grow.test", " "]])(
    "refuses %j with token %j", async (url, token) => {
      const p = phone({ inWidget: false, answers: [{ choice: 0, fields: [url, token] }] });
      expect(await p.run()).toBeNull();
      expect(p.keychain.size).toBe(0);
    });
});
