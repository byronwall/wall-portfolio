import type { Plate } from "./plate.ts";
import { grid, type Grid, type Look } from "./press.ts";

// A pattern is one block and two steps, a and b. Rows can slide along any step of the pattern. After one whole step each block lies where its neighbor lay, so the slide is a loop with no ends.
type V = [number, number]; export type Pull = Look["pull"];
const cross = (p: V, q: V) => p[0] * q[1] - p[1] * q[0], gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
/** `along` is the step the rows slide on, and `next` goes from one row to the next. `row` is the row in your hand. */
export type Slide = { axis: "x" | "y"; along: V; next: V; row: number };
/** Takes hold of the row (or column) at a place on the sheet, given in blocks' units from the middle. */
export function take(p: Plate, L: Look, axis: "x" | "y", at: V): Slide {
  const [ax, ay, bx, by] = grid(p, L).lat, i = axis === "x" ? 0 : 1; let along: V = i ? [bx, by] : [ax, ay], next: V = i ? [ax, ay] : [bx, by];
  if (L.lay !== "wheel") {
    // The straightest short step. After a half drop that is two blocks down, and not one block down and half across.
    let best = Infinity, M = 0, N = 0; for (let m = -4; m <= 4; m++) for (let n = -4; n <= 4; n++) { if (gcd(m, n) !== 1) continue; const v: V = [m * ax + n * bx, m * ay + n * by], len = Math.hypot(...v), c = len + 4 * Math.abs(v[1 - i]); if (v[i] > 0 && c < best - 1e-9) { best = c; along = v; M = m; N = n; } }
    let near = Infinity; for (let m = -4; m <= 4; m++) for (let n = -4; n <= 4; n++) { if (Math.abs(M * n - N * m) !== 1) continue; const v: V = [m * ax + n * bx, m * ay + n * by], c = Math.hypot(...v); if (v[1 - i] > 0 && c < near) { near = c; next = v; } }
  }
  return { axis, along, next, row: Math.floor(cross(along, at) / cross(along, next)) || 1 };
}
/** How far the rows slid, in whole steps, when your hand moved by `d`. The row in your hand stays under it. */
export const slid = (s: Slide, d: number) => d / (s.row * s.along[s.axis === "x" ? 0 : 1]);
/** The pull after a slide. A slide of 1 is the same pattern as a slide of 0. */
export function pulled(p: Plate, L: Look, s: Slide, t: number): Pull {
  const q = t - Math.round(t), n: V = [s.next[0] + q * s.along[0], s.next[1] + q * s.along[1]], [a, b] = s.axis === "x" ? [s.along, n] : [n, s.along], [ax, ay, bx, by] = grid(p, { ...L, pull: [1, 0, 0, 1] }).lat, A: V = [ax, ay], B: V = [bx, by], D = cross(A, B);
  const o = [cross(a, B) / D, cross(A, a) / D, cross(b, B) / D, cross(A, b) / D].map((v) => (Math.abs(v - Math.round(v)) < 1e-6 ? Math.round(v) : v)) as Pull;
  return o.every(Number.isInteger) && (L.lay !== "wheel" || (o[0] === 1 && !o[1])) ? [1, 0, 0, 1] : o;
}
/** The nearest place to rest: where the rows line up, or lie a quarter or a half out of step, or where you began. */
export function rest(s: Slide, t: number) { const v = s.along, on = (s.next[0] * v[0] + s.next[1] * v[1]) / (v[0] ** 2 + v[1] ** 2), a = Math.round((t + on) * 4) / 4 - on, b = Math.round(t), to = Math.abs(a - t) < Math.abs(b - t) ? a : b; return Math.abs(to - t) < 0.035 ? to : t; }
export const same = (a: Grid["lat"], b: Grid["lat"]) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
