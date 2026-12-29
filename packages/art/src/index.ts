import { CONFIG, type Condition } from "@grow/engine";

/** Placeholder art until M3. Stage sets the silhouette, condition sets the posture. */

interface Look {
  leaf: string;
  wood: string;
  /** Degrees the plant leans over. */
  lean: number;
  /** Vertical squash of leaves, so foliage visibly sags. */
  sag: number;
  /** Leaves lying on the ground. */
  fallen: number;
  /** Share of the foliage still on the plant. */
  fullness: number;
}

const LOOKS: Record<Condition, Look> = {
  thriving: { leaf: "#3fae49", wood: "#8a5a34", lean: 0, sag: 1, fallen: 0, fullness: 1 },
  okay: { leaf: "#9dbb3c", wood: "#8a5a34", lean: 7, sag: 0.88, fallen: 0, fullness: 0.8 },
  drooping: { leaf: "#d79a2b", wood: "#7d5a3f", lean: 17, sag: 0.7, fallen: 2, fullness: 0.6 },
  wilted: { leaf: "#a0674a", wood: "#6f5a4c", lean: 30, sag: 0.5, fallen: 5, fullness: 0.3 },
};

const GROUND_Y = 172;

const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, extra = "") =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${extra}/>`;

/** A leaf attached at (x, y). Side is -1 for left or 1 for right. */
function leaf(x: number, y: number, length: number, side: -1 | 1, look: Look): string {
  // Healthy leaves point up and out. Unhealthy ones hang down.
  const angle = side * (-35 + (1 - look.sag) * 170);
  return ellipse(x + (side * length) / 2, y, length / 2, length / 4, look.leaf,
    ` transform="rotate(${angle} ${x} ${y})"`);
}

function stem(height: number, pairs: number, look: Look): string {
  const top = GROUND_Y - height;
  const leaves = Array.from({ length: pairs }, (_, i) => {
    const y = top + (i * height) / (pairs + 0.6);
    const size = 30 + i * 5;
    return leaf(100, y, size, -1, look) + leaf(100, y, size, 1, look);
  });
  return `<path d="M100 ${GROUND_Y}V${top}" stroke="${look.wood}" stroke-width="6" stroke-linecap="round"/>${leaves.join("")}`;
}

/** Foliage blobs as [dx, dy, radius] from the top of the trunk, most important first. */
type Blob = readonly [number, number, number];

function tree(height: number, width: number, blobs: readonly Blob[], look: Look): string {
  const top = GROUND_Y - height;
  const kept = blobs.slice(0, Math.max(1, Math.round(blobs.length * look.fullness)));
  const branches = blobs
    .map(([dx, dy]) => `<path d="M100 ${top + 14}L${100 + dx} ${top + dy}" stroke="${look.wood}" stroke-width="${width / 3}" stroke-linecap="round"/>`)
    .join("");
  const foliage = kept
    .map(([dx, dy, r]) => ellipse(100 + dx, top + dy + (1 - look.sag) * 20, r, r * look.sag, look.leaf))
    .join("");
  return `<path d="M${100 - width / 2} ${GROUND_Y}L${100 - width / 4} ${top}h${width / 2}L${100 + width / 2} ${GROUND_Y}z" fill="${look.wood}"/>${branches}${foliage}`;
}

function plant(stage: number, look: Look): string {
  switch (stage) {
    case 0:
      return ellipse(100, GROUND_Y - 12, 15, 21 * (0.6 + 0.4 * look.sag), look.wood) +
        // The shoot shrinks and disappears as health falls.
        (look.fullness > 0.5 ? leaf(100, GROUND_Y - 30, 26 * look.fullness, 1, look) : "");
    case 1:
      return stem(42, 1, look);
    case 2:
      return stem(74, 3, look);
    case 3:
      return tree(74, 10, [[0, -14, 27], [-20, 6, 17], [20, 6, 17]], look);
    case 4:
      return tree(82, 15, [[0, -20, 32], [-30, 2, 24], [30, 2, 24], [0, 8, 22]], look);
    default:
      return tree(88, 24, [[0, -34, 38], [-42, -6, 32], [42, -6, 32], [-20, 12, 26], [22, 12, 26]], look);
  }
}

export function renderTree(stage: number, cond: Condition): string {
  const look = LOOKS[cond];
  const fallen = Array.from({ length: look.fallen }, (_, i) =>
    ellipse(48 + i * 26, GROUND_Y + 5 + (i % 2) * 5, 7, 3, look.leaf)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">` +
    ellipse(100, GROUND_Y + 6, 74, 12, "#6b4a33") +
    `<g fill="none" transform="rotate(${look.lean} 100 ${GROUND_Y})">${plant(stage, look)}</g>${fallen}</svg>`;
}

/** App icon: a sprout on a solid square, inset for maskable cropping. */
export function renderIcon(): string {
  const art = renderTree(2, "thriving").replace("<svg ", '<svg x="35" y="30" width="130" height="130" ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#bfe0ea"/>${art}</svg>`;
}

export const STAGES = CONFIG.stages.map((_, stage) => stage);
export const CONDITIONS = CONFIG.conditions.map((c) => c.name);
export const artName = (stage: number, cond: Condition) => `${stage}-${cond}.png`;
