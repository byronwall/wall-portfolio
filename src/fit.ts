// Lab only: outlines of Bentley's photos and of grown crystals on one folded polar grid, so that they can be compared.
import { Sim, fold } from "./sim";
import { weather, type Sky } from "./weather";
export const RS = 72, TS = 20, SIZE = 200;
/** file, number, center x, y and rough tip radius in the photo's pixels. */
export const PHOTOS: [string, number, number, number, number][] = [
  ["Bentley_Snowflake_872.jpg", 872, 780, 565, 556],
  ...([[889, 137, 136, 127], [890, 556, 141, 118], [891, 965, 138, 129], [892, 139, 522, 133], [893, 558, 521, 132], [894, 967, 523, 150], [895, 145, 903, 157], [896, 561, 898, 166], [897, 968, 890, 126], [898, 145, 1283, 113], [899, 559, 1273, 159], [900, 969, 1273, 112]] as const).map(([n, x, y, r]) => ["SnowflakesWilsonBentley.jpg", n, x, y, r] as [string, number, number, number, number]),
];
const ang = (t: number) => (t + .5) / TS * Math.PI / 6, rad = (r: number) => (r + .5) / RS * 1.02;
const load = async (f: string) => { const i = new Image(); i.src = `/sources/${f}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(i, 0, 0); return x; };
export const targets = async () => {
  const pics = new Map<string, CanvasRenderingContext2D>(), out = [];
  for (const [f, n, X, Y, R0] of PHOTOS) {
    if (!pics.has(f)) pics.set(f, await load(f)); const x = pics.get(f)!, S = 256, c = document.createElement("canvas"); c.width = c.height = S;
    const g = c.getContext("2d", { willReadFrequently: true })!, half = R0 * 1.12, k = S / (2 * half); g.filter = "blur(1.6px)"; g.drawImage(x.canvas, X - half, Y - half, 2 * half, 2 * half, 0, 0, S, S);
    const d = g.getImageData(0, 0, S, S).data, on = (u: number, v: number) => { const i = Math.round(u), j = Math.round(v); return i < 0 || j < 0 || i >= S || j >= S || d[(j * S + i) * 4 + 1] < 52 ? 0 : 1; };
    const sample = (cx: number, cy: number, r: number, turn: number) => { const m = new Float32Array(RS * TS); for (let a = 0; a < RS; a++) for (let b = 0; b < TS; b++) { let s = 0; for (let q = 0; q < 12; q++) { const w = (q >> 1) * Math.PI / 3 + (q & 1 ? -1 : 1) * ang(b) + turn; s += on(cx + Math.cos(w) * rad(a) * r, cy + Math.sin(w) * rad(a) * r); } m[a * TS + b] = s / 12; } return m; };
    // The right center and turn make the twelve parts agree best.
    const agree = (m: Float32Array) => { let s = 0; for (let a = 0; a < RS; a++) for (let b = 0; b < TS; b++) s += (m[a * TS + b] - .5) ** 2 * (a + .5); return s; };
    let best = { s: -1, x: S / 2, y: S / 2, r: R0 * k, t: 0 };
    for (const step of [4, 2, 1]) { const o = { ...best }; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let t = -2; t <= 2; t++) for (const z of [-1, 0, 1]) { const q = { x: o.x + i * step, y: o.y + j * step, r: o.r + z * step, t: o.t + t * step * .006 }, s = agree(sample(q.x, q.y, q.r, q.t)); if (s > best.s) best = { ...q, s }; } }
    const long = sample(best.x, best.y, best.r * 1.1, best.t); let tip = 0; for (let a = 0; a < RS; a++) if (long[a * TS] >= .5 && rad(a) * best.r * 1.1 < R0 * k * 1.04) tip = rad(a) * best.r * 1.1; // the tip sets the scale. The white frame lies further out
    out.push({ n, f, cx: X - half + best.x / k, cy: Y - half + best.y / k, r: tip / k, turn: best.t, m: [...sample(best.x, best.y, tip, best.t)].map((v) => +v.toFixed(2)) });
  }
  return out;
};
/** A photo cut round and turned, so that it has the scale and the arms of a drawn crystal. */
export const print = async (t: { f: string; cx: number; cy: number; r: number; turn: number }, S: number) => {
  const pic = await load(t.f), c = document.createElement("canvas"), g = c.getContext("2d")!, k = S / 2 / (t.r * 1.14); c.width = c.height = S; g.fillStyle = "#070707"; g.fillRect(0, 0, S, S);
  g.beginPath(); g.arc(S / 2, S / 2, t.r * 1.035 * k, 0, 7); g.clip(); g.translate(S / 2, S / 2); g.rotate(Math.PI / 6 - t.turn); g.scale(k, k); g.imageSmoothingQuality = "high"; g.drawImage(pic.canvas, -t.cx, -t.cy); return c.toDataURL("image/webp", .86);
};
let sim: Sim;
export const outline = (gl: WebGL2RenderingContext, k: Sky) => {
  sim ??= new Sim(gl, SIZE); const w = weather(k, SIZE); sim.seed(w(2).rho); sim.grow(w, Infinity, SIZE, 50000); const a = sim.read(), m: number[] = [];
  for (let r = 0; r < RS; r++) for (let t = 0; t < TS; t++) { const p = rad(r) * sim.radius, [u, v] = fold(p * Math.cos(ang(t)), p * Math.sin(ang(t))), x = Math.round(u); m.push(a[(Math.min(Math.round(v), x >> 1) * sim.W + x) * 4 + 3] > 0 ? 1 : 0); }
  return m;
};
export const score = (a: number[], b: number[]) => { let lo = 0, hi = 0; for (let r = 0; r < RS; r++) for (let t = 0; t < TS; t++) { const p = a[r * TS + t], q = b[r * TS + t]; lo += Math.min(p, q) * (r + .5); hi += Math.max(p, q) * (r + .5); } return lo / hi; };
