import { type Since, sinceSummary } from "./comeback.ts";

export interface SinceProps {
  since: Since;
  playing: boolean;
  onReplay: () => void;
  onSkip: () => void;
  onClose: () => void;
}

/** Sums up what grew since the last visit, and can show it again. */
export function SinceCard({ since, playing, onReplay, onSkip, onClose }: SinceProps) {
  // What arrived stays a surprise until the tree has shown it.
  if (playing) {
    return (
      <section className="since watching" aria-label="Your tree is growing">
        <p>Watch your tree catch up</p>
        <button className="secondary" onClick={onSkip}>Skip</button>
      </section>
    );
  }
  const { grew, brought } = sinceSummary(since);
  return (
    <section className="since" aria-label="Since you were last here">
      <h2>Since you were last here</h2>
      <p>{grew}</p>
      <ul>{brought.map((name) => <li key={name}>{name}</li>)}</ul>
      <div className="row">
        <button className="secondary" onClick={onClose}>Close</button>
        <button onClick={onReplay}>Watch again</button>
      </div>
    </section>
  );
}
