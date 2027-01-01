// Draw lines, get crystals. Outlines of many grown crystals are kept in a library. A drawing is compared with each outline,
// then the best ones are changed a little and grown again.
// Frame of a drawing: the center is 0, 0, the tip of a full crystal is 1, and the arms lie at 0, 60, 120 ... degrees.
import { pack, unpack } from "./crystals";
import raw from "./library.json";
import { fold, type Bed, type Seedling } from "./sim";
import { shape, type Stroke } from "./sketch";
import { N, snap, weather, type Sky } from "./weather";

export type { Stroke } from "./sketch";
export type Match = { sky: Sky; score: number };
/** Ice or not at each node of the twelfth, 80 nodes from the center to the tip. */
export type Ice = Uint8Array;

// The nodes have the layout of the sites in the sim: i along an arm, 0 <= 2j <= i, and the edges are mirrors.
const G = 80, ROW = Array.from({ length: G + 2 }, (_, i) => { let s = 0; for (let k = 0; k < i; k++) s += (k >> 1) + 1; return s; });
export const NODES = ROW[G + 1];
const id = (i: number, j: number) => { if (j < 0) { i -= j; j = -j; } if (2 * j > i) j = i - j; return i < 0 || i > G ? -1 : ROW[i] + j; };
/** The node at a point of the plane, in nodes from the center, or -1 outside. */
export const node = (X: number, Y: number) => { const [u, v] = fold(X, Y), i = Math.min(Math.round(u), G); return u > G + 1.2 ? -1 : ROW[i] + Math.min(Math.round(v), i >> 1); };
const NEAR = new Int16Array(NODES * 6), SHARE = new Float32Array(NODES); // neighbours, and how much of a node lies in the twelfth
for (let i = 0; i <= G; i++) for (let j = 0; 2 * j <= i; j++) { const k = ROW[i] + j; [[1, 0], [1, 1], [0, 1], [-1, 0], [-1, -1], [0, -1]].forEach(([a, b], q) => { NEAR[k * 6 + q] = id(i + a, j + b); }); SHARE[k] = (j ? 1 : .5) * (2 * j === i ? .5 : 1); }
/** Steps from each node to the nearest marked one, up to `most`. */
const steps = (on: ArrayLike<number>, most: number) => {
  const d = new Uint8Array(NODES).fill(most); let edge: number[] = [];
  for (let k = 0; k < NODES; k++) if (on[k]) { d[k] = 0; edge.push(k); }
  for (let s = 1; s < most && edge.length; s++) { const next: number[] = []; for (const k of edge) for (let q = 0; q < 6; q++) { const n = NEAR[k * 6 + q]; if (n >= 0 && d[n] > s) { d[n] = s; next.push(n); } } edge = next; }
  return d;
};
/** How much two outlines share, 0 to 1. */
export const overlap = (a: Ice, b: Ice) => { let lo = 0, hi = 0; for (let k = 0; k < NODES; k++) { const w = SHARE[k]; if (a[k] & b[k]) lo += w; if (a[k] | b[k]) hi += w; } return lo / hi; };

/** The outline of a crystal, from its picture `a`, `W` sites wide. */
export const outline = (a: Float32Array, W: number, tip: number): Ice => {
  const m = new Uint8Array(NODES), s = tip / G;
  for (let i = 0; i <= G; i++) for (let j = 0; 2 * j <= i; j++) {
    let n = 0, all = 0; const u = i * s, v = j * s;
    for (let x = Math.ceil(u - s / 2); x <= u + s / 2; x++) for (let y = Math.ceil(v - s / 2); y <= v + s / 2; y++) { let p = x, q = y; if (q < 0) { p -= q; q = -q; } if (2 * q > p) q = p - q; if (p < 0 || p > tip || q < 0) continue; all++; if (a[(q * W + p) * 4 + 3] > 0) n++; }
    m[ROW[i] + j] = n * 2 >= all ? 1 : 0;
  }
  return m;
};
/** The outline of a finished crystal in a bed. */
export const trace = (gl: WebGL2RenderingContext, bed: Bed, s: Seedling) => {
  const a = new Float32Array(bed.W * bed.H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, s.leaf.f); gl.readPixels(0, 0, bed.W, bed.H, gl.RGBA, gl.FLOAT, a); return outline(a, bed.W, s.radius);
};
/** One line of the library: the packed sky, then the outline. */
export const press = (k: Sky, m: Ice) => { let t = ""; for (let i = 0; i < NODES; i += 8) { let b = 0; for (let q = 0; q < 8; q++) b |= (m[i + q] ?? 0) << q; t += String.fromCharCode(b); } return pack(k) + btoa(t); };
export type Grown = { key: string; sky: Sky; ice: Ice; dist: Uint8Array };
const grown = (sky: Sky, ice: Ice): Grown => ({ key: pack(sky), sky, ice, dist: steps(ice, 4) });
export const open = (t: string) => { const b = atob(t.slice(48)); return grown(unpack(t.slice(0, 48))!, Uint8Array.from({ length: NODES }, (_, i) => b.charCodeAt(i >> 3) >> (i & 7) & 1)); };
let books: Grown[];
/** Unpacks the library at the first call. A search adds what it grows. */
export const library = () => books ??= (raw as string[]).map(open);
const known = (k: Sky) => { const t = pack(k); return library().find((g) => g.key === t); };

// ---- the drawing ----
type Mark = { at: Int16Array; left: Int16Array; right: Int16Array; end: Int16Array; n: number; weight: number };
export type Drawing = { marks: Mark[]; rest: Int16Array; heft: Float32Array; full: number; roots: number[]; scale: number; ice: Ice; dist: Uint8Array; heavy: number; plate: number };
const SIDE = [3, 4, 5, 6, 7], NONE = -1, OPEN = -2, S60 = Math.PI / 3, FIT = [1, .75, .35, .1, 0];
const walk = (s: Stroke) => { const out: Stroke = [s[0]]; for (let i = 1; i < s.length; i++) { const [x, y] = s[i - 1], [u, v] = s[i], n = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) * G)); for (let k = 1; k <= n; k++) out.push([x + (u - x) * k / n, y + (v - y) * k / n]); } return out; };
const turned = (s: Stroke, a: number, x = 0, y = 0): Stroke => s.map(([p, q]) => [x + (p - x) * Math.cos(a) - (q - y) * Math.sin(a), y + (p - x) * Math.sin(a) + (q - y) * Math.cos(a)]);
/** Ice grows along six directions only. A line that is nearly one of them becomes it, so that a loose hand still finds its crystal. */
const straighten = (s: Stroke): { s: Stroke; arm: boolean; root?: number } => {
  const off = ([x, y]: [number, number]) => { const a = Math.atan2(y, x); return Math.hypot(x, y) * Math.abs(Math.sin(a - Math.round(a / S60) * S60)); };
  if (s.every((p) => off(p) < .06)) return { s: s.map(([x, y]) => [Math.hypot(x, y), 0]), arm: true };
  const [a, b] = [s[0], s.at(-1)!], [r, e] = off(a) <= off(b) ? [a, b] : [b, a], long = Math.hypot(e[0] - r[0], e[1] - r[1]), way = Math.atan2(e[1] - r[1], e[0] - r[0]);
  if (off(r) > .08 || long < .04 || s.some(([x, y]) => Math.abs((x - r[0]) * Math.sin(way) - (y - r[1]) * Math.cos(way)) > long * .14)) return { s, arm: false };
  const near = Math.round(way / S60) * S60, arm = Math.round(Math.atan2(r[1], r[0]) / S60) * S60, lean = Math.abs(Math.atan2(Math.sin(near - arm), Math.cos(near - arm)));
  if (Math.abs(way - near) > .42 || Math.abs(lean - S60) > .1) return { s, arm: false };
  const R = Math.hypot(...r); return { s: turned(s, near - way, ...r).map(([x, y]) => [x + R * Math.cos(arm) - r[0], y + R * Math.sin(arm) - r[1]]), arm: false, root: R };
};
/** Where the drawing asks for ice and for gaps. The farthest line reaches the tip, but short marks with no arm stay where they are. */
export const drawing = (strokes: Stroke[]): Drawing => {
  const all = strokes.filter((s) => s.length > 1).map((s) => straighten(walk(s))); const far = Math.max(1e-3, ...all.flatMap((q) => q.s.map(([x, y]) => fold(x, y)[0]))), scale = far >= .6 || all.some((q) => q.arm) ? 1 / far : 1;
  const on = new Uint8Array(NODES), lines = all.map((q) => walk(q.s.map(([x, y]) => [x * scale, y * scale]))); for (const l of lines) for (const [x, y] of l) { const k = node(x * G, y * G); if (k >= 0) on[k] = 1; }
  const away = steps(on, 8), gap = (x: number, y: number) => { const k = node(x * G, y * G); return k < 0 ? OPEN : away[k] < 2 ? NONE : k; };
  const marks = lines.map((l, m): Mark => {
    const seen = new Set<number>(), at: number[] = [], left: number[] = [], right: number[] = [], end: number[] = [];
    l.forEach(([x, y], i) => {
      const k = node(x * G, y * G); if (k < 0 || seen.has(k) || Math.hypot(x, y) < .05) return; seen.add(k); at.push(k);
      const [a, b] = [l[Math.max(0, i - 2)], l[Math.min(l.length - 1, i + 2)]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d / G, ny = (b[0] - a[0]) / d / G;
      for (const w of SIDE) { left.push(gap(x + nx * w, y + ny * w)); right.push(gap(x - nx * w, y - ny * w)); }
    });
    if (!all[m].arm && l.length > 4) for (const [p, q] of [[l[0], l[4]], [l.at(-1)!, l.at(-5)!]]) for (const w of [1, 1.5]) end.push(gap(p[0] + (p[0] - q[0]) * w, p[1] + (p[1] - q[1]) * w)); // a line stops where it stops
    return { at: Int16Array.from(at), left: Int16Array.from(left), right: Int16Array.from(right), end: Int16Array.from(end.filter((k) => k !== NONE)), n: at.length, weight: Math.sqrt(at.length) };
  }).filter((m) => m.n);
  // Lines that close a shape make its inside free. The rest of the sky stays empty, the more so the further it is from an arm.
  const out = new Uint8Array(NODES), edge: number[] = []; for (let k = ROW[G]; k < NODES; k++) if (away[k] > 2) { out[k] = 1; edge.push(k); }
  for (let k = edge.pop(); k !== undefined; k = edge.pop()) for (let q = 0; q < 6; q++) { const n = NEAR[k * 6 + q]; if (n >= 0 && !out[n] && away[n] > 2) { out[n] = 1; edge.push(n); } }
  const rest: number[] = [], heft: number[] = []; for (let i = 12; i <= G; i++) for (let j = 0; 2 * j <= i; j++) { const k = ROW[i] + j; if (out[k] && away[k] > 4) { rest.push(k); heft.push(SHARE[k] * Math.min(1, j / 16)); } }
  const s = shape(strokes, 204, scale), ice = outline(s.a, 204, 200); let heavy = 0; for (let k = 0; k < NODES; k++) if (ice[k]) heavy += SHARE[k];
  return { ice, dist: steps(ice, 4), heavy, plate: s.share, marks, rest: Int16Array.from(rest), heft: Float32Array.from(heft), full: heft.reduce((a, v) => a + v, 0), roots: all.flatMap((q) => q.root ? [q.root * scale] : []), scale };
};
/** How much of one line has ice, and how well it stands out. */
export const reads = (m: Mark, g: { ice: Ice; dist: Uint8Array }) => {
  const Q = SIDE.length; let hit = 0, l = 0, ln = 0, r = 0, rn = 0;
  for (let i = 0; i < m.n; i++) {
    const f = FIT[g.dist[m.at[i]]]; hit += f; if (!f) continue;
    for (let q = i * Q; q < i * Q + Q; q++) { const a = m.left[q], b = m.right[q]; if (a !== NONE) { ln += f; if (a === OPEN || !g.ice[a]) l += f; } if (b !== NONE) { rn += f; if (b === OPEN || !g.ice[b]) r += f; } }
  }
  // Clear on both sides is a line. Clear on one side and full on the other is an edge, which reads as a line too.
  const L = ln ? l / ln : rn ? r / rn : 1, R = rn ? r / rn : L; let clear = Math.max((L + R) / 2, Math.abs(L - R));
  if (m.end.length) { let e = 0; for (const k of m.end) e += k === OPEN || !g.ice[k] ? 1 : 0; clear = .8 * clear + .2 * e / m.end.length; }
  return { hit: hit / m.n, clear };
};
/** How well an outline fits a drawing, 0 to 1. */
export const fits = (d: Drawing, g: { ice: Ice; dist: Uint8Array }) => {
  let hit = 0, clear = 0, all = 0, worst = 1, more = 0;
  for (const m of d.marks) { const q = reads(m, g); hit += q.hit * m.weight; clear += q.clear * m.weight; all += m.weight; worst = Math.min(worst, q.hit); }
  if (!all) return 0; for (let i = 0; i < d.rest.length; i++) if (g.ice[d.rest[i]]) more += d.heft[i];
  const lines = (.7 * hit / all + .3 * worst) * (TUNE[0] + TUNE[1] * clear / all + TUNE[2] * (1 - more / (d.full || 1)));
  // The more of the drawing is plate, the more its whole shape counts, and the less its lines do.
  const w = Math.min(.9, .25 + 2 * d.plate); return (1 - w) * lines + w * alike(d, g);
};
/** How well two shapes cover each other, 0 to 1. An edge that is one node off still counts. */
const NEARLY = [1, .8, .3, 0, 0], alike = (d: Drawing, g: { ice: Ice; dist: Uint8Array }) => {
  let a = 0, b = 0, own = 0; for (let k = 0; k < NODES; k++) { if (d.ice[k]) a += SHARE[k] * NEARLY[g.dist[k]]; if (g.ice[k]) { own += SHARE[k]; b += SHARE[k] * NEARLY[d.dist[k]]; } }
  const p = a / (d.heavy || 1), q = b / (own || 1); return p + q ? 2 * p * q / (p + q) : 0;
};
/** What counts next to ice under the lines: a floor, lines that stand out, and an empty rest. */
const TUNE = [.3, .4, .3];

type Scored = Grown & { score: number };
/** The best `n`, where a crystal loses points when it looks like one that is already chosen. */
const apart = (all: Scored[], n: number) => {
  const pool = all.toSorted((a, b) => b.score - a.score).slice(0, 240), out: Scored[] = [], same = new Float32Array(pool.length);
  while (out.length < Math.min(n, pool.length)) {
    let k = -1, most = -Infinity; for (let i = 0; i < pool.length; i++) { const v = pool[i].score - .6 * Math.max(0, same[i] - .6) - (same[i] > .88 ? 1 : 0); if (same[i] < 2 && v > most) { most = v; k = i; } }
    const g = pool[k]; out.push(g); same[k] = 2; for (let i = 0; i < pool.length; i++) if (same[i] < 2) same[i] = Math.max(same[i], overlap(pool[i].ice, g.ice));
  }
  return out.sort((a, b) => b.score - a.score);
};
const give = (g: Scored): Match => ({ sky: g.sky, score: g.score });
const ranked = (d: Drawing) => library().map((g): Scored => ({ ...g, score: fits(d, g) }));
/** The best crystals of the library for a drawing. At once. */
export const closest = (strokes: Stroke[], n = 6) => apart(ranked(drawing(strokes)), n).map(give);
/** Other crystals that still fit the drawing but do not look like `sky`. At once. The outline of `sky` must be known: from the library or from a search. */
export const like = (sky: Sky, strokes: Stroke[], n = 6): Match[] => {
  const base = known(sky), d = drawing(strokes), all = ranked(d).filter((g) => g.key !== base?.key && (!base || overlap(base.ice, g.ice) < OTHER));
  return apart(all, n).map(give);
};
const OTHER = .8;

// ---- the search ----
const any = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** A small change to a sky. `roots` are the radii where the drawing has side branches: a short turn in the air there starts them. */
const change = (k: Sky, mate: Sky, roots: number[]): Sky => {
  const R = Math.random, branch = [...k.branch], web = [...k.web], what = R(), t = R() * (N - 1);
  if (what < .35) { const w = .7 + R() * 4, d = (R() - .5) * 1.1, c = R() < .15 ? web : branch; for (let i = 0; i < N; i++) c[i] += d * Math.exp(-(((i - t) / w) ** 2)); }
  else if (what < .6) { const i = Math.round(roots.length && R() < .7 ? any(roots) * (N - 1) + (R() - .5) * 4 : t), d = (R() < .5 ? -1 : 1) * (.25 + R() * .6), n = R() < .7 ? 1 : 2; for (let q = i; q < i + n; q++) if (q >= 0 && q < N) branch[q] += d; }
  else if (what < .75) { const i = Math.round(t); for (let q = i; q < N; q++) { branch[q] = mate.branch[q]; web[q] = mate.web[q]; } }
  else if (what < .88) { const d = (R() < .5 ? -1 : 1) * (1 + Math.floor(R() * 2)), from = Math.floor(R() * N * .7); for (let q = from; q < N; q++) { const o = Math.min(N - 1, Math.max(0, q + d)); branch[q] = k.branch[o]; web[q] = k.web[o]; } }
  else { const a = Math.floor(t), b = a + 2 + Math.floor(R() * 8), v = R(), w = R() < .15 ? .6 : 0; for (let q = a; q < Math.min(N, b); q++) { branch[q] = v; web[q] = w; } }
  const next = { branch: branch.map(snap), web: web.map(snap) }; return R() < .3 ? change(next, mate, roots) : next;
};
export type Hunt = { n?: number; plots?: number; size?: number; like?: Sky };
/** Changes the best crystals and grows them, again and again. Call `step` from each frame, read `best`, and call `stop` at the end. */
export class Search {
  best: Match[]; grown = 0;
  private gl; private bed; private n; private plots; private size; private d; private base; private pool: Scored[]; private top: Scored[]; private live = new Map<Seedling, Sky>(); private tried;
  /** `plots`: how many places of the bed it may use. `like`: find only crystals that do not look like this one. */
  constructor(gl: WebGL2RenderingContext, bed: Bed, strokes: Stroke[], { n = 6, plots = 48, size = 200, like }: Hunt = {}) {
    this.gl = gl; this.bed = bed; this.n = n; this.plots = plots; this.size = size; this.d = drawing(strokes); this.base = like && known(like);
    const all = ranked(this.d).filter((g) => this.other(g)); this.tried = new Set(library().map((g) => g.key));
    this.top = apart(all, n); this.pool = [...new Set([...this.top, ...all.sort((a, b) => b.score - a.score).slice(0, 24)])]; this.best = this.top.map(give);
  }
  private other(g: Grown) { return !this.base || overlap(this.base.ice, g.ice) < OTHER; }
  private child() { for (let i = 0; ; i++) { const k = change((Math.random() < .6 ? any(this.top) : any(this.pool)).sky, any(this.pool).sky, this.d.roots), t = pack(k); if (i > 20 || !this.tried.has(t)) { this.tried.add(t); return k; } } }
  /** Works for about `ms`. Returns true when `best` is new. */
  step(ms: number) {
    const t0 = performance.now(), left = () => ms - (performance.now() - t0); let better = false;
    if (!this.d.marks.length || !this.pool.length) return false;
    while (this.live.size < this.plots && this.bed.room && left() > 0) { const k = this.child(); this.live.set(this.bed.plant(weather(k, this.size))!, k); }
    this.bed.grow(true);
    for (const [s, k] of this.live) {
      if (!s.done) continue; const g = grown(k, trace(this.gl, this.bed, s)); this.bed.free(s); this.live.delete(s); this.grown++;
      if (!library().some((o) => o.key === g.key)) library().push(g);
      if (this.other(g)) { const q = { ...g, score: fits(this.d, g) }; if (q.score > this.pool.at(-1)!.score || q.score > this.top.at(-1)!.score) { this.pool.push(q); better = true; } }
      if (left() < 0) break;
    }
    if (!better) return false;
    const was = this.top; this.top = apart(this.pool, this.n); this.pool = [...new Set([...this.top, ...this.pool.sort((a, b) => b.score - a.score).slice(0, 24)])].sort((a, b) => b.score - a.score);
    this.best = this.top.map(give); return this.top.some((g, i) => g !== was[i]);
  }
  /** Gives every place in the bed back. */
  stop() { for (const s of this.live.keys()) this.bed.free(s); this.live.clear(); }
}
