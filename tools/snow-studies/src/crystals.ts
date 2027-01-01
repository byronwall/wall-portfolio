import { graft, packLab, unpackLab, sayLab } from "./lab";
import { N, sky, clamp, snap, type Sky } from "./weather";
// The tray: name, light, turning points [when, branch, web].
export type Crystal = { name: string; light: string; sky: Sky };
type P = [number, number, number];
const c = (name: string, light: string, ...p: P[]): Crystal => ({ name, light, sky: sky(...p) });
/** Air that holds, then turns: [until, branch, web] in order. */
const s = (name: string, light: string, ...h: P[]) => { const p: P[] = []; let from = 0; for (const [until, b, w] of h) { p.push([from, b, w], [Math.max(from, until - .045), b, w]); from = until; } return c(name, light, ...p); };
const D = "Dusk", R = "Rose", A = "Paper", B = "Bentley";
export const CRYSTALS: Crystal[] = [
  s("Paddle star", B, [.38, .72, 0], [1, .02, 0]), s("Fern", D, [1, 1, 0]), s("Porthole", R, [.42, .75, .6], [1, .82, 0]), s("Signet", D, [.28, 0, 0], [.62, .76, 0], [1, .02, 0]),
  s("Broad star", A, [1, .45, 0]), s("Spider star", B, [.36, 1, .6], [1, .97, 0]), s("Lantern", R, [.3, .1, 0], [1, .74, 0]), s("Six oars", D, [.55, .7, 0], [1, .12, 0]),
  s("Quiet plate", A, [1, .24, 0]), s("Lace collar", D, [.5, .66, .6], [1, .1, 0]), s("Pine", B, [.2, .1, 0], [1, .95, 0]), s("Compass", R, [.18, .8, 0], [.4, .1, 0], [1, .88, 0]),
  s("Beads", D, [.2, .9, 0], [.36, .1, 0], [.56, .9, 0], [.74, .1, 0], [1, .9, 0]), s("Windmill", A, [.24, .0, 0], [1, .5, 0]), s("Harp", B, [1, .74, .6]), s("Petals", R, [.12, .8, 0], [1, .3, 0]),
  c("Slow thaw", D, [0, 1, 0], [1, 0, 0]), c("Rising damp", A, [0, 0, 0], [1, 1, 0]), s("Drum", B, [.5, .52, .6], [1, .76, 0]), s("Kite", R, [.6, .84, 0], [1, .3, 0]),
  s("Crown", D, [.3, .3, .6], [.7, .8, 0], [1, .2, 0]), s("Rosette", R, [.34, .5, .6], [1, .34, 0]), s("Thistle", B, [.44, .06, 0], [1, 1, 0]), s("Anchor", A, [.7, .75, 0], [1, .0, 0]),
  s("Netted fern", D, [.7, 1, .55], [1, 1, 0]), s("Star plate", B, [.5, 1, .8], [1, .45, 0]), s("Signal", A, [.22, .7, 0], [.44, 0, 0], [.68, .72, 0], [1, 0, 0]), s("Wheel", R, [.7, .72, .62], [1, .8, 0]),
  s("Frost flower", D, [.16, .0, 0], [.34, .9, 0], [1, .34, 0]), s("Antler", B, [.4, .46, 0], [1, .82, 0]), s("Button", A, [.6, .1, 0], [1, .7, 0]), s("Snow pea", R, [.3, .95, 0], [.5, .2, 0], [1, .74, 0]),
  c("Long fall", B, [0, .2, 0], [.3, .85, 0], [.6, .45, 0], [1, .95, 0]), s("Shutter", D, [.8, .6, .6], [1, .3, 0]), s("Tern", A, [.26, 1, 0], [1, .62, 0]), s("Mitten", R, [.48, .78, 0], [1, .38, 0]),
  s("Snare", D, [.3, 1, .7], [.6, .1, 0], [1, .9, 0]), s("Larch", A, [1, .86, 0]), s("Medal", B, [.5, .04, 0], [.74, .78, 0], [1, .06, 0]), s("Veil", R, [.26, .76, 0], [.6, .76, .6], [1, .85, 0]),
  s("Oak", D, [.3, .5, 0], [.55, .9, 0], [1, .46, 0]), s("Clock", B, [.62, .3, .62], [1, .78, 0]), s("Sprig", A, [.1, .3, 0], [1, .78, 0]), s("Moth", R, [.45, .62, 0], [.7, .62, .6], [1, .2, 0]),
  c("First snow", D, [0, .1, 0], [.5, .5, 0], [1, .8, 0]), s("Rib cage", B, [.24, .74, 0], [1, .74, .58]), s("Ice garden", R, [.2, .95, .6], [.42, .15, 0], [.7, .92, 0], [1, .15, 0]), s("Last flake", A, [.85, .92, 0], [1, .1, 0]),
];
export const chance = (r = Math.random): Sky => {
  const h: P[] = [], n = 2 + Math.floor(r() * 3), cuts = Array.from({ length: n - 1 }, () => .14 + r() * .7).sort((a, b) => a - b); let last = -1;
  for (const until of [...cuts, 1]) { let b = r(); while (Math.abs(b - last) < .25) b = r(); last = b; h.push([until, clamp(b * 1.1 - .05), r() < .28 && until < 1 ? .58 + r() * .12 : 0]); }
  return s("", D, ...h).sky;
};
/** The kinds of ice that a person can start at a ring: how much it branches, how much web, and how far each click may stray. */
export const AIRS = [
  { name: "Plate", b: .04, w: 0, stray: .3 }, { name: "Broad", b: .42, w: 0, stray: .3 }, { name: "Branches", b: .76, w: 0, stray: -.4 },
  { name: "Fern", b: .98, w: 0, stray: -.45 }, { name: "Web", b: .66, w: .6, stray: .2 },
] as const;
export type Ice = (typeof AIRS)[number];
/** Is it this ice from moment `k` on? */
export const already = (base: Sky, ice: Ice, k: number) => base.branch.slice(k + 2).reduce((s, v) => s + Math.abs(v - ice.b), 0) / (N - k - 2) < .13 && base.web.slice(k + 2).every((v) => Math.abs(v - ice.w) < .2);
/** The same past up to moment `k`, then this ice. Where it is this ice already, short turns in the air make another one. */
export const brush = (base: Sky, ice: Ice, k: number): Sky => {
  // Each turn is one moment long, so it leaves a mark and the ice keeps its name.
  const r = Math.random, left = N - k - 2, turns = new Map<number, number>(); if (already(base, ice, k)) for (let i = k + 2 + Math.floor(r() * Math.min(4, left)); i < N; i += 4 + Math.floor(r() * 4)) turns.set(i, ice.stray * (.5 + r() * .5));
  const next = { branch: base.branch.map((v, i) => i <= k ? v : snap(ice.b + (turns.get(i) ?? 0))), web: base.web.map((v, i) => i <= k ? v : snap(ice.w)) };
  return turns.size && pack(next) === pack({ branch: base.branch, web: base.web }) ? brush(base, ice, k) : graft(base, next); // a click always changes something
};
/** The kinds of ice in the order in which they grew, each with the moment when it started. One odd moment is not a part. */
export const parts = (k: Sky) => {
  const word = (b: number, w: number) => w > .45 ? "web" : b < .2 ? "plate" : b < .55 ? "broad arms" : b < .86 ? "branches" : "fern", out: { word: string; k: number }[] = []; let run = 0, was = "";
  k.branch.forEach((b, i) => { const x = word(b, k.web[i]); run = x === was ? run + 1 : 1; was = x; if (run === 2 && out.at(-1)?.word !== x) out.push({ word: x, k: i - 1 }); });
  return out;
};
/** What the weather makes, in words: "plate, then fern". */
/** What a crystal is, in a few words. Settings of the model have no names for shapes, so they are said as they are. */
export const says = (k: Sky) => { if (k.lab) return sayLab(k.lab); const t = parts(k).slice(0, 4).map((p) => p.word).join(", then ") || "mixed"; return t[0].toUpperCase() + t.slice(1); };
const DIG = "0123456789abcdefghijklmnopqrstuvwxyz";
export const pack = (k: Sky) => k.lab ? packLab(k.lab) : [...k.branch, ...k.web].map((v) => DIG[Math.round(v * 35)]).join("");
export const unpack = (t: string): Sky | null => { if (t.length !== 48) return unpackLab(t); if (!/^[0-9a-z]{48}$/.test(t)) return null; const v = [...t].map((x) => DIG.indexOf(x) / 35); return { branch: v.slice(0, 24), web: v.slice(24) }; };

/** Four endings from moment `k` on, as unlike each other as the ices are. */
export const endings = (base: Sky, k: number): Sky[] => {
  const r = Math.random, ices = [...AIRS].sort(() => r() - .5).slice(0, 4), left = N - 1 - k;
  return ices.map((a) => { const turn = k + Math.max(2, Math.round(left * (.35 + r() * .4))), b = AIRS[Math.floor(r() * AIRS.length)], one = clamp(a.b + (r() - .5) * .12), two = r() < .7 ? b : a, last = clamp(two.b + (r() - .5) * .12); return graft(base, { branch: base.branch.map((v, i) => i <= k ? v : snap(i < turn ? one : last)), web: base.web.map((v, i) => i <= k ? v : snap(i < turn ? a.w : two.w)) }); });
};

/** Four crystals like this one: the air takes one or two small turns that it did not take before. */
export const kin = (base: Sky): Sky[] => {
  const r = Math.random, out = new Map<string, Sky>(); for (let n = 0; out.size < 4 && n < 60; n++) {
    const b = [...base.branch], w = [...base.web]; for (let q = 0; q < 1 + (n & 1); q++) { const t = 3 + r() * 16, d = (r() < .5 ? -1 : 1) * (.3 + r() * .35), wide = .8 + r() * 2.4; for (let i = 1; i < N; i++) b[i] += d * Math.exp(-(((i - t) / wide) ** 2)); }
    const k = { branch: b.map(snap), web: w.map(snap) }; if (k.branch.reduce((s, v, i) => s + Math.abs(v - base.branch[i]), 0) > .7) { const g = graft(base, k); out.set(pack(g), g); }
  }
  return [...out.values()];
};
