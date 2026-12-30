import type { Plate } from "./plate.ts";
import { copies, grid, inv, masks, scaleOf, at as put, type Look } from "./press.ts";
import { mul, type M } from "./shapes.ts";

/** A spot where two inks meet: its place on the sheet, and the two inks. */
export type Spot = { x: number; y: number; low: number; high: number };
/** The marks a printer would draw to line the inks up: the edges of one block, and for each ink the place where it meets an ink below it most closely. */
export function guides(p: Plate, L: Look, W: number, H: number): { corners: [number, number][]; spots: Spot[] } {
  const g = grid(p, L), k = scaleOf(p, L, W, H), mid = put(g.subs[0], p.w / 2, p.h / 2);
  // Take the copy nearest the middle of the sheet.
  let near: [number, number] = [0, 0], d = Infinity; for (let m = -3; m <= 3; m++) for (let n = -3; n <= 3; n++) { const x = m * g.lat[0] + n * g.lat[2], y = m * g.lat[1] + n * g.lat[3], e = Math.hypot(mid[0] + x, mid[1] + y); if (e < d) { d = e; near = [x, y]; } }
  const to: M = mul([k, 0, 0, k, W / 2 + k * near[0], H / 2 + k * near[1]], g.subs[0]), corners = ([[0, 0], [p.w, 0], [p.w, p.h], [0, p.h]] as const).map(([x, y]) => put(to, x, y));
  // One block, upright, with whatever leans into it from its neighbors. Each cell holds how much of it an ink covers.
  const N = 36, S = 8, back = inv(g.subs[0]), local = { subs: g.subs.map((m) => mul(back, m)), lat: [back[0] * g.lat[0] + back[2] * g.lat[1], back[1] * g.lat[0] + back[3] * g.lat[1], back[0] * g.lat[2] + back[2] * g.lat[3], back[1] * g.lat[2] + back[3] * g.lat[3]] as typeof g.lat };
  const cover = masks(p, copies(p, local, { x: 0, y: 0, w: p.w, h: p.h }).map((m) => mul([(N * S) / p.w, 0, 0, (N * S) / p.h, 0, 0], m)), N * S, N * S).map(({ x }) => { const d = x.getImageData(0, 0, N * S, N * S).data, o = new Float32Array(N * N); for (let i = 3, q = 0; i < d.length; i += 4, q++) o[((q / (N * S) / S) | 0) * N + (((q % (N * S)) / S) | 0)] += d[i] / 255 / S / S; return o; });
  const spots: Spot[] = [], used: [number, number][] = [];
  for (let hi = 1; hi < cover.length; hi++) {
    let best = 0.02, s: { i: number; j: number; lo: number } | undefined;
    for (let lo = 0; lo < hi; lo++) for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) { let a = 0, b = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = (j + v) * N + i + u; a += cover[lo][q]; b += cover[hi][q]; } const far = Math.min(1, ...used.map(([x, y]) => Math.hypot(x - i, y - j) / 9)), c = ((a * b) / 81) * far; if (c > best) { best = c; s = { i, j, lo }; } }
    if (!s) continue; used.push([s.i, s.j]); const [x, y] = put(to, ((s.i + 0.5) / N) * p.w, ((s.j + 0.5) / N) * p.h); spots.push({ x, y, low: s.lo + 1, high: hi + 1 });
  }
  return { corners, spots };
}
