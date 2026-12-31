import art from "./grids.png";
import type { Air } from "./sim";
// The grids of the explainer: every setting at once. The crystals are from the model. They were grown one time (`bake` in src/lab-science.ts) and lie in grids.png:
// one twelfth of each crystal, where a pixel says how large the crystal was when that ice froze. So a picture can show any moment.
export const TW = 206, TH = 103, ACROSS = 10;
/** Numbers that make shapes like the ones grown in laboratories at `C` degrees. The model itself has no thermometer. `damp` is 1 in a cloud with drops. */
export const cloud = (C: number, damp: number): Air => { const near = Math.exp(-(((C + 14.3) / 1.9) ** 2)); return { rho: .46 + .14 * damp, beta: 1.62 - .34 * near, mu: .095 - .04 * near, alpha: .08, theta: 0, kappa: .003, gamma: 5e-5 }; };
export const AIR: Air = { rho: .55, beta: 1.3, mu: .07, alpha: .08, theta: 0, kappa: .003, gamma: 5e-5 };
const mix = (a: Air, b: Air, f: number) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v + (b[k as keyof Air] - v) * f])) as Air;
export type Way = (r: number) => Air;
/** `x` and `y` name the axes. `air` is what cell i, j grew in, or null for a drawing. `stage` is how far row j has grown. */
export type Grid = { x: string; y: string; cols: string[]; rows: string[]; air: (i: number, j: number) => Way | null; stage?: number[]; same?: (i: number, j: number) => boolean; first: number; tile: (i: number, j: number) => number };
const deg = (C: number) => `−${-C} °C`, num = (v: number) => v.toFixed(2);

const VAPOR = [.45, .5, .55, .6, .65], HARD = [1.1, 1.24, 1.38, 1.52, 1.66], TEMP = [-2, -5, -11.5, -14.3, -17, -20.5], DAMP = [1.2, 1, .8, .6, .4], FALL = [-11, -13, -14.3, -16, -20], up = [...VAPOR].reverse();
const arm: Grid = { x: "Water vapor in the air", y: "Time", cols: VAPOR.map(num), rows: ["start", "", "", "", "end"], stage: [40, 80, 120, 160, 200], air: (i) => () => ({ ...AIR, beta: 1.45, mu: .08, rho: VAPOR[i] }), first: 0, tile: (i) => i };
const flat: Grid = { x: "How hard it is to attach to a flat side", y: "Water vapor in the air", cols: HARD.map(num), rows: up.map(num), air: (i, j) => () => ({ ...AIR, rho: up[j], beta: HARD[i] }), first: 5, tile: (i, j) => j * 5 + i };
const lab: Grid = { x: "Temperature", y: "Moisture", cols: TEMP.map(deg), rows: ["damp", "", "", "", "dry"], air: (i, j) => i < 2 ? null : () => cloud(TEMP[i], DAMP[j]), first: 30, tile: (i, j) => j * 4 + i - 2 };
const turn: Grid = { x: "Second half of the fall", y: "First half of the fall", cols: FALL.map(deg), rows: FALL.map(deg), air: (i, j) => (r) => mix(cloud(FALL[j], 1), cloud(FALL[i], 1), Math.min(1, Math.max(0, (r - 90) / 20))), same: (i, j) => i === j, first: 50, tile: (i, j) => j * 5 + i };
export const GRIDS = { arm, flat, lab, turn };
/** All crystals of the sheet, in order. */
export const jobs = () => { const out: Way[] = []; for (const g of Object.values(GRIDS)) g.rows.forEach((_, j) => g.cols.forEach((_, i) => { const a = g.air(i, j); if (a) out[g.first + g.tile(i, j)] = a; })); return out; };

let ages: Uint8Array | null = null;
const img = new Image(); img.onload = () => { const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; ages = new Uint8Array(c.width * c.height); for (let i = 0; i < ages.length; i++) ages[i] = d[i * 4]; }; img.src = art;
const maps = new Map<number, Int32Array>(), cells = new Map<number, { c: HTMLCanvasElement; r: number }>();
/** The pixel of a twelfth that each pixel of a picture shows, for a crystal with one arm up. */
const mapOf = (n: number, fold: (x: number, y: number) => [number, number]) => { let m = maps.get(n); if (m) return m; maps.clear(); cells.clear(); m = new Int32Array(n * n); const R = 206, c = Math.cos(Math.PI / 6);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = ((i + .5) / n * 2 - 1) * R, Y = (1 - (j + .5) / n * 2) * R, [u, v] = fold(X * c + Y * .5, -X * .5 + Y * c), x = Math.min(TW - 1, Math.round(u)); m[j * n + i] = Math.min(Math.round(v), x >> 1) * TW * ACROSS + x; } maps.set(n, m); return m; };
/** A picture of crystal `t` when it was as large as `r`, `n` pixels wide. `key` keeps the pictures of one crystal at two moments apart. */
export const picture = (t: number, key: number, r: number, n: number, fold: (x: number, y: number) => [number, number]) => {
  const m = mapOf(n, fold); let q = cells.get(key); if (!q) { const c = document.createElement("canvas"); c.width = c.height = n; cells.set(key, q = { c, r: -1 }); } r = Math.round(r);
  if (q.r !== r && ages) { q.r = r; const g = q.c.getContext("2d")!, im = g.createImageData(n, n), d = new Uint32Array(im.data.buffer), o = Math.floor(t / ACROSS) * TH * TW * ACROSS + t % ACROSS * TW;
    for (let i = 0; i < m.length; i++) { const a = ages[o + m[i]]; if (a && a <= r) { const v = 234 + (a * .075 | 0) - (a % 20 < 2 ? 16 : 0); d[i] = 0xff000000 | 255 << 16 | Math.min(255, v + 5) << 8 | v; } } g.putImageData(im, 0, 0); }
  return q.c;
};
