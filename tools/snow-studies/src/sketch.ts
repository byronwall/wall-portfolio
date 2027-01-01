// What the lines of a hand mean as ice. A line is an arm, a closed loop is a plate, and all of it hangs on the center.
// The pad draws this shape as ice, and the search looks for the same shape.
import type { Card, Light, Painter } from "./render";
import { fold, leafOf, type Bed, type Leaf } from "./sim";

export type Stroke = [number, number][];
const T = 200, H = Math.sqrt(3) / 2, WIDE = 6, THIN = 4.5, S60 = Math.PI / 3; // sites from the center to the tip, and half the width of a line and of the arm that carries it
/** The points of a line, close together. */
const walk = (s: Stroke, k = 1): Stroke => { const out: Stroke = [[s[0][0] * k, s[0][1] * k]]; for (let i = 1; i < s.length; i++) { const [x, y] = s[i - 1], [u, v] = s[i], n = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) * T / 2)); for (let q = 1; q <= n; q++) out.push([(x + (u - x) * q / n) * k, (y + (v - y) * q / n) * k]); } return out; };
/** The nearest point on an arm, and how far it is. */
const onArm = ([x, y]: [number, number]) => { const a = Math.round(Math.atan2(y, x) / S60) * S60, r = Math.max(0, x * Math.cos(a) + y * Math.sin(a)), p: [number, number] = [r * Math.cos(a), r * Math.sin(a)]; return { p, far: Math.hypot(x - p[0], y - p[1]) }; };
/** A hand does not end a line exactly. Ends that nearly meet each other or an arm are joined. */
const joined = (s: Stroke): Stroke => {
  const a = s[0], b = s.at(-1)!, long = s.reduce((t, p, i) => i ? t + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0, 0); if (long > .3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < .12) return [...s, a];
  const p = onArm(a), q = onArm(b); return [...(p.far < .1 ? [p.p] : []), ...s, ...(q.far < .1 ? [q.p] : [])];
};
export type Shape = { a: Float32Array; W: number; tip: number; share: number };
/** The ice of a drawing, in the layout of a picture of the sim: `W` sites wide, with the radius as the time that it froze. `share` is how much of it is plate. */
export const shape = (strokes: Stroke[], W: number, scale = 1): Shape => {
  const h = (W >> 1) + 1, on = new Uint8Array(W * h), hand = new Uint8Array(W * h), line = new Uint8Array(W * h), all = strokes.filter((s) => s.length > 1).map((s) => walk(joined(s), scale)); let tip = 0;
  const id = (i: number, j: number) => { if (j < 0) { i -= j; j = -j; } if (2 * j > i) j = i - j; return i < 0 || i >= W || j < 0 ? -1 : j * W + i; };
  const dab = (u: number, v: number, wide: number, own = false) => { const x = u - v / 2, y = v * H, r = Math.ceil(wide * 1.2); for (let j = Math.round(v) - r; j <= v + r; j++) for (let i = Math.round(u) - r; i <= u + r; i++) if (Math.hypot(i - j / 2 - x, j * H - y) <= wide) { const k = id(i, j); if (k >= 0) { on[k] = 1; if (own) hand[k] = 1; tip = Math.max(tip, k % W); } } };
  for (const s of all) {
    let near = Infinity, root: [number, number] = [0, 0]; for (const [x, y] of s) { const p = fold(x * T, y * T), k = id(Math.round(p[0]), Math.round(p[1])); if (k >= 0) line[k] = 1; dab(...p, WIDE, true); if (p[1] < near) { near = p[1]; root = p; } }
    for (let t = 0; t < near; t++) dab(root[0] - t, near - t, THIN); // a side branch leaves its arm at 60 degrees
    for (let r = 0; r <= root[0] - near; r++) dab(r, 0, THIN);
  }
  // What the outside cannot reach is inside a loop of the hand, and is ice. The stems that carry a line close nothing.
  const out = new Uint8Array(W * h), edge: number[] = []; for (let j = 0; 2 * j < W; j++) if (!hand[j * W + W - 1]) { out[j * W + W - 1] = 1; edge.push(j * W + W - 1); }
  for (let k = edge.pop(); k !== undefined; k = edge.pop()) { const i = k % W, j = (k - i) / W; for (const [a, b] of [[1, 0], [1, 1], [0, 1], [-1, 0], [-1, -1], [0, -1]]) { const n = id(i + a, j + b); if (n >= 0 && !hand[n] && !out[n]) { out[n] = 1; edge.push(n); } } }
  const a = new Float32Array(W * h * 4); let ice = 0, plate = 0;
  if (all.length) for (let j = 0; 2 * j < W; j++) for (let i = 2 * j; i < W; i++) { const k = j * W + i; if (out[k] && !on[k]) continue; ice++; if (!on[k]) plate++; a[k * 4 + 2] = line[k] ? 1.5 : on[k] ? 1.15 : .8; a[k * 4 + 3] = Math.max(1, i); }
  return { a, W, tip, share: ice ? plate / ice : 0 };
};

/** A drawing as a picture of ice. */
export class Sketch {
  card: Card | null = null; private leaf: Leaf; private is = ""; private gl; private painter; private bed;
  constructor(gl: WebGL2RenderingContext, painter: Painter, bed: Bed) { this.gl = gl; this.painter = painter; this.bed = bed; this.leaf = leafOf(gl, bed.W, bed.H); }
  /** Draws only when the lines, the light or the size are new. */
  show(strokes: Stroke[], light: Light, px: number, view: number) {
    const n = Math.min(2048, 2 ** Math.ceil(Math.log2(Math.max(96, px * .92)))), is = `${light.name}${n}${strokes.map((s) => `${s.length}:${s.at(-1)}`).join("|")}`; if (is === this.is) return; this.is = is;
    if (this.card?.n !== n) { if (this.card) this.painter.drop(this.card); this.card = this.painter.card(n); }
    const { gl, bed } = this; gl.bindTexture(gl.TEXTURE_2D, this.leaf.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, bed.W, bed.H, gl.RGBA, gl.FLOAT, shape(strokes, bed.W).a);
    this.painter.fill(this.card, { texture: this.leaf.t, ghost: this.leaf, held: 0, radius: bed.W, size: T }, { light, q: Array(24).fill(.4), view, until: 1e9, spot: [0, 0, .5] });
  }
}

const at = (r: number, deg: number): [number, number] => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];
/** A point beside the first arm: `r` along it, `d` away from it. */
const by = (r: number, d: number): [number, number] => [r, d];
const twig = (r: number, n: number): Stroke => [by(r, 0), by(r + n / 2, n * H)];
/** Drawings to start from. */
export const STARTS: { name: string; strokes: Stroke[] }[] = [
  { name: "Star", strokes: [[at(0, 0), at(1, 0)]] },
  { name: "Plate", strokes: [[at(.98, 0), at(.98, 60)]] },
  { name: "Fern", strokes: [[at(0, 0), at(1, 0)], twig(.36, .2), twig(.5, .27), twig(.64, .24), twig(.78, .15)] },
  { name: "Plates on arms", strokes: [[at(0, 0), at(.6, 0)], [by(.58, 0), by(.68, .17), by(.9, .17), by(1, 0)]] },
  { name: "Plate with arms", strokes: [[at(.5, 0), at(.5, 60)], [at(.5, 0), at(1, 0)], twig(.7, .18)] },
  { name: "Broad star", strokes: [[at(1, 0), by(.86, .2), at(.3, 30)]] },
];
/** What the ghost hand draws on an empty pad: an arm, then a loop. */
export const SHOWN: Stroke[] = [walk([at(0, 90 - 30), at(.62, 90 - 30)]), walk([at(.6, 60), at(.72, 73), at(.92, 71), at(1, 60)])];
