/**
 * What the screens need from a browser and jsdom doesn't have. Pictures are drawn on a real canvas,
 * so a mistake in the drawing code fails here too. Import it before any screen.
 */
import { useCanvas } from "@grow/art";
import { type Canvas, createCanvas, Path2D } from "@napi-rs/canvas";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

const SIZE = { clientWidth: 240, clientHeight: 300 };
let still = true;
/** Whether the phone asks for less motion. True at the start of each test, so pictures settle at once. */
export const setStill = (on: boolean) => {
  still = on;
};

class Observer {
  constructor(private readonly seen: (entries: { isIntersecting: boolean }[]) => void) {}
  observe() {
    this.seen([{ isIntersecting: true }]);
  }
  disconnect() {}
}

useCanvas(createCanvas as never);
const pictures = new WeakMap<HTMLCanvasElement, Canvas>();
Object.assign(HTMLCanvasElement.prototype, {
  getContext(this: HTMLCanvasElement) {
    const picture = pictures.get(this) ?? createCanvas(this.width, this.height);
    pictures.set(this, picture);
    if (picture.width !== this.width) picture.width = this.width;
    if (picture.height !== this.height) picture.height = this.height;
    const c = picture.getContext("2d");
    // One picture copied onto another: pass the real canvas behind it.
    const draw = Object.getPrototypeOf(c).drawImage;
    c.drawImage = ((image: unknown, ...rest: number[]) => {
      // One nobody has drawn on yet is blank.
      if (image instanceof HTMLCanvasElement) image.getContext("2d");
      (draw as (...all: unknown[]) => void).call(c, pictures.get(image as HTMLCanvasElement) ?? image, ...rest);
    }) as never;
    return c;
  },
});
for (const [name, value] of Object.entries(SIZE)) Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => value });
Object.assign(HTMLElement.prototype, {
  setPointerCapture() {},
  getAnimations: () => [],
  animate: () => ({ finished: Promise.resolve() }),
  getBoundingClientRect: () => new DOMRect(0, 0, SIZE.clientWidth, SIZE.clientHeight),
});
Object.assign(HTMLDialogElement.prototype, {
  showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  },
  close(this: HTMLDialogElement) {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  },
});
Object.assign(globalThis, {
  Path2D,
  ResizeObserver: Observer,
  IntersectionObserver: Observer,
  matchMedia: (query: string) => ({ matches: query.includes("reduced-motion") && still }),
  scrollTo: () => {},
});

beforeEach(() => {
  still = true;
  localStorage.clear();
  history.replaceState(null, "", "/");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
