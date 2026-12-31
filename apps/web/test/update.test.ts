// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { keepUpdated } from "../src/update.ts";

const reload = vi.fn();
let looked: ReturnType<typeof vi.fn>;
let worker: EventTarget & { controller: object | null; register: ReturnType<typeof vi.fn> };
/** Starts the app, already run by an older version unless this is a first visit. */
async function start(controller: object | null = {}) {
  looked = vi.fn(async () => {});
  worker = Object.assign(new EventTarget(), { controller, register: vi.fn(async () => ({ update: looked })) });
  vi.stubGlobal("navigator", { serviceWorker: worker });
  keepUpdated();
  await vi.waitFor(() => expect(worker.register).toHaveBeenCalledWith("/sw.js"));
}
const updated = () => worker.dispatchEvent(new Event("controllerchange"));
const comeBack = () => document.dispatchEvent(new Event("visibilitychange"));

beforeEach(() => {
  vi.stubEnv("PROD", true);
  vi.stubGlobal("location", { reload });
});
afterEach(() => {
  reload.mockClear();
  document.body.innerHTML = "";
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("moves an open app to the new version by itself", async () => {
  await start();
  expect(reload).not.toHaveBeenCalled();
  updated();
  expect(reload).toHaveBeenCalledTimes(1);
});

it("doesn't reload on a first visit, which is already current", async () => {
  await start(null);
  updated();
  expect(reload).not.toHaveBeenCalled();
});

it("never reloads over a form, and does so on a later return instead", async () => {
  await start();
  document.body.innerHTML = "<form></form>";
  updated();
  comeBack();
  expect(reload).not.toHaveBeenCalled();
  document.body.innerHTML = "";
  comeBack();
  expect(reload).toHaveBeenCalled();
});

it("looks for a new version each time the app is opened again", async () => {
  await start();
  comeBack();
  expect(looked).toHaveBeenCalled();
});

it("does nothing while developing", () => {
  vi.stubEnv("PROD", false);
  const register = vi.fn();
  vi.stubGlobal("navigator", { serviceWorker: { register } });
  keepUpdated();
  expect(register).not.toHaveBeenCalled();
});
