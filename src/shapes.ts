// Every shape is an SVG path string, so one drawing works for the press and for the SVG export.

/** One cut of the block. `i` is the ink; 0 is bare paper. `w` makes it a line. `over` prints on top of other inks instead of cutting them away. Marks with one `g` were put down together, `part` is their name, and `s` says which copy around the block a mark is in. */
export type Mark = { i: number; d: string; w?: number; over?: boolean; m?: M; g?: number; part?: string; s?: M };
export type M = [number, number, number, number, number, number];

const n = (v: number) => +v.toFixed(2);
export const mul = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
/** Moves marks: turned by degrees, scaled, and mirrored left to right when sx is negative. */
export function put(ms: Mark[], x: number, y: number, deg = 0, sx = 1, sy = Math.abs(sx)): Mark[] {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), t: M = [c * sx, s * sx, -s * sy, c * sy, x, y];
  return ms.map((k) => ({ ...k, m: k.m ? mul(t, k.m) : t }));
}
/** The same marks around a center. */
export const spin = (ms: Mark[], x: number, y: number, count: number, from = 0): Mark[] => Array.from({ length: count }, (_, k) => put(ms, x, y, from + (360 * k) / count)).flat();

export const fill = (i: number, ...d: string[]): Mark => ({ i, d: d.join("") });
export const line = (i: number, w: number, ...d: string[]): Mark => ({ i, w, d: d.join("") });
export const over = (...ms: Mark[]): Mark[] => ms.map((k) => ({ ...k, over: true }));

export const rect = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
export const path = (...p: number[]) => { let d = ""; for (let i = 0; i < p.length; i += 2) d += `${i ? "L" : "M"}${n(p[i])} ${n(p[i + 1])}`; return d; };
export const poly = (...p: number[]) => `${path(...p)}z`;
export function ell(x: number, y: number, rx: number, ry = rx, deg = 0) {
  const a = (deg * Math.PI) / 180, dx = rx * Math.cos(a), dy = rx * Math.sin(a), arc = (s: number) => `A${n(rx)} ${n(ry)} ${n(deg)} 1 1 ${n(x + s * dx)} ${n(y + s * dy)}`;
  return `M${n(x - dx)} ${n(y - dy)}${arc(1)}${arc(-1)}z`;
}
type At = (k: number) => [number, number];
const seg = (i: number, at: At) => { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), t = 1 / 6; return `C${n(b[0] + (c[0] - a[0]) * t)} ${n(b[1] + (c[1] - a[1]) * t)} ${n(c[0] - (d[0] - b[0]) * t)} ${n(c[1] - (d[1] - b[1]) * t)} ${n(c[0])} ${n(c[1])}`; };
/** A closed soft shape through the points. */
export function blob(...p: number[]) { const N = p.length / 2, at: At = (k) => { const i = ((k % N) + N) % N; return [p[2 * i], p[2 * i + 1]]; }; let d = `M${n(p[0])} ${n(p[1])}`; for (let i = 0; i < N; i++) d += seg(i, at); return `${d}z`; }
/** An open soft line through the points. */
export function curve(...p: number[]) { const N = p.length / 2, at: At = (k) => { const i = Math.max(0, Math.min(N - 1, k)); return [p[2 * i], p[2 * i + 1]]; }; let d = `M${n(p[0])} ${n(p[1])}`; for (let i = 0; i < N - 1; i++) d += seg(i, at); return d; }
/** A stroke of a loaded brush: a soft line whose width follows `ws` from end to end. */
export function brush(p: number[], ...ws: number[]) {
  const N = p.length / 2, at: At = (k) => { const i = Math.max(0, Math.min(N - 1, k)); return [p[2 * i], p[2 * i + 1]]; }, S = 8, L: number[][] = [];
  for (let i = 0; i < N - 1; i++) for (let s = 0; s < S + (i === N - 2 ? 1 : 0); s++) { const t = s / S, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); L.push([f(0), f(1)]); }
  const l: number[] = [], r: number[][] = [];
  L.forEach((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], g = Math.hypot(dx, dy) || 1, t = (i / (L.length - 1)) * (ws.length - 1), k = Math.min(ws.length - 2, t | 0), u = t - k, w = (ws[k] + (ws[k + 1] - ws[k]) * (u * u * (3 - 2 * u))) / 2; l.push(q[0] - (dy / g) * w, q[1] + (dx / g) * w); r.unshift([q[0] + (dy / g) * w, q[1] - (dx / g) * w]); });
  return poly(...l, ...r.flat());
}
/** A petal that points up from r0 to r1. `at` says how far out it is widest. */
export function petal(r0: number, r1: number, w: number, at = 0.55) { const h = r1 - r0, y = -r0 - h * at; return `M0 ${n(-r0)}C${n(w * 0.55)} ${n(-r0 - h * at * 0.35)} ${n(w * 0.62)} ${n(y - h * 0.2)} 0 ${n(-r1)}C${n(-w * 0.62)} ${n(y - h * 0.2)} ${n(-w * 0.55)} ${n(-r0 - h * at * 0.35)} 0 ${n(-r0)}z`; }
/** A closed shape from a radius that changes with the angle, 0-1 around. */
export function round(x: number, y: number, r: (t: number) => number, steps = 72) { const p: number[] = []; for (let k = 0; k < steps; k++) { const a = (k / steps) * 2 * Math.PI, q = r(k / steps); p.push(x + q * Math.sin(a), y - q * Math.cos(a)); } return poly(...p); }
/** Parallel lines inside a box, kept where `keep` says so. */
export function hatch(x: number, y: number, w: number, h: number, gap: number, deg: number, keep: (x: number, y: number) => boolean = () => true) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), R = Math.hypot(w, h) / 2, cx = x + w / 2, cy = y + h / 2, st = 2; let d = "";
  for (let v = -R; v <= R; v += gap) { let on = false, lx = 0, ly = 0; for (let u = -R; u <= R; u += st) { const X = cx + u * c - v * s, Y = cy + u * s + v * c, k = X >= x && X <= x + w && Y >= y && Y <= y + h && keep(X, Y); if (k && !on) d += `M${n(X)} ${n(Y)}`; else if (!k && on) d += `L${n(lx)} ${n(ly)}`; on = k; lx = X; ly = Y; } if (on) d += `L${n(lx)} ${n(ly)}`; }
  return d || "M0 0";
}
/** Whether a place is inside a polygon. */
export const inside = (...p: number[]) => (x: number, y: number) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
export function dice(seed: number) { let s = seed * 7919 + 13; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Places spread over a tile with room between them, also across its edges. */
export function scatter(w: number, h: number, room: number, seed: number, max = 400) { const d = dice(seed), o: [number, number][] = []; for (let k = 0; k < 9000 && o.length < max; k++) { const x = d() * w, y = d() * h; if (o.every(([a, b]) => { const p = Math.abs(a - x), q = Math.abs(b - y); return Math.hypot(Math.min(p, w - p), Math.min(q, h - q)) > room; })) o.push([x, y]); } return o; }
