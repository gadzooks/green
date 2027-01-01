import { type RefObject, useLayoutEffect } from "react";
import { calm } from "./Living.tsx";

/** 1 for the next one (left, or up), -1 for the one before. */
export type Step = 1 | -1;
const MS = 420;
const EASE = "cubic-bezier(0.25, 0.8, 0.3, 1)";

/** Which way the next picture comes in, and how far a finger had already pulled the old one. */
let turn: { axis: "X" | "Y"; way: Step; pulled: number } | null = null;
/** A copy of the picture that just left. */
let left: HTMLCanvasElement | null = null;

/** Call just before showing another tree (X) or forest (Y). Null if it isn't coming after all. */
export function slideTo(axis: "X" | "Y", way: Step | null, pulled = 0) {
  turn = way && { axis, way, pulled };
  left = null;
}

/** What is on screen now, without the names on top. */
function copyOf(view: HTMLElement): HTMLCanvasElement {
  const { left, top, width, height } = view.getBoundingClientRect();
  const scale = Math.min(devicePixelRatio || 1, 2);
  const copy = Object.assign(document.createElement("canvas"), { width: Math.round(width * scale), height: Math.round(height * scale) });
  const c = copy.getContext("2d")!;
  for (const canvas of view.querySelectorAll("canvas")) {
    if (!canvas.width || !canvas.height) continue;
    const at = canvas.getBoundingClientRect();
    c.drawImage(canvas, (at.left - left) * scale, (at.top - top) * scale, at.width * scale, at.height * scale);
  }
  return copy;
}

/** Slides a picture in while the one before it slides out, when `slideTo` asked for that. */
export function useSlide(view: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = view.current!;
    if (turn && left && !calm()) {
      const { axis, way, pulled } = turn;
      const old = left;
      const size = axis === "X" ? element.clientWidth : element.clientHeight;
      const options = { duration: MS, easing: EASE };
      const move = (from: number, to: number) => [{ transform: `translate${axis}(${from}px)` }, { transform: `translate${axis}(${to}px)` }];
      old.setAttribute("aria-hidden", "true");
      element.before(old);
      element.style.animation = "none";
      element.animate(move(way * size + pulled, 0), options);
      old.animate(move(pulled, -way * size), { ...options, fill: "forwards" }).finished.finally(() => old.remove());
    }
    turn = left = null;
    return () => {
      if (turn && !calm()) left = copyOf(element);
    };
  }, [view]);
}
