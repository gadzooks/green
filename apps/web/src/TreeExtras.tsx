import { draw, leavesFor, sizeFor, stageName } from "@grow/art";
import { ENDLESS_TREE, TREE_KINDS, type Season, type TreeKind } from "@grow/engine";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Client } from "./api.ts";
import type { Memory } from "./memories.ts";
import { Thumbnail } from "./TreeCanvas.tsx";

const day = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
const short = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
export const weekName = (week: string) => `Week of ${short.format(new Date(week))}`;

export function Popup({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} className="popup" aria-label={title} onClose={onClose}>
      <h2>{title}</h2>
      {children}
      <button className="quiet" onClick={() => dialog.current?.close()}>Close</button>
    </dialog>
  );
}

/** What one lantern holds. Only its owner ever sees this. */
export function MemoryCard({ memory, onClose }: { memory: Memory; onClose: () => void }) {
  return (
    <Popup title={weekName(memory.week)} onClose={onClose}>
      <ul className="memory">
        {memory.workouts.map((w) => <li key={w.id}>{w.type}, {w.minutes} min<small>{day.format(new Date(w.date))}</small></li>)}
      </ul>
    </Popup>
  );
}

/** Choosing the next seed plants the finished tree in the forest. */
export function PlantDialog({ api, tree, season, onClose }: { api: Client; tree: TreeKind; season: Season; onClose: (planted: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const plant = async (next: TreeKind) => {
    setBusy(true);
    const result = await api.plant(next);
    setBusy(false);
    if (result.kind === "ok") onClose(true);
    else setError(`Not planted. ${result.kind === "failed" ? result.message : "Your token no longer works"}.`);
  };
  return (
    <Popup title="Plant it for good" onClose={() => onClose(false)}>
      <p>{stageName(tree, 6)} will stand in the forest from now on, and you'll start again from a seed. {tree === ENDLESS_TREE && "A banyan never has to stop spreading, so there's no hurry. "}This can't be undone. What will you grow next?</p>
      <div className="trees">
        {TREE_KINDS.map((kind) => (
          <button key={kind} disabled={busy} onClick={() => plant(kind)}>
            <Thumbnail tree={kind} season={season} growth={1} health={1} />{stageName(kind, 6)}
          </button>
        ))}
      </div>
      <p role="alert">{error}</p>
    </Popup>
  );
}

const CLIP = { width: 540, height: 675, growMs: 4500, holdMs: 1200 };
const VIDEO_TYPES = ["video/mp4", "video/webm"];

/** Plays the tree from seed to today, and records it where the browser can. */
export function ClipDialog({ tree, season, growth, health, onClose }: { tree: TreeKind; season: Season; growth: number; health: number; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [clip, setClip] = useState<File | null>(null);
  const [playing, setPlaying] = useState(true);
  const [round, setRound] = useState(0);

  useEffect(() => {
    const element = canvas.current!;
    const look = { tree, season, health: leavesFor(health) };
    draw(element, { ...look, growth: 0 });
    const type = typeof MediaRecorder === "undefined" || !element.captureStream ? undefined : VIDEO_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = type && round === 0 ? new MediaRecorder(element.captureStream(30), { mimeType: type }) : null;
    const parts: Blob[] = [];
    let wanted = true;
    if (recorder) {
      recorder.ondataavailable = (event) => parts.push(event.data);
      recorder.onstop = () => wanted && setClip(new File(parts, `my-tree.${type === "video/mp4" ? "mp4" : "webm"}`, { type }));
      recorder.start();
    }
    setPlaying(true);
    let frame = 0;
    let start: number | undefined;
    const step = (now: number) => {
      start ??= now;
      const elapsed = now - start;
      draw(element, { ...look, growth: sizeFor(growth, tree) * Math.min(1, elapsed / CLIP.growMs) });
      if (elapsed < CLIP.growMs + CLIP.holdMs) {
        frame = requestAnimationFrame(step);
        return;
      }
      setPlaying(false);
      recorder?.stop();
    };
    frame = requestAnimationFrame(step);
    return () => {
      wanted = false;
      cancelAnimationFrame(frame);
      if (recorder?.state === "recording") recorder.stop();
    };
  }, [tree, season, growth, health, round]);

  const share = async () => {
    if (!clip) return;
    if (navigator.canShare?.({ files: [clip] })) return navigator.share({ files: [clip] }).catch(() => {});
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(clip), download: clip.name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  };

  return (
    <Popup title="Seed to today" onClose={onClose}>
      <canvas ref={canvas} width={CLIP.width} height={CLIP.height} className="clip" role="img" aria-label="Your tree growing from a seed to its size today" />
      <div className="row">
        <button className="secondary" disabled={playing} onClick={() => setRound((n) => n + 1)}>Play again</button>
        <button disabled={!clip} onClick={share}>{clip || !playing ? "Share clip" : "Recording"}</button>
      </div>
      {!playing && !clip && <p className="note">This browser can't make a video, but a screen recording works.</p>}
    </Popup>
  );
}
