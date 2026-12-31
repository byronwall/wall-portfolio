import { airOf, type Lab } from "./lab";
import type { Air } from "./sim";
// A crystal's weather is two curves over its radius: how much it branches, and how much thin ice webs the gaps.
export const N = 24;
/** `lab` holds the settings of scientist mode. Then the two curves are only the nearest match. */
export type Sky = { branch: number[]; web: number[]; lab?: Lab };

const KNOTS: [number, number, number, number][] = [ // branch, vapor, how hard a flat edge is to join, melting
  [0, .7, 1.9, .1], [.25, .55, 1.5, .1], [.5, .5, 1.38, .085], [.75, .5, 1.3, .07], [1, .6, 1.3, .05]];
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Weather is kept in 36 steps, so that a link holds exactly what was grown. */
export const snap = (v: number) => Math.round(clamp(v) * 35) / 35;
export const at = (c: number[], t: number) => { const u = clamp(t) * (N - 1), i = Math.min(N - 2, Math.floor(u)); return c[i] + (c[i + 1] - c[i]) * (u - i); };

export const air = (branch: number, web: number): Air => {
  const j = KNOTS.findIndex((k) => branch <= k[0]), b = KNOTS[Math.max(1, j < 0 ? KNOTS.length - 1 : j)], a = KNOTS[KNOTS.indexOf(b) - 1], f = clamp((branch - a[0]) / (b[0] - a[0]));
  const mix = (i: 1 | 2 | 3) => a[i] + (b[i] - a[i]) * f;
  return { rho: mix(1), beta: mix(2), mu: mix(3), alpha: .08, theta: web * .1, kappa: .003, gamma: 5e-5 };
};
export const weather = (s: Sky, size: number) => (r: number) => s.lab ? airOf(s.lab, r / size) : air(at(s.branch, r / size), at(s.web, r / size));

/** Curves from a few turning points: [when, branch, web]. */
export const sky = (...p: [number, number, number][]): Sky => {
  const pick = (k: 1 | 2) => Array.from({ length: N }, (_, i) => { const t = i / (N - 1), j = Math.max(1, p.findIndex((q) => q[0] >= t)), a = p[j - 1], b = p[p.findIndex((q) => q[0] >= t) < 0 ? p.length - 1 : j] ?? a; if (b === a || t >= p.at(-1)![0]) return p.at(-1)![k]; const f = clamp((t - a[0]) / (b[0] - a[0])); return a[k] + (b[k] - a[k]) * f; });
  return { branch: pick(1).map(snap), web: pick(2).map(snap) };
};
