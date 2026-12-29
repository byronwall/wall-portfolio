import type { Model } from "./analyze.ts";
import { clamp, lerp, mixLab, toLab, toRgb, type RGB } from "./color.ts";
import type { Ctx } from "./paint.ts";
import { at, label } from "./study.ts";
import { rnd } from "./textures.ts";

/** What gets printed: how dark each place is, 0-1, and the slow rise and fall that wavy lines follow. */
export type Tone = { w: number; h: number; t: Float32Array; hgt: Float32Array };
export type Screen = "dots" | "lines" | "waves" | "dither" | "grain" | "pixels" | "smooth";
export const SCREENS: [Screen, string][] = [["dots", "Dots"], ["lines", "Lines"], ["waves", "Bent lines"], ["dither", "Dither"], ["grain", "Grain"], ["pixels", "Pixels"]];

/** A grid filled from a function of place, 0-1 each way. */
export function toneOf(w: number, h: number, f: (u: number, v: number) => [number, number]): Tone {
  const t = new Float32Array(w * h), hgt = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) [t[i], hgt[i]] = f((x + 0.5) / w, (y + 0.5) / h);
  return { w, h, t, hgt };
}
/** A box blur, run twice each way. */
function blur(a: Float32Array, w: number, h: number, r: number) {
  let s = a;
  const pass = (n: number, m: number, step: number, next: number) => { const o = new Float32Array(s.length); for (let j = 0; j < m; j++) { const b = j * next, get = (i: number) => s[b + clamp(i, 0, n - 1) * step]; let sum = 0; for (let i = -r; i <= r; i++) sum += get(i); for (let i = 0; i < n; i++) { o[b + i * step] = sum / (2 * r + 1); sum += get(i + r + 1) - get(i - r); } } s = o; };
  for (let k = 0; k < 2; k++) { pass(w, h, 1, w); pass(h, w, w, 1); }
  return s;
}
const tones = new WeakMap<Model, Tone>();
/** The picture as darkness. Its darkest and lightest parts fill the whole range, and edges get a lift, so forms read through a coarse screen. */
export function toneOfPicture(m: Model): Tone {
  const had = tones.get(m); if (had) return had;
  const { w, h } = m.px ?? m, n = w * h, t = new Float32Array(n), bins = new Uint32Array(256);
  for (let i = 0; i < n; i++) { t[i] = 1 - toLab(...at(m, i % w, (i / w) | 0))[0]; bins[clamp(Math.round(t[i] * 255), 0, 255)]++; }
  const cut = (q: number) => { let s = 0, i = 0; while (i < 255 && (s += bins[i]) < q * n) i++; return i / 255; }, lo = cut(0.02), hi = cut(0.98), k = hi - lo;
  if (k > 0.04) for (let i = 0; i < n; i++) t[i] = clamp((t[i] - lo) / k);
  const near = blur(t, w, h, Math.max(1, Math.round(Math.max(w, h) / 50))), hgt = blur(t, w, h, Math.max(1, Math.round(Math.max(w, h) / 90)));
  for (let i = 0; i < n; i++) t[i] = clamp(t[i] + 0.55 * (t[i] - near[i]));
  const o = { w, h, t, hgt }; tones.set(m, o); return o;
}

// How much of a dot cell is at or above each level, so a tone of 30% inks 30% of the paper.
const SPOT = (() => { const N = 200, bins = new Float64Array(257); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) bins[Math.round(spot(i / N, j / N) * 256)]++; let s = 0; for (let i = 256; i >= 0; i--) { s += bins[i]; bins[i] = s / (N * N); } return bins; })();
function spot(a: number, b: number) { return 0.5 + 0.25 * (Math.cos(6.283185 * a) + Math.cos(6.283185 * b)); }
const BAYER = (() => { let m = [[0]]; for (let k = 0; k < 3; k++) { const n = m.length; m = Array.from({ length: 2 * n }, (_, y) => Array.from({ length: 2 * n }, (_, x) => 4 * m[y % n][x % n] + [[0, 2], [3, 1]][(y / n) | 0][(x / n) | 0])); } return m.map((r) => r.map((v) => (v + 0.5) / 64)); })();
const fr = (v: number) => v - Math.floor(v);

export type Print = {
  tone: Tone; screen: Screen;
  inks: RGB[]; // from the lightest part of the source to the darkest; a screen mixes each with the next
  cell: number; // the pitch of the screen, in export pixels; a small preview gets a coarser one, so its spots still show
  k: number; // drawn pixels in one export pixel
  own?: Model; // each spot takes the color of the picture there, on inks[0]
};
/** Prints a source through a screen. Every print in the app goes through here. */
export function print(c: Ctx, x0: number, y0: number, w: number, h: number, p: Print) {
  const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h)), im = c.createImageData(W, H), d = im.data, { tone: T, screen, inks, k, own } = p, cell = Math.max(p.cell, 4.5 / p.k), n = inks.length - 1;
  const read = (a: Float32Array, X: number, Y: number) => { // place in export pixels, between the four nearest values
    const x = clamp((X * k * T.w) / W - 0.5, 0, T.w - 1), y = clamp((Y * k * T.h) / H - 0.5, 0, T.h - 1), i = x | 0, j = y | 0, i1 = Math.min(T.w - 1, i + 1), j1 = Math.min(T.h - 1, j + 1), u = x - i;
    return lerp(lerp(a[j * T.w + i], a[j * T.w + i1], u), lerp(a[j1 * T.w + i], a[j1 * T.w + i1], u), y - j);
  };
  // Every mix of neighboring inks, in OKLab, for smooth finishes and soft edges of spots.
  const S = 48, labs = inks.map((q) => toLab(...q)), mixes = Array.from({ length: n * S + 1 }, (_, i) => toRgb(mixLab(labs[Math.min(n - 1, (i / S) | 0)], labs[Math.min(n, ((i / S) | 0) + 1)], i >= n * S ? 1 : (i % S) / S)));
  const crisp = Math.max(1, (cell * k) / 2), px = cell * (screen === "pixels" ? 2.4 : 0.42), R = Math.SQRT1_2 / cell, speck = 1.7;
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
    const X = (x + 0.5) / k, Y = (y + 0.5) / k; let sx = X, sy = Y, th = 0.5, edge = crisp;
    if (screen === "dither" || screen === "pixels") { sx = (Math.floor(X / px) + 0.5) * px; sy = (Math.floor(Y / px) + 0.5) * px; }
    let t = read(T.t, sx, sy), cx = sx, cy = sy;
    if (screen === "dots") { const a = (X + Y) * R, b = (X - Y) * R; th = SPOT[Math.round(spot(a, b) * 256)]; if (own) { const A = Math.round(a), B = Math.round(b); cx = (A + B) / 2 / R; cy = (A - B) / 2 / R; } }
    else if (screen === "lines") { th = Math.abs(2 * fr(X / cell) - 1); if (own) cx = Math.round(X / cell - 0.5) * cell + cell / 2; }
    else if (screen === "waves") th = Math.abs(2 * fr(Y / cell + read(T.hgt, X, Y) * 7) - 1);
    else if (screen === "dither") { th = BAYER[Math.floor(Y / px) & 7][Math.floor(X / px) & 7]; edge = 1e4; }
    else if (screen === "grain") { th = 0.04 + 0.92 * rnd(Math.floor(X / speck), Math.floor(Y / speck), 5); edge = 6; }
    if (own) t = 0.24 + 0.76 * t;
    const q = t * n, i = Math.min(n - 1, q | 0), f = q - i, cover = screen === "smooth" ? f : screen === "pixels" ? Math.round(f * 6) / 6 : f <= 0 ? 0 : f >= 1 ? 1 : clamp((f - th) * edge + 0.5);
    let r = mixes[Math.round((i + cover) * S)];
    if (own) { const s = own.pal[label(own, (cx * k) / W, (cy * k) / H)].rgb, g = inks[0]; r = [lerp(g[0], s[0], cover), lerp(g[1], s[1], cover), lerp(g[2], s[2], cover)]; }
    d[o] = r[0]; d[o + 1] = r[1]; d[o + 2] = r[2]; d[o + 3] = 255;
  }
  c.putImageData(im, Math.round(x0), Math.round(y0));
}
