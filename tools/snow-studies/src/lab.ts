import type { Air } from "./sim";
import { N, air, at, clamp, snap, type Sky } from "./weather";
// Scientist mode: a crystal can carry its own curves for the settings of the model, or for a cloud that stands for them. The artist's two curves are one path through the same settings.
export type Kind = "cloud" | "model";
/** Curves from the center to the tips, each from 0 to 1 over the range of its dial. A dial with one value holds for all of the fall. */
export type Lab = { kind: Kind; c: number[][] };
type Range = { from: number; to: number; top?: number; flat?: boolean };
export type Dial = Range & { name: string; what: string; less: string; more: string; say: (v: number) => string };
/** The settings that a person sees. `top` is the share of the range that a person can reach. Colder than −18.5 °C nothing more changes, but older links hold such clouds. */
export const DIALS: Dial[] = [
  { name: "Temperature", what: "How cold the cloud is", from: -10, to: -22, top: 8.5 / 12, less: "Warmer", more: "Colder", say: (v) => `−${(-v).toFixed(1)} °C` },
  { name: "Moisture", what: "How damp the cloud is", from: .4, to: 1.2, less: "Drier", more: "Damper", say: (v) => v.toFixed(2) },
  { name: "Gaps", what: "Ice in the gaps", from: 0, to: .1, less: "Less", more: "More", say: (v) => `${Math.round(v * 1000)}%` },
];
/** A link can also hold the numbers of the model: vapor, flat side, loss, gaps, and direct freezing. */
const RANGES: Record<Kind, Range[]> = { cloud: DIALS, model: [{ from: .45, to: .7 }, { from: 1.1, to: 1.9 }, { from: .02, to: .1 }, { from: 0, to: .1 }, { from: 0, to: .01, flat: true }] };
/** Settings that make shapes like the ones grown in laboratories at `C` degrees. The model itself has no thermometer. `damp` is 1 in a cloud with drops. */
export const cloud = (C: number, damp: number, gaps = 0): Air => { const near = Math.exp(-(((C + 14.3) / 1.9) ** 2)); return { rho: .46 + .14 * damp, beta: 1.62 - .34 * near, mu: .095 - .04 * near, alpha: .08, theta: gaps, kappa: .003, gamma: 5e-5 }; };

const FINE = 1295, fine = (v: number) => Math.round(clamp(v) * FINE) / FINE, val = (d: Range, v: number) => d.from + (d.to - d.from) * v, share = (d: Range, v: number) => clamp((v - d.from) / (d.to - d.from)), read = (c: number[], t: number) => c.length === 1 ? c[0] : at(c, t);
export const airOf = (l: Lab, t: number): Air => { const v = l.c.map((c, i) => val(RANGES[l.kind][i], read(c, t))); return l.kind === "cloud" ? cloud(v[0], v[1], v[2]) : { rho: v[0], beta: v[1], mu: v[2], theta: v[3], kappa: v[4], alpha: .08, gamma: 5e-5 }; };
const airAt = (s: Sky, t: number) => s.lab ? airOf(s.lab, t) : air(at(s.branch, t), at(s.web, t));
/** The settings of any crystal, as curves. In `cloud` this is the nearest one, because a cloud can make fewer shapes. */
export const labOf = (s: Sky, kind: Kind): Lab => s.lab?.kind === kind ? s.lab : curves(Array.from({ length: N }, (_, i) => airAt(s, i / (N - 1))), kind);
const curves = (all: Air[], kind: Kind): Lab => {
  const D = RANGES[kind];
  if (kind === "model") return { kind, c: [...(["rho", "beta", "mu", "theta"] as const).map((k, d) => all.map((a) => fine(share(D[d], a[k])))), [fine(share(D[4], all[0].kappa))]] };
  return { kind, c: [all.map((a) => fine(Math.min(D[0].top!, share(D[0], -14.3 - 1.9 * Math.sqrt(-Math.log(clamp((1.62 - a.beta) / .34, .0005, 1))))))), all.map((a) => fine(share(D[1], (a.rho - .46) / .14))), all.map((a) => fine(share(D[2], a.theta)))] };
};
/** The artist's curves that come nearest to these settings. The words and the pictures of the tool use them. */
export const skyOf = (l: Lab): Sky => {
  const lab = { kind: l.kind, c: l.c.map((c) => c.map(fine)) }, near = Array.from({ length: N }, (_, i) => { const a = airOf(lab, i / (N - 1)); let best = 0, d0 = 1e9; for (let b = 0; b <= 35; b++) { const q = air(b / 35, 0), d = ((q.rho - a.rho) / .2) ** 2 + ((q.beta - a.beta) / .6) ** 2 + ((q.mu - a.mu) / .05) ** 2; if (d < d0) { d0 = d; best = b / 35; } } return [best, snap(a.theta / .1)]; });
  return { branch: near.map((q) => q[0]), web: near.map((q) => q[1]), lab };
};
/** A crystal that grows in this air. `r` goes to 200. */
export const airSky = (way: (r: number) => Air) => skyOf(curves(Array.from({ length: N }, (_, i) => way(i / (N - 1) * 200)), "model"));
/** A crystal that falls through a cloud. */
export const cloudSky = (C: (t: number) => number, damp: number) => skyOf({ kind: "cloud", c: [Array.from({ length: N }, (_, i) => share(DIALS[0], C(i / (N - 1)))), Array(N).fill(share(DIALS[1], damp)), Array(N).fill(0)] });
/** `next` was made from the artist's curves of `base`. Where it did not change, the settings of `base` stay. */
export const graft = (base: Sky, next: Sky): Sky => {
  if (!base.lab) return next; const l = labOf(base, "model"), m = labOf({ branch: next.branch, web: next.web }, "model");
  return skyOf({ kind: "model", c: l.c.map((c, d) => c.length === 1 ? c : c.map((v, i) => next.branch[i] === base.branch[i] && next.web[i] === base.web[i] ? v : m.c[d][i])) });
};
/** The same crystal with one dial turned by `by` for all of the fall. */
export const turned = (s: Sky, kind: Kind, dial: number, by: number): Sky => { const l = labOf(s, kind); return skyOf({ kind, c: l.c.map((c, d) => d === dial ? c.map((v) => clamp(v + by, 0, Math.max(v, RANGES[kind][d].top ?? 1))) : c) }); };
/** The first moment where two crystals had other air, or -1. */
export const differs = (a: Sky, b: Sky) => {
  const p = a.lab, q = b.lab; if (p?.kind !== q?.kind) return 0; const A = p ? p.c : [a.branch, a.web], B = q ? q.c : [b.branch, b.web];
  for (let i = 0; i < N; i++) if (A.some((c, d) => c.length > 1 && c[i] !== B[d][i])) return i; else if (!i && A.some((c, d) => c.length === 1 && c[0] !== B[d][0])) return 0; return -1;
};
const HEAD = { cloud: "c", model: "m" }, two = (v: number) => Math.round(v * FINE).toString(36).padStart(2, "0"), COUNT = { cloud: 3 * N, model: 4 * N + 1 };
/** A cloud with no ice in its gaps is written as its first two curves, as all clouds were at first. */
export const packLab = (l: Lab) => HEAD[l.kind] + (l.kind === "cloud" && l.c[2].every((v) => !v) ? l.c.slice(0, 2) : l.c).flat().map(two).join("");
export const unpackLab = (t: string): Sky | null => {
  const kind = t[0] === "c" ? "cloud" : "model"; if (!/^[cm][0-9a-z]+$/.test(t) || t.length !== 1 + 2 * COUNT[kind] && (kind === "model" || t.length !== 1 + 4 * N)) return null;
  const v = (t.slice(1).match(/../g) ?? []).map((q) => parseInt(q, 36) / FINE); if (v.some((q) => q > 1)) return null; while (v.length < COUNT[kind]) v.push(0); return skyOf({ kind, c: RANGES[kind].map((d, i) => v.slice(i * N, d.flat ? i * N + 1 : (i + 1) * N)) });
};
/** A cloud is said as its temperature at the center and at the tips. */
export const sayLab = (l: Lab) => { if (l.kind === "model") return "Grown from its own settings"; const D = DIALS[0], t = (v: number) => `−${Math.round(-(D.from + (D.to - D.from) * v))} °C`, c = l.c[0], a = t(c[0]), b = t(c.at(-1)!); return a === b ? `Grown at ${a}` : `From ${a} at the center to ${b} at the tips`; };
