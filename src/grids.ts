import art from "./grids.png";
import { airSky, cloud, cloudSky } from "./lab";
import type { Sky } from "./weather";
import type { Air } from "./sim";
// The grids of the explainer: every setting at once. The crystals are from the model. They were grown one time (`bake` in src/lab-science.ts) and lie in grids.png:
// one twelfth of each crystal, where a pixel says how large the crystal was when that ice froze. So a picture can show any moment.
export const TW = 206, TH = 103, ACROSS = 10;
export const AIR: Air = { rho: .55, beta: 1.3, mu: .07, alpha: .08, theta: 0, kappa: .003, gamma: 5e-5 };
const mix = (a: Air, b: Air, f: number) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v + (b[k as keyof Air] - v) * f])) as Air;
export type Way = (r: number) => Air;
/** An axis: its name, and the way that it grows: 1 is right or up, -1 is down, 0 has no arrow. */
export type Axis = { name: string; way: 1 | -1 | 0 };
/** `air` is what cell i, j grew in, or null for a drawing. `stage` is how far column i has grown. `turns` is how the air changes in column i, in degrees. `still` is the column where it does not. `ends` says what the last crystal of the top row and of the bottom row is, and how it looks. */
export type Grid = { x: Axis; y: Axis; cols: string[]; rows: string[]; air: (i: number, j: number) => Way | null; warm?: number[]; stage?: number[]; turns?: number[]; still?: number; ends: [[string, string], [string, string]]; first: number; tile: (i: number, j: number) => number };
const deg = (C: number) => `−${-C} °C`, num = (v: number) => v.toFixed(2);

const VAPOR = [.65, .6, .55, .5, .45], HARD = [1.1, 1.24, 1.38, 1.52, 1.66], TEMP = [-2, -5, -11.5, -14.3, -17, -20.5], DAMP = [1.2, 1, .8, .6, .4], FIRST = [-13.5, -14.3, -15.5, -17, -18.5], TURN = [3.5, 1.5, 0, -1.5, -3.5];
const arm: Grid = { x: { name: "Time", way: 1 }, y: { name: "More water vapor", way: 1 }, cols: ["start", "", "", "", "end"], rows: VAPOR.map(num), stage: [40, 80, 120, 160, 200], air: (_, j) => () => ({ ...AIR, beta: 1.45, mu: .08, rho: VAPOR[j] }), ends: [["Fully grown in the dampest air", "Thin arms with pointed tips"], ["Fully grown in the driest air", "Wide arms with blunt tips"]], first: 0, tile: (_, j) => j };
const flat: Grid = { x: { name: "Harder to attach to a flat side", way: 1 }, y: { name: "More water vapor", way: 1 }, cols: HARD.map(num), rows: VAPOR.map(num), air: (i, j) => () => ({ ...AIR, rho: VAPOR[j], beta: HARD[i] }), ends: [["Hard to attach, damp air", "Thick arms with side branches"], ["Hard to attach, dry air", "Six wide, flat arms"]], first: 5, tile: (i, j) => j * 5 + i };
const lab: Grid = { x: { name: "Colder", way: 1 }, y: { name: "Damper", way: 1 }, cols: TEMP.map(deg), rows: DAMP.map(() => ""), warm: TEMP, air: (i, j) => i < 2 ? null : () => cloud(TEMP[i], DAMP[j]), ends: [["Coldest and dampest air", "Six wide, flat arms"], ["Coldest and driest air", "A flat plate with six sides"]], first: 30, tile: (i, j) => j * 4 + i - 2 };
const turn: Grid = { x: { name: "Halfway through, the air gets", way: 0 }, y: { name: "Colder at the start", way: -1 }, cols: ["much warmer", "warmer", "no change", "cooler", "much cooler"], rows: FIRST.map(deg), turns: TURN, still: 2, air: (i, j) => (r) => mix(cloud(FIRST[j], 1), cloud(FIRST[j] + TURN[i], 1), Math.min(1, Math.max(0, (r - 90) / 20))), ends: [["Mild at first, then much cooler", "Branches inside, wide tips outside"], ["Cold at first, then even colder", "Six wide, flat arms"]], first: 50, tile: (i, j) => j * 5 + i };
export const GRIDS = { arm, flat, lab, turn };
/** The crystal of a cell with its settings, for scientist mode. */
export const skyAt = (g: Grid, i: number, j: number): Sky | null => { const a = g.air(i, j); return !a ? null : g === lab ? cloudSky(() => TEMP[i], DAMP[j]) : g === turn ? cloudSky((t) => FIRST[j] + TURN[i] * Math.min(1, Math.max(0, (t - .45) / .1)), 1) : airSky(a); };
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
