import { clamp, css, inkOn, lch, shade, toRgb, type Lab, type RGB } from "./color.ts";
import { apart, type Model, type Swatch } from "./analyze.ts";
import type { Look } from "./brief.ts";
import type { Rng } from "./kit.ts";
import type { Ctx } from "./paint.ts";

export type Opts = { w: number; h: number; r: Rng; seed: number; all: Model[]; guess?: Lab[]; look?: Look } & Pick5;
/** The texture survey's own choices. */
export type Pick5 = { picks?: string[]; layout?: "strips" | "bands" | "chart" | "blots" | "patch"; grain?: number; set?: Record<string, string>; night?: boolean; framed?: boolean; tex?: string }; // framed: the colors and their codes are listed beside the study
/** One choice a study offers. The first item is the default, unless `or` names another. */
export type Opt = { id: string; name: string; items: [string, string][]; plain?: boolean; or?: string; needs?: string[]; when?: (m: Model) => boolean }; // needs: another option, then its values that this one works with; choosing here sets the first of them
/** What was chosen, or the default. */
export const chose = (o: Pick5, id: string, or: string) => o.set?.[id] ?? or;
export type Study = {
  dims?: (m: Model, o: Pick5) => { w: number; h: number };
  id: string; name: string;
  says: string; // what this shows that a swatch list cannot
  theme?: string; // drawn to a brief; its drawing gets a `look`
  w: number; h: number; // one frame, in export pixels
  strips?: (m: Model, o: Pick5) => number; // a rail of this many tall strips, drawn as one wide picture
  fit?: boolean; // takes the shape of the image
  wears?: string[]; // textures that make this study better, offered as finished versions
  opts?: Opt[]; // choices the person can make
  free?: Record<string, RegExp>; // settings with no list of choices, and what each may hold
  shows?: boolean; // the picture itself can be seen in it, so a saved copy names who made the picture
  pal?: (m: Model, o: Pick5) => RGB[]; // the colors it is drawn in, when they are not the picture's own; a texture picks from these
  own?: boolean; // already lists its colors with hex codes, so it gets no color row below
  still?: boolean; // the same every time, so there is nothing to draw again
  dark?: boolean; // also works on a dark ground
  many?: boolean; // needs two or more images
  draw: (c: Ctx, m: Model, o: Opts) => string | void; // returns a one-line finding, for the caption and post text
};
export const STRIP = { w: 372, h: 2048 };
export const CARD = { w: 1080, h: 1350 };
export const SQUARE = { w: 1080, h: 1080 };

type Cv = OffscreenCanvas | HTMLCanvasElement;
/** Node has no OffscreenCanvas; tools/node.ts supplies one. */
export const canvas = (w: number, h: number): Cv => new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
export const ctxOf = (c: Cv) => c.getContext("2d", { willReadFrequently: true }) as Ctx;

export function pixels(c: Ctx, w: number, h: number, f: (x: number, y: number) => RGB, x0 = 0, y0 = 0) {
  const W = Math.round(w), H = Math.round(h), im = c.createImageData(W, H), d = im.data;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const p = f(x, y); d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = 255; }
  c.putImageData(im, Math.round(x0), Math.round(y0));
}
const cache = new WeakMap<Model, Cv>();
/** The picture itself, or its flat color map when it came from a shared link. */
export function picture(m: Model): Cv {
  let k = cache.get(m);
  if (!k) {
    const { w, h } = m.px ?? m;
    k = canvas(w, h);
    const c = ctxOf(k); if (m.px) { const im = c.createImageData(w, h); im.data.set(m.px.data); c.putImageData(im, 0, 0); } else pixels(c, w, h, (x, y) => m.pal[m.map[y * w + x]].rgb);
    cache.set(m, k);
  }
  return k;
}
/** Working-copy pixel, clamped. */
export function at(m: Model, x: number, y: number): RGB {
  const p = m.px;
  if (!p) return m.pal[m.map[clamp(y | 0, 0, m.h - 1) * m.w + clamp(x | 0, 0, m.w - 1)]].rgb;
  const i = (clamp(y | 0, 0, p.h - 1) * p.w + clamp(x | 0, 0, p.w - 1)) * 4;
  return [p.data[i], p.data[i + 1], p.data[i + 2]];
}
/** Pixel and label by position 0-1. */
export const uv = (m: Model, u: number, v: number) => at(m, u * (m.px?.w ?? m.w), v * (m.px?.h ?? m.h));
export const label = (m: Model, u: number, v: number) => m.map[clamp((v * m.h) | 0, 0, m.h - 1) * m.w + clamp((u * m.w) | 0, 0, m.w - 1)];

/** Cover-fit a picture into a box. */
export function cover(c: Ctx, m: Model, x: number, y: number, w: number, h: number) {
  const p = picture(m), k = Math.max(w / p.width, h / p.height), sw = w / k, sh = h / k;
  c.drawImage(p as CanvasImageSource, (p.width - sw) / 2, (p.height - sh) / 2, sw, sh, x, y, w, h);
}
/** Contain-fit; returns the box used. */
export function inside(m: Model, x: number, y: number, w: number, h: number) {
  const k = Math.min(w / m.w, h / m.h), W = m.w * k, H = m.h * k;
  return { x: x + (w - W) / 2, y: y + (h - H) / 2, w: W, h: H };
}

let night = false;
/** Turns light grounds dark until the next call. */
export const setNight = (v: boolean) => { night = v; };
export const isNight = () => night;
/** The ground is mixed from the image: its average hue, nearly neutral. */
export function ground(m: Model, L = 0.955, C = 0.012): RGB {
  if (night && L > 0.8) { L = 0.2 + (0.965 - L) * 0.6; C *= 1.6; }
  let a = 0, b = 0;
  for (const s of m.pal) { a += s.lab[1] * s.share; b += s.lab[2] * s.share; }
  return toRgb(lch(L, Math.min(C, Math.hypot(a, b)), (Math.atan2(b, a) * 180) / Math.PI));
}
export const fill = (c: Ctx, col: RGB, w: number, h: number) => { c.fillStyle = css(col); c.fillRect(0, 0, w, h); };
let late: (() => void)[] | undefined;
/** Holds words back while `f` draws, then runs `mid` and writes them on top. A texture goes under the words. */
export function wordsLast(f: () => void, mid: () => void) { const was = late, q: (() => void)[] = (late = []); try { f(); } finally { late = was; } mid(); q.forEach((g) => g()); }
/** For the shared page only: its codes and credit are captions in a book. */
export const SERIF = "Newsreader, Georgia, serif";
export const FONT = "'Schibsted Grotesk', 'Helvetica Neue', Arial, sans-serif";
/** A soft edge in the opposite tone, for words on a busy texture. */
const halo = (c: Ctx, s: string, x: number, y: number, size: number) => { const v = String(c.fillStyle), dark = v[0] === "#" ? parseInt(v.slice(1, 3), 16) < 128 : +v.match(/\d+/)![0] < 128; c.save(); c.strokeStyle = dark ? "rgba(255,255,255,.8)" : "rgba(0,0,0,.45)"; c.lineWidth = size * 0.24; c.lineJoin = "round"; c.strokeText(s, x, y); c.restore(); };
export function text(c: Ctx, s: string, x: number, y: number, size: number, col: RGB | string, o: { bold?: boolean; align?: CanvasTextAlign; a?: number; max?: number; halo?: boolean } = {}) {
  c.font = `${o.bold ? 700 : 500} ${size}px ${FONT}`;
  c.textAlign = o.align ?? "left"; c.textBaseline = "alphabetic";
  c.fillStyle = typeof col === "string" ? col : css(col, o.a ?? 1);
  if (o.max && c.measureText(s).width > o.max) c.font = `${o.bold ? 700 : 500} ${(size * o.max) / c.measureText(s).width}px ${FONT}`;
  if (late) { const { font, textAlign, fillStyle, globalAlpha } = c, tf = c.getTransform(); late.push(() => { c.save(); c.setTransform(tf); Object.assign(c, { font, textAlign, fillStyle, globalAlpha, textBaseline: "alphabetic" }); halo(c, s, x, y, size); c.fillText(s, x, y); c.restore(); }); return; }
  if (o.halo) halo(c, s, x, y, size);
  c.fillText(s, x, y);
}
/** Name and finding at the foot of a card. */
export function foot(c: Ctx, o: Opts, name: string, line: string, on: RGB) {
  const u = o.w / 1080, ink = inkOn(on);
  text(c, name, 48 * u, o.h - 78 * u, 34 * u, ink, { bold: true, max: o.w - 96 * u });
  text(c, line, 48 * u, o.h - 42 * u, 23 * u, ink, { a: 0.68, max: o.w - 96 * u });
}
export const pct = (v: number) => (v >= 0.0995 ? Math.round(v * 100) + "%" : v < 0.001 ? "<0.1%" : (v * 100).toFixed(1).replace(/\.0$/, "") + "%");
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const nm = (s: Swatch) => s.name.replace(/ \d+$/, "");
export const loudest = (m: Model) => [...m.pal].sort((a, b) => b.C - a.C)[0];
/** Pairs that touch, longest border first. */
export function touching(m: Model) {
  const o: { a: Swatch; b: Swatch; v: number }[] = [];
  m.pal.forEach((a, i) => m.pal.forEach((b, j) => { if (j > i && m.adj[i][j] > 0) o.push({ a, b, v: m.adj[i][j] }); }));
  return o.sort((p, q) => q.v - p.v);
}
/** Up to n colors, largest first. When some must go, they are the ones most like another, so a small red stays and a sixth gray does not. */
export function lead(m: Model, n: number): Swatch[] {
  const l = [...m.pal]; while (l.length > n) { let b = 0, v = 9; l.forEach((s, i) => { const q = Math.min(...l.map((t) => (t === s ? 9 : apart(s.lab, t.lab)))) * (s.share + 0.02) ** 0.15; if (q < v) { v = q; b = i; } }); l.splice(b, 1); } return l;
}
/** An order that keeps touching colors next to each other. */
export function chain(m: Model): Swatch[] {
  const left = new Set(m.pal.slice(1)), o = [m.pal[0]];
  while (left.size) {
    const e = o.at(-1)!;
    let b: Swatch | undefined, bs = -1;
    for (const s of left) { const v = m.adj[e.i][s.i] / Math.sqrt(s.share + 0.002); if (v > bs) { bs = v; b = s; } }
    o.push(b!); left.delete(b!);
  }
  return o;
}
export const darker = (c: RGB, k = 0.12) => shade(c, -k);
