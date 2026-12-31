/** Small drawing tools the animals share. */
export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2, sin = Math.sin, abs = Math.abs, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a: number, b: number, x: number) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const el = (c: Ctx, x: number, y: number, a: number, b: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
export const shape = (c: Ctx, f: string, d: string) => { c.fillStyle = f; c.fill(new Path2D(d)); };
export const line = (c: Ctx, f: string, w: number, d: string) => { c.strokeStyle = f; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(d)); };
export const eye = (c: Ctx, x: number, y: number, r: number, open = 1) => { c.save(); c.translate(x, y); c.scale(1, Math.max(.12, open)); el(c, 0, 0, r, r, 0, '#1d1210'); if (open > .5) el(c, r * .3, -r * .35, r * .34, r * .34, 0, '#fff'); c.restore(); };
export const blink = (t: number, k: number) => (t + k) % 4.3 < .14 ? 0 : 1;
