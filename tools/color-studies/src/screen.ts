import type { Model } from "./analyze.ts";
import { clamp, lerp, mixLab, toLab, toRgb, type RGB } from "./color.ts";
import type { Ctx } from "./paint.ts";
import { at, label } from "./study.ts";
import { rnd } from "./textures.ts";

/** What gets printed: how dark each place is, 0-1, and the slow rise and fall that wavy lines follow. */
export type Tone = { w: number; h: number; t: Float32Array; hgt: Float32Array; loop?: boolean }; // loop: only the part after the point counts, so bands follow each other with no seam
export type Screen = "dots" | "lines" | "waves" | "dither" | "grain" | "pixels" | "smooth" | "film";
export const SCREENS: [Screen, string][] = [["dots", "Dots"], ["lines", "Lines"], ["waves", "Bent lines"], ["dither", "Dither"], ["grain", "Grain"], ["pixels", "Pixels"]];

/** A grid filled from a function of place, 0-1 each way. */
export function toneOf(w: number, h: number, f: (u: number, v: number) => [number, number]): Tone {
  const t = new Float32Array(w * h), hgt = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) [t[i], hgt[i]] = f((x + 0.5) / w, (y + 0.5) / h);
  return { w, h, t, hgt };
}
/** A box blur, run twice each way. */
export function soften(a: Float32Array, w: number, h: number, r: number) {
  let s = a;
  const pass = (n: number, m: number, step: number, next: number) => { const o = new Float32Array(s.length); for (let j = 0; j < m; j++) { const b = j * next, get = (i: number) => s[b + clamp(i, 0, n - 1) * step]; let sum = 0; for (let i = -r; i <= r; i++) sum += get(i); for (let i = 0; i < n; i++) { o[b + i * step] = sum / (2 * r + 1); sum += get(i + r + 1) - get(i - r); } } s = o; };
  for (let k = 0; k < 2; k++) { pass(w, h, 1, w); pass(h, w, w, 1); }
  return s;
}
/** A value 0-1 across and down, between the four nearest. */
export function readTone(T: { w: number; h: number }, a: Float32Array, u: number, v: number) { const x = clamp(u * T.w - 0.5, 0, T.w - 1), y = clamp(v * T.h - 0.5, 0, T.h - 1), i = x | 0, j = y | 0, i1 = Math.min(T.w - 1, i + 1), j1 = Math.min(T.h - 1, j + 1), p = x - i; return lerp(lerp(a[j * T.w + i], a[j * T.w + i1], p), lerp(a[j1 * T.w + i], a[j1 * T.w + i1], p), y - j); }
const tones = new WeakMap<Model, Tone>();
/** The picture as darkness. Its darkest and lightest parts fill the whole range, and edges get a lift, so forms read through a coarse screen. */
export function toneOfPicture(m: Model): Tone {
  const had = tones.get(m); if (had) return had;
  const { w, h } = m.px ?? m, n = w * h, t = new Float32Array(n), bins = new Uint32Array(256);
  for (let i = 0; i < n; i++) { t[i] = 1 - toLab(...at(m, i % w, (i / w) | 0))[0]; bins[clamp(Math.round(t[i] * 255), 0, 255)]++; }
  const cut = (q: number) => { let s = 0, i = 0; while (i < 255 && (s += bins[i]) < q * n) i++; return i / 255; }, lo = cut(0.02), hi = cut(0.98), k = hi - lo;
  if (k > 0.04) for (let i = 0; i < n; i++) t[i] = clamp((t[i] - lo) / k);
  const near = soften(t, w, h, Math.max(1, Math.round(Math.max(w, h) / 50))), hgt = soften(t, w, h, Math.max(1, Math.round(Math.max(w, h) / 90)));
  for (let i = 0; i < n; i++) t[i] = clamp(t[i] + 0.55 * (t[i] - near[i]));
  const o = { w, h, t, hgt }; tones.set(m, o); return o;
}

/** The plain part around the subject: all that can be reached from the border without crossing an edge. `plain` says whether it is one clean piece. */
type Ground = { L: Float32Array; soft: Float32Array; mask: Float32Array; plain: boolean; cx: number };
const grounds = new WeakMap<Model, Ground>(), calm = new WeakMap<Model, Partial<Record<"paper" | "ink", Tone>>>();
export function groundOf(m: Model): Ground {
  const had = grounds.get(m); if (had) return had;
  const { w, h } = m.px ?? m, n = w * h, side = Math.max(w, h), L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = 1 - toLab(...at(m, i % w, (i / w) | 0))[0];
  const soft = soften(L, w, h, Math.max(1, Math.round(side / 500))), g = Math.max(1, Math.round(side / 330)), bg = new Float32Array(n), q: number[] = [];
  const flat = (i: number) => { const x = i % w, y = (i / w) | 0; return Math.abs(soft[y * w + Math.min(w - 1, x + g)] - soft[y * w + Math.max(0, x - g)]) + Math.abs(soft[Math.min(h - 1, y + g) * w + x] - soft[Math.max(0, y - g) * w + x]) < 0.02; }, add = (i: number) => { if (!bg[i] && flat(i)) { bg[i] = 1; q.push(i); } };
  for (let x = 0; x < w; x++) { add(x); add(n - 1 - x); } for (let y = 0; y < h; y++) { add(y * w); add(y * w + w - 1); }
  while (q.length) { const i = q.pop()!, x = i % w; if (x) add(i - 1); if (x < w - 1) add(i + 1); if (i >= w) add(i - w); if (i < n - w) add(i + w); }
  // The edge test stops a little short of the subject, so the ground grows back by that much.
  const mask = soften(soften(bg, w, h, g).map((v) => (v > 0.22 ? 1 : 0)), w, h, Math.max(1, Math.round(side / 900)));
  let rim = 0, area = 0, edge = 0, sx = 0; for (let i = 0; i < n; i++) { const x = i % w, y = (i / w) | 0, v = mask[i] > 0.5 ? 1 : 0; area += v; if (!v) sx += x; if (!x || !y || x === w - 1 || y === h - 1) rim += v; if (x && v !== (mask[i - 1] > 0.5 ? 1 : 0)) edge++; if (y && v !== (mask[i - w] > 0.5 ? 1 : 0)) edge++; }
  const o = { L, soft, mask, plain: rim / (2 * (w + h)) > 0.7 && area > 0.15 * n && edge < 6 * side, cx: area < n ? sx / (n - area) / w : 0.5 }; grounds.set(m, o); return o;
}
/** The picture as darkness, with its ground set to paper or to solid ink. The subject fills the whole range by itself. */
export function calmTone(m: Model, to: "paper" | "ink"): Tone {
  const all = calm.get(m) ?? {}, had = all[to]; if (had) return had;
  const { w, h } = m.px ?? m, n = w * h, side = Math.max(w, h), { L, soft, mask } = groundOf(m), sway = 0.12;
  const range = (inside: boolean, a: number, b: number) => { const bins = new Uint32Array(256); let c = 0; for (let i = 0; i < n; i++) if (mask[i] < 0.5 === inside) { bins[clamp(Math.round(L[i] * 255), 0, 255)]++; c++; } return [a, b].map((p) => { let t = 0, i = 0; while (i < 255 && (t += bins[i]) < p * c) i++; return i / 255; }); };
  const [lo, hi] = range(true, 0.03, 0.96), [glo, ghi] = range(false, 0.02, 0.98), near = soften(L, w, h, Math.max(1, Math.round(side / 50))), t = new Float32Array(n);
  for (let i = 0; i < n; i++) { const e = clamp((L[i] - lo) / Math.max(0.05, hi - lo) + 0.7 * (L[i] - near[i])), d = clamp((soft[i] - glo) / Math.max(0.05, ghi - glo)); t[i] = lerp(e, to === "paper" ? sway * d * d : 0.93 - sway * (1 - d) ** 2, mask[i]); }
  const o = { w, h, t, hgt: soften(t, w, h, Math.max(1, Math.round(side / 90))) }; calm.set(m, { ...all, [to]: o }); return o;
}

// How much of a dot cell is at or above each level, so a tone of 30% inks 30% of the paper.
const SPOT = (() => { const N = 200, bins = new Float64Array(257); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) bins[Math.round(spot(i / N, j / N) * 256)]++; let s = 0; for (let i = 256; i >= 0; i--) { s += bins[i]; bins[i] = s / (N * N); } return bins; })();
function spot(a: number, b: number) { return 0.5 + 0.25 * (Math.cos(6.283185 * a) + Math.cos(6.283185 * b)); }
const BAYER = (() => { let m = [[0]]; for (let k = 0; k < 3; k++) { const n = m.length; m = Array.from({ length: 2 * n }, (_, y) => Array.from({ length: 2 * n }, (_, x) => 4 * m[y % n][x % n] + [[0, 2], [3, 1]][(y / n) | 0][(x / n) | 0])); } return m.map((r) => r.map((v) => (v + 0.5) / 64)); })();
const fr = (v: number) => v - Math.floor(v);

export type Spot = { a: RGB; b: RGB; t: number };
export type Print = {
  tone: Tone; screen: Screen;
  inks: RGB[]; // from the lightest part of the source to the darkest; a screen mixes each with the next
  cell: number; // the pitch of the screen, in export pixels; a small preview gets a coarser one, so its spots still show
  k: number; // drawn pixels in one export pixel
  /** For a source with colors of its own: sets the two colors at a place and how far it is from the first to the second. */
  paint?: (X: number, Y: number, q: Spot) => void;
  part?: { x: number; y: number; u: number; v: number }; // the part of `own` on the page
  own?: Model; // each spot takes the color of the picture there, on inks[0]
};
/** Prints a source through a screen. Every print in the app goes through here. */
export function print(c: Ctx, x0: number, y0: number, w: number, h: number, p: Print) {
  const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h)), im = c.createImageData(W, H), d = im.data, { tone: T, screen, inks, k, own, paint } = p, spotAt: Spot = { a: inks[0], b: inks[0], t: 0 }, spotBy: Spot = { ...spotAt }, part = p.part ?? { x: 0, y: 0, u: 1, v: 1 }, cell = Math.max(p.cell, 4.5 / p.k), n = inks.length - 1;
  const read = (a: Float32Array, X: number, Y: number) => { // place in export pixels, between the four nearest values
    const x = clamp((X * k * T.w) / W - 0.5, 0, T.w - 1), y = clamp((Y * k * T.h) / H - 0.5, 0, T.h - 1), i = x | 0, j = y | 0, i1 = Math.min(T.w - 1, i + 1), j1 = Math.min(T.h - 1, j + 1), u = x - i;
    return lerp(lerp(a[j * T.w + i], a[j * T.w + i1], u), lerp(a[j1 * T.w + i], a[j1 * T.w + i1], u), y - j);
  };
  // Every mix of neighboring inks, in OKLab, for smooth finishes and soft edges of spots.
  const S = 48, labs = inks.map((q) => toLab(...q)), mixes = Array.from({ length: n * S + 1 }, (_, i) => toRgb(mixLab(labs[Math.min(n - 1, (i / S) | 0)], labs[Math.min(n, ((i / S) | 0) + 1)], i >= n * S ? 1 : (i % S) / S)));
  // Smooth finishes round off the steps between inks, so no crease shows where one mix ends and the next begins.
  const film = screen === "film", round = !paint && !own && (film || screen === "smooth") ? (() => { const l = mixes.map((q) => toLab(...q)), r = S * (film ? 0.42 : 0.3); return l.map((_, i) => { const o: [number, number, number] = [0, 0, 0]; let s = 0; for (let j = -2 * S; j <= 2 * S; j++) { const g = Math.exp(-((j / r) ** 2)), q = l[clamp(i + j, 0, l.length - 1)]; s += g; for (let c = 0; c < 3; c++) o[c] += q[c] * g; } return o.map((v) => v / s) as typeof o; }); })() : undefined;
  /** Film grain: fine light and dark on top of a smooth color, strongest in the middle tones, and a few bright specks. */
  const grainy = (q: readonly [number, number, number], X: number, Y: number): RGB => { const a = Math.floor(X / 1.1), b = Math.floor(Y / 1.1), i = Math.floor(X / 2), j = Math.floor(Y / 2), star = rnd(i, j, 9) > 0.9965, hue = rnd(i, j, 12) * 6.283, C = star ? 0.09 : 0; return toRgb([clamp(q[0] + (rnd(a, b, 5) + rnd(a, b, 6) - 1) * (0.045 + 0.05 * (1 - Math.abs(2 * q[0] - 0.9))) + (star ? 0.28 * rnd(i, j, 11) : 0), 0.02, 0.99), q[1] + C * Math.cos(hue), q[2] + C * Math.sin(hue)]); };
  const crisp = Math.max(1, (cell * k) / 2), px = cell * (screen === "pixels" ? 2.4 : 0.42), R = Math.SQRT1_2 / cell, speck = 1.7;
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
    const X = (x + 0.5) / k, Y = (y + 0.5) / k; let sx = X, sy = Y, th = 0.5, edge = crisp;
    if (screen === "dither" || screen === "pixels") { sx = (Math.floor(X / px) + 0.5) * px; sy = (Math.floor(Y / px) + 0.5) * px; }
    let t = 0, cx = sx, cy = sy;
    if (screen === "dots") { const a = (X + Y) * R, b = (X - Y) * R; th = SPOT[Math.round(spot(a, b) * 256)]; if (own) { const A = Math.round(a), B = Math.round(b); cx = (A + B) / 2 / R; cy = (A - B) / 2 / R; } }
    else if (screen === "lines") { th = Math.abs(2 * fr(X / cell) - 1); if (own) cx = Math.round(X / cell - 0.5) * cell + cell / 2; }
    else if (screen === "waves") th = Math.abs(2 * fr(Y / cell + read(T.hgt, X, Y) * 7) - 1);
    else if (screen === "dither") { th = BAYER[Math.floor(Y / px) & 7][Math.floor(X / px) & 7]; edge = 1e4; }
    else if (screen === "grain") { th = 0.04 + 0.92 * rnd(Math.floor(X / speck), Math.floor(Y / speck), 5); edge = 6; }
    const mixed = (f: number) => (screen === "smooth" || film ? f : screen === "pixels" ? Math.round(f * 6) / 6 : f <= 0 ? 0 : f >= 1 ? 1 : clamp((f - th) * edge + 0.5));
    if (paint) { // two looks at each pixel, so the edges of shapes are soft
      const e = screen === "smooth" || film ? 0.25 / k : 0; paint(sx - e, sy - e * 0.6, spotAt); const f = mixed(spotAt.t), { a, b } = spotAt; let r0 = lerp(a[0], b[0], f), r1 = lerp(a[1], b[1], f), r2 = lerp(a[2], b[2], f);
      if (e) { paint(sx + e, sy + e * 0.6, spotBy); const g = mixed(spotBy.t), p = spotBy.a, q = spotBy.b; r0 = (r0 + lerp(p[0], q[0], g)) / 2; r1 = (r1 + lerp(p[1], q[1], g)) / 2; r2 = (r2 + lerp(p[2], q[2], g)) / 2; }
      if (film) [r0, r1, r2] = grainy(toLab(r0, r1, r2), X, Y); d[o] = r0; d[o + 1] = r1; d[o + 2] = r2; d[o + 3] = 255; continue;
    }
    t = read(T.t, sx, sy); if (T.loop) t = fr(t); if (own) t = 0.24 + 0.76 * t;
    if (round) { const v = clamp(t) * (round.length - 1), i = v | 0, q = mixLab(round[i], round[Math.min(round.length - 1, i + 1)], v - i), r = film ? grainy(q, X, Y) : toRgb(q); d[o] = r[0]; d[o + 1] = r[1]; d[o + 2] = r[2]; d[o + 3] = 255; continue; }
    const q = t * n, i = Math.min(n - 1, q | 0), cover = mixed(q - i);
    let r = mixes[Math.round((i + cover) * S)];
    if (own) { const s = own.pal[label(own, part.x + ((cx * k) / W) * part.u, part.y + ((cy * k) / H) * part.v)].rgb, g = inks[0]; r = [lerp(g[0], s[0], cover), lerp(g[1], s[1], cover), lerp(g[2], s[2], cover)]; }
    d[o] = r[0]; d[o + 1] = r[1]; d[o + 2] = r[2]; d[o + 3] = 255;
  }
  c.putImageData(im, Math.round(x0), Math.round(y0));
}
