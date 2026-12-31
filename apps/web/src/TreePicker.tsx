import { TREES } from "@grow/art";
import { type Season, SEASONS, TREE_KINDS, type TreeKind } from "@grow/engine";
import { Thumbnail } from "./TreeCanvas.tsx";

export const SEASON_NAMES: Record<Season, string> = { home: "Natural", golden: "Autumn", winter: "Winter" };

interface Props {
  tree: TreeKind;
  season: Season;
  /** How to draw every kind, both from 0 to 1. */
  growth: number;
  health: number;
  onPick: (choice: { tree?: TreeKind; season?: Season }) => void;
}

export function TreePicker({ tree, season, growth, health, onPick }: Props) {
  return (
    <div className="picker">
      <div className="trees" role="group" aria-label="Kind of tree">
        {TREE_KINDS.map((kind) => (
          <button type="button" key={kind} aria-pressed={kind === tree} onClick={() => onPick({ tree: kind })}>
            <Thumbnail tree={kind} season={season} growth={growth} health={health} />
            {TREES[kind].name}
          </button>
        ))}
      </div>
      <div className="seasons" role="group" aria-label="Season">
        {SEASONS.map((name) => (
          <button type="button" key={name} aria-pressed={name === season} onClick={() => onPick({ season: name })}>
            {SEASON_NAMES[name]}
          </button>
        ))}
      </div>
    </div>
  );
}
