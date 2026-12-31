import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const LABEL = 22;

/** Puts labeled pictures of one shape in rows, on a single image, and saves it. */
export async function saveSheet(file: string, pictures: { label: string; image: Buffer }[], columns: number, width: number) {
  const images = await Promise.all(pictures.map(({ image }) => loadImage(image)));
  const height = Math.round((width * images[0]!.height) / images[0]!.width);
  const across = Math.min(columns, images.length);
  const canvas = createCanvas(across * width, Math.ceil(images.length / across) * (height + LABEL));
  const c = canvas.getContext("2d");
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = "#1c2b22";
  c.font = "13px sans-serif";
  c.textBaseline = "middle";
  images.forEach((image, i) => {
    const [x, y] = [(i % across) * width, Math.floor(i / across) * (height + LABEL)];
    c.fillText(pictures[i]!.label, x + 6, y + LABEL / 2, width - 12);
    c.drawImage(image, x, y + LABEL, width, height);
  });
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, canvas.toBuffer("image/jpeg", 85));
  return `${canvas.width}x${canvas.height}`;
}
