// Lab only: grows skies for the library, and tests the search.
import * as crystals from "./crystals";
import * as match from "./match";
import { Bed, fold, type Seedling } from "./sim";
import { sky, weather, type Sky } from "./weather";
const gl = document.createElement("canvas").getContext("webgl2")!; let bed: Bed;
/** Grows skies, with every plot in use, and gives `each` the outline and the raw picture. */
const grow = (skies: Sky[], each: (i: number, s: Seedling) => void, most = 90000) => {
  bed ??= new Bed(gl, 200); let next = 0; const live = new Map<Seedling, { i: number; t: number }>();
  while (next < skies.length || live.size) {
    while (next < skies.length && bed.room) { const i = next++; live.set(bed.plant(weather(skies[i], 200))!, { i, t: 0 }); }
    bed.grow(true);
    for (const [s, q] of live) if (s.done) { each(q.i, s); bed.free(s); live.delete(s); } else if ((q.t += 60) > most) { bed.free(s); live.delete(s); }
  }
};
/** Lines for the library, in the order of `skies`. "" is a crystal that would not grow. */
const lines = (skies: Sky[]) => { const out: string[] = Array(skies.length).fill(""); grow(skies, (i, s) => { out[i] = match.press(skies[i], match.trace(gl, bed, s)); }); return out; };
const raw = (s: Seedling) => { const a = new Float32Array(bed.W * bed.H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, s.leaf.f); gl.readPixels(0, 0, bed.W, bed.H, gl.RGBA, gl.FLOAT, a); return a; };
type P = [number, number, number];
const { CRYSTALS, chance, pack } = crystals, clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Random numbers that are the same each time. */
const dice = (a: number) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Air that holds, then turns: [until, branch, web]. */
const parts = (...h: P[]) => { const p: P[] = []; let from = 0; for (const [until, b, w] of h) { p.push([from, b, w], [Math.max(from, until - .045), b, w]); from = until; } return sky(...p); };
/** Steady air with one to four short turns. Each turn starts a pair of side branches. */
const pulses = (r: () => number) => {
  const base = .4 + r() * .6, h: P[] = []; if (r() < .35) h.push([.1 + r() * .4, r() * .4, 0]); if (r() < .3) h.push([Math.max(h[0]?.[0] ?? 0, .5) + r() * .4, base, 0], [1, r() * .5, 0]); else h.push([1, base, 0]);
  const k = parts(...h), sign = r() < .5 ? -1 : 1; for (let n = 1 + Math.floor(r() * 4); n--;) { const i = 2 + Math.floor(r() * 20), d = sign * (.25 + r() * .6), w = r() < .7 ? 1 : 2; for (let q = i; q < i + w; q++) k.branch[q] = Math.round(clamp(k.branch[q] + d) * 35) / 35; } return k;
};
/** Skies that cover the space: the tray, pure ices, two and three parts, pulses, and chance. */
const skies = (seed: number) => {
  const r = dice(seed), out = CRYSTALS.map((c) => c.sky), L = [0, .14, .3, .45, .6, .74, .87, 1];
  for (let i = 0; i <= 35; i++) out.push(parts([1, i / 35, 0])); for (let i = 0; i <= 12; i++) out.push(parts([1, i / 12, .6]));
  for (const a of L) for (const b of L) if (a !== b) for (const t of [.15, .3, .45, .6, .75, .88]) out.push(parts([t, a, 0], [1, b, 0]));
  for (const a of [.35, .6, .8, 1]) for (const b of [.05, .3, .55, .8, 1]) for (const t of [.2, .35, .5, .65, .8]) out.push(parts([t, a, .6], [1, b, 0]));
  const radical = (i: number, b: number) => { let f = 1, s = 0; while (i) { f /= b; s += f * (i % b); i = Math.floor(i / b); } return s; }; // even cover
  for (let i = 1; i <= 550; i++) { const [a, b, c, d, e] = [2, 3, 5, 7, 11].map((q) => radical(i, q)), t = .1 + Math.min(d, e) * .8; out.push(parts([t, a, 0], [Math.max(t + .06, .1 + Math.max(d, e) * .8), b, 0], [1, c, 0])); }
  for (let i = 0; i < 950; i++) out.push(pulses(r)); for (let i = 0; i < 550; i++) out.push(chance(r));
  return [...new Map(out.map((k) => [pack(k), k])).values()];
};
/** Keeps the tray, then always takes the crystal that is least like all the kept ones. */
const spread = (t: string[], n: number) => {
  const all = t.map(match.open), most = new Float32Array(all.length), kept: number[] = [], take = (i: number) => { kept.push(i); most[i] = 9; all.forEach((g, k) => { if (most[k] < 9) most[k] = Math.max(most[k], match.overlap(all[i].ice, g.ice)); }); };
  for (let i = 0; i < CRYSTALS.length; i++) take(i); let last = 0; while (kept.length < Math.min(n, t.length)) { let k = 0; for (let i = 1; i < most.length; i++) if (most[i] < most[k]) k = i; last = most[k]; take(k); }
  console.log(`the last one shares ${last.toFixed(2)} with its nearest`); return kept.map((i) => t[i]);
};
Object.assign(window, { skies, spread, pulses, dice });
Object.assign(window, { crystals, match, grow, lines, raw, sky, fold, gl, bedOf: () => bed ??= new Bed(gl, 200) });

// ---- tests ----
/** A drawing taken from a grown crystal: its arm, and its two to four longest side branches that stand clear. */
const skeleton = (m: match.Ice): match.Stroke[] | null => {
  const has = (i: number, j: number) => { const k = match.node(i - j / 2, j * Math.sqrt(3) / 2); return k >= 0 && m[k] > 0; };
  const long = Array.from({ length: 81 }, (_, x) => { let t = 0; while (t < x && has(x + t + 1, t + 1)) t++; return t; }), out: number[] = [];
  for (const x of long.map((_, x) => x).filter((x) => x > 8 && x < 76 && long[x] >= 8).sort((a, b) => long[b] - long[a])) if (out.length < 4 && out.every((o) => Math.abs(o - x) >= 7) && Math.min(long[x - 4] ?? 0, long[x + 4] ?? 0) < long[x] * .6) out.push(x);
  return out.length < 2 ? null : [[[0, 0], [1, 0]], ...out.map((x): match.Stroke => [[x / 80, 0], [(x + long[x] / 2) / 80, long[x] * Math.sqrt(3) / 2 / 80]])];
};
/** The same drawing by a loose hand: other arms, leaning and shifted lines, smaller. */
const loose = (s: match.Stroke[], r: () => number): match.Stroke[] => s.map((l, i) => {
  const [a, b] = l, way = Math.atan2(b[1] - a[1], b[0] - a[0]) + (r() - .5) * (i ? .4 : .06), n = Math.hypot(b[0] - a[0], b[1] - a[1]) * (i ? .88 + r() * .24 : 1), x0 = a[0] + (i ? (r() - .5) * .04 : 0), flip = r() < .5 ? -1 : 1, t = Math.floor(r() * 6) * Math.PI / 3;
  return Array.from({ length: 9 }, (_, k) => { const x = x0 + Math.cos(way) * n * k / 8 + (r() - .5) * .012, y = (a[1] + Math.sin(way) * n * k / 8 + (r() - .5) * .012) * flip; return [(x * Math.cos(t) - y * Math.sin(t)) * .8, (x * Math.sin(t) + y * Math.cos(t)) * .8]; });
});
const { drawing, fits, overlap, library, closest, open, Search } = match, frame = () => new Promise((f) => setTimeout(f));
const iceOf = (k: Sky) => library().find((g) => g.key === pack(k))!;
/** What a person sees: the part of the drawn lines, line by line, that has ice at most one node away for 80% of its length and stands out from what is beside it. */
const found = (strokes: match.Stroke[], g: match.Grown, clear = .6) => { const d = drawing(strokes); return d.marks.filter((m) => m.at.reduce((s, k) => s + (g.dist[k] < 2 ? 1 : 0), 0) >= m.n * .8 && match.reads(m, g).clear >= clear).length / d.marks.length; };
const heldOut = (n: number, seed: number) => {
  const r = dice(seed), known = new Set(library().map((g) => g.key)), out: { truth: match.Grown; clean: match.Stroke[]; rough: match.Stroke[] }[] = []; let asked = 0;
  while (out.length < n) { const skies = Array.from({ length: 48 }, (_, i) => i % 2 ? chance(r) : pulses(r)).filter((k) => !known.has(pack(k))); asked += skies.length; for (const t of lines(skies)) { if (!t || out.length === n) continue; const truth = open(t), clean = skeleton(truth.ice); if (clean) out.push({ truth, clean, rough: loose(clean, r) }); } }
  return { out, asked };
};
const look = (truth: match.Grown, strokes: match.Stroke[], best: match.Match[]) => { const g = best.map((b) => iceOf(b.sky)); return { score: best[0].score, over: Math.max(...g.map((q) => overlap(q.ice, truth.ice))), first: overlap(g[0].ice, truth.ice), lines: found(strokes, g[0]) }; };
let cases: ReturnType<typeof heldOut>["out"], books = 0;
const testLibrary = (n: number, seed: number) => {
  const h = heldOut(n, seed); cases = h.out; books = library().length;
  return { asked: h.asked, rows: cases.map(({ truth, clean, rough }) => { const near = library().map((g) => overlap(g.ice, truth.ice)).sort((a, b) => b - a), row = (s: match.Stroke[]) => { const d = drawing(s), own = fits(d, truth), t0 = performance.now(), best = closest(s, 6), ms = performance.now() - t0; return { own, ownLines: found(s, truth), rank: 1 + library().filter((g) => fits(d, g) > own).length, ms, ...look(truth, s, best) }; }; return { oracle: near[0], median: near[near.length >> 1], clean: row(clean), rough: row(rough) }; }) };
};
const testSearch = async (i: number, rough: boolean, at: number[]) => {
  library().length = books; // each case starts from the library alone
  const { truth, clean, rough: r } = cases[i], s = rough ? r : clean, q = new Search(gl, bed, s), out = [], took: number[] = []; let ms = 0;
  for (const end of at) { while (ms < end) { const t0 = performance.now(); q.step(8); const t = performance.now() - t0; took.push(t); ms += t; if (took.length % 8 === 0) await frame(); } out.push({ grown: q.grown, ...look(truth, s, q.best) }); }
  q.stop(); took.sort((a, b) => a - b); return { out, mid: took[took.length >> 1], p95: took[Math.floor(took.length * .95)], max: took.at(-1), free: bed.room };
};
const L = (a: number, x: number, n: number): match.Stroke => [[x, 0], [x + Math.cos(a) * n, Math.sin(a) * n]], arm: match.Stroke = [[0, 0], [1, 0]], U = Math.PI / 3;
const HAND: [string, match.Stroke[]][] = [
  ["plain arm", [arm]], ["one long branch at half way", [arm, L(U, .5, .42)]], ["three branches", [arm, L(U, .3, .2), L(U, .52, .28), L(U, .74, .18)]],
  ["hexagon outline", [Array.from({ length: 7 }, (_, i) => [Math.cos(i * U), Math.sin(i * U)])]],
  ["wide paddle outline", [[[.12, .03], [.55, .1], [.7, .24], [.87, .24], [1, 0], [.87, -.24], [.7, -.24], [.55, -.1], [.12, -.03]]]],
  ["short branches near the center", [arm, L(U, .14, .12), L(U, .24, .16)]],
];
const S = 190, tile = (x: CanvasRenderingContext2D, X: number, Y: number, g: match.Grown | null, strokes: match.Stroke[], text: string) => {
  const im = x.createImageData(S, S), Z = S / 2 / 1.1; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = match.node((i - S / 2) / Z * 80, (S / 2 - j) / Z * 80), v = g && k >= 0 && g.ice[k] ? 1 : 0; im.data.set([20 + v * 120, 26 + v * 140, 40 + v * 160, 255], (j * S + i) * 4); }
  x.putImageData(im, X, Y); x.strokeStyle = "#ff5a3c"; x.lineWidth = 2; for (const s of strokes) { x.beginPath(); s.forEach(([a, b], i) => x[i ? "lineTo" : "moveTo"](X + S / 2 + a * Z, Y + S / 2 - b * Z)); x.stroke(); }
  x.fillStyle = "#fff"; x.font = "11px sans-serif"; x.fillText(text, X + 5, Y + 13);
};
/** Rows of a drawing, its best six from the library, and its best six after `ms` of search. */
const sheet = async (rows: [string, match.Stroke[]][], ms: number) => {
  const c = document.createElement("canvas"); c.width = S * 13; c.height = S * rows.length; const x = c.getContext("2d")!; bed ??= new Bed(gl, 200); const says = [], alone = library().length;
  for (const [r, [name, s]] of rows.entries()) {
    library().length = alone; // each row starts from the library alone
    const put = (b: match.Match[], from: number) => b.forEach((q, i) => { const g = iceOf(q.sky); tile(x, S * (from + i), S * r, g, s, `${from > 1 ? "search" : "library"} ${q.score.toFixed(2)}, lines ${Math.round(found(s, g) * 100)}%`); });
    tile(x, 0, S * r, null, s, name); const a = closest(s, 6); put(a, 1); const q = new Search(gl, bed, s); for (let t = 0; t < ms;) { const t0 = performance.now(); q.step(50); t += performance.now() - t0; } q.stop(); put(q.best, 7); says.push([name, a[0].score, q.best[0].score, q.grown]);
  }
  return { url: c.toDataURL("image/png"), says };
};
Object.assign(window, { testLibrary, testSearch, sheet, HAND, skeleton, casesOf: () => cases, iceOf, found });
document.title = "ready";
