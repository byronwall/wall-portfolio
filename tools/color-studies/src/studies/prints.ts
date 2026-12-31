import { apart, type Model, type Swatch } from "../analyze.ts";
import { clamp, css, inkOn, lch, mixLab, shade, toLab, toRgb, type RGB } from "../color.ts";
import { fbm, noise, smooth } from "../kit.ts";
import type { Ctx } from "../paint.ts";
import { calmTone, groundOf, print, readTone, SCREENS, soften, toneOf, toneOfPicture, type Screen, type Spot, type Tone } from "../screen.ts";
import { rnd } from "../textures.ts";
import { cap, chose, lead, nm, STRIP, text, type Opt, type Pick5, type Study } from "../study.ts";

// Pictures to post, made from the colors of a picture. Each is a source, a screen and a few inks, through `print` in ../screen.ts.

/** Up to four colors that could carry a print by themselves: vivid, and unlike each other. */
function keys(m: Model): Swatch[] {
  const l = [...m.pal].sort((a, b) => b.C * b.share ** 0.2 - a.C * a.share ** 0.2), o: Swatch[] = [];
  for (const s of l) if (o.length < 4 && o.every((q) => apart(q.lab, s.lab) > 0.09)) o.push(s);
  return o;
}
const keyOf = (m: Model, o: Pick5) => { const l = keys(m); return l[(+chose(o, "color", "1") - 1) % l.length]; };
const at = (s: Swatch, L: number, C = 1): RGB => toRgb(lch(L, s.C * C, s.H));
/** An ink dark enough to print with, and a paper light enough to print on. */
const ink = (s: Swatch) => at(s, Math.min(s.L, 0.5)), paper = (s: Swatch): RGB => toRgb(lch(0.96, Math.min(0.013, s.C), s.H)), black = (s: Swatch): RGB => toRgb(lch(0.17, Math.min(0.03, s.C), s.H));
/** Ink pairs that hold at feed size: one strong color with one very light or very dark. Paper first. */
const PAIRS: Record<string, [string, RGB, RGB]> = { sun: ["Black on yellow", [255, 184, 0], [20, 16, 10]], blue: ["Blue on cream", [244, 236, 220], [27, 47, 208]], brick: ["Red on peach", [255, 233, 196], [200, 50, 28]], plum: ["Plum on pink", [247, 196, 207], [75, 31, 63]], pine: ["Green on pale green", [228, 236, 208], [15, 74, 51]] };
const INKS: [string, string][] = [...Object.entries(PAIRS).map(([k, [n]]): [string, string] => [k, n]), ["paper", "One of its colors"], ["tones", "Four tones"], ["own", "Own colors"]];
/** The inks for a look, lightest part of the picture first. */
function inksFor(m: Model, s: Swatch, how: string): RGB[] {
  if (PAIRS[how]) return PAIRS[how].slice(1) as RGB[];
  if (how === "tones") { const l = lead(m, 5).sort((a, b) => b.L - a.L).map((q) => q.rgb); return [paper(s), ...(l.length > 2 ? [l[1], l[Math.floor(l.length * 0.6)]] : [at(s, 0.7)]), black(s)]; }
  return [paper(s), how === "own" ? black(s) : ink(s)];
}
const COLOR: Opt = { id: "color", name: "Color", items: [["1", "First"], ["2", "Second"], ["3", "Third"], ["4", "Fourth"]] };
const SIZE: Opt = { id: "size", name: "Size", plain: true, or: "m", items: [["s", "Fine"], ["m", "Medium"], ["l", "Large"]] };
const CELL: Record<string, number> = { s: 8, m: 12.5, l: 24 };
const cellOf = (o: Pick5) => CELL[chose(o, "size", "m")];
/** Dots across a printed picture. Faces need about two hundred. */
const ACROSS: Record<string, number> = { s: 300, m: 210, l: 110 };
const named = (how: string, s: Swatch) => (how === "own" ? "its own colors" : how === "tones" ? "four tones" : PAIRS[how] ? PAIRS[how][0].toLowerCase() : `${nm(s)} ink`);

/** How the page is cut. X shows a wide, square or tall picture whole. */
const FORMAT: Opt = { id: "cut", name: "Format", plain: true, items: [["whole", "Whole"], ["wide", "Wide"], ["square", "Square"], ["tall", "Tall"]] };
const PAGE: Record<string, [number, number]> = { wide: [1600, 900], square: [1350, 1350], tall: [1200, 1500] };
const pageOf = (o: Pick5, w: number, h: number) => { const [a, b] = PAGE[chose(o, "cut", "whole")] ?? [w, h]; return { w: a, h: b }; };
type Window = { x: number; y: number; u: number; v: number };
/** What the plain part of the picture becomes, when it is one clean piece. A busy picture stays whole, since clearing parts of it leaves blotches. */
function groundFor(m: Model, o: Pick5): "paper" | "ink" | undefined { const g = chose(o, "ground", "paper"); return g === "keep" || chose(o, "inks", "sun") === "own" || !groundOf(m).plain ? undefined : (g as "paper" | "ink"); }
/** Whether the picture can leave the page: only when nothing but plain ground would show beside it. */
export const roams = (m: Model, o: Pick5) => !!groundFor(m, o);
/** The part of the picture on the page, 0-1. `z` is the size of the picture and `x`, `y` where its middle sits, all in hundredths of the page. With its ground set aside, a picture can sit partly off the page. */
export function windowOf(m: Model, o: Pick5): Window {
  const { w, h } = halftone.dims!(m, o), free = roams(m, o), k = Math.min(m.w / w, m.h / h) / clamp(+chose(o, "z", "100") / 100, free ? 0.5 : 1, 4), u = (w * k) / m.w, v = (h * k) / m.h, x = 0.5 - (+chose(o, "x", "50") / 100) * u, y = 0.5 - (+chose(o, "y", "50") / 100) * v;
  return { x: free ? clamp(x, -0.7 * u, 1 - 0.3 * u) : clamp(x, 0, 1 - u), y: Math.min(1 - v, free ? Math.max(y, -0.5 * v) : Math.max(y, 0)), u, v };
}
const toneFor = (m: Model, o: Pick5) => { const g = groundFor(m, o); return g ? calmTone(m, g) : toneOfPicture(m); };
const steps = (l: RGB[], n: number): RGB[] => { const q = l.map((c) => toLab(...c)); return Array.from({ length: n }, (_, i) => { const p = (i / (n - 1)) * (l.length - 1), j = Math.min(l.length - 2, p | 0); return toRgb(mixLab(q[j], q[j + 1], p - j)); }); };
const TONES = 5;

/** The picture as a few flat shapes with smooth edges, for a material to be laid on. */
function flats(c: Ctx, m: Model, o: Pick5, how: string, inks: RGB[], w: number, h: number) {
  const z = windowOf(m, o), W = Math.round(w), H = Math.round(h), im = c.createImageData(W, H), d = im.data;
  if (how !== "own") { const T = toneFor(m, o), l = steps(inks, TONES); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const q = l[Math.round(readTone(T, T.t, z.x + ((x + 0.5) / W) * z.u, z.y + ((y + 0.5) / H) * z.v) * (TONES - 1))]; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; } c.putImageData(im, 0, 0); return; }
  // Each color as a soft mask; the strongest one wins at each place.
  const l = lead(m, 9), to = m.pal.map((s) => l.reduce((b, q, i) => (apart(q.lab, s.lab) < apart(l[b].lab, s.lab) ? i : b), 0)), masks = l.map((_, i) => soften(Float32Array.from(m.map, (v) => (to[v] === i ? 1 : 0)), m.w, m.h, 1)), T = { w: m.w, h: m.h };
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const u = z.x + ((x + 0.5) / W) * z.u, v = z.y + ((y + 0.5) / H) * z.v; let b = 0, bv = -1; for (let j = 0; j < l.length; j++) { const q = readTone(T, masks[j], u, v); if (q > bv) { bv = q; b = j; } } const q = l[b].rgb; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; }
  c.putImageData(im, 0, 0);
}
const cropped = (T: Tone, z: Window): Tone => { if (z.u > 0.999 && z.v > 0.999) return T; const w = Math.max(1, Math.round(T.w * z.u)), h = Math.max(1, Math.round(T.h * z.v)); return toneOf(w, h, (a, b) => { const x = z.x + a * z.u, y = z.y + b * z.v; return [readTone(T, T.t, x, y), readTone(T, T.hgt, x, y)]; }); };

/** What a print can be made of, best first. The other textures repeat a screen, bring colors of their own, or are too fine to see here. */
const MADE = "satin ribbed wood leaded cutpaper knit engrave crumple corduroy herringbone mosaic linocut felt wax impasto sunprint pebble marble spray crayon block brushed facet beads stone chevron scales terrazzo aquatint pile tied wiped card linen bloom glaze ikat canvas twill stipple woodblock granulate pencil dabs denim cross led".split(" ");
/** The ones that keep a picture readable. */
const SHOWN = "satin linocut cutpaper wood ribbed spray sunprint crumple facet stone felt wax crayon stipple aquatint tied wiped impasto block brushed marble bloom corduroy knit woodblock linen granulate pencil chevron card photocopy".split(" ");
export const halftone: Study = {
  id: "halftone", shows: true, still: true, name: "Your picture", w: 1600, h: 1600, wears: SHOWN,
  says: "Your picture as a print, or made of a material. One thing lit from the side, on a plain background, works best. Make it larger, then drag it into place.",
  dims: (m, o) => { const k = 1600 / Math.max(m.w, m.h); return pageOf(o, Math.max(200, m.w * k), Math.max(200, m.h * k)); },
  opts: [{ id: "screen", name: "Printed in", items: SCREENS }, { id: "inks", name: "Inks", items: INKS }, { ...COLOR, name: "Which color", needs: ["inks", "paper", "tones"] }, { id: "ground", name: "Background", plain: true, items: [["paper", "Clear"], ["ink", "Solid"], ["keep", "As it is"]], when: (m) => groundOf(m).plain }, { ...SIZE, name: "Pattern size" }, FORMAT],
  free: { x: /^-?\d{1,3}$/, y: /^-?\d{1,3}$/, z: /^\d{2,3}$/ },
  pal: (m, o) => { const how = chose(o, "inks", "sun"); return how === "own" ? m.pal.map((s) => s.rgb) : steps(inksFor(m, keyOf(m, o), how), TONES); },
  draw(c, m, o) {
    const z = halftone.dims!(m, o), s = keyOf(m, o), how = chose(o, "inks", "sun"), screen = chose(o, "screen", "dots") as Screen, inks = inksFor(m, s, how), part = windowOf(m, o);
    if (o.tex) { flats(c, m, o, how, inks, o.w, o.h); return `${cap(named(how, s))}, made of something else.`; }
    print(c, 0, 0, o.w, o.h, { tone: cropped(toneFor(m, o), part), screen, inks, cell: z.w / ACROSS[chose(o, "size", "m")], k: o.w / z.w, own: how === "own" ? m : undefined, part });
    return `${SCREENS.find(([q]) => q === screen)![1]} in ${named(how, s)}.`;
  },
};

/** Cloth lit from one side. The height bends the lines, the slope shades them. */
function cloth(seed: number, wide: number): Tone {
  const h = 320, w = Math.round(h * wide), s = seed % 9973, ang = 0.5 + ((seed >>> 4) % 100) / 160, ca = Math.cos(ang), sa = Math.sin(ang), z = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / h, v = y / h, a = u * sa + v * ca, b = u * ca - v * sa, q = fbm(b * 0.9 + 3, a * 1.6 + 7, s, 3), r = 1 - Math.abs(2 * noise(a * 3.1 + q * 3.4, b * 0.75 + q * 1.2, s + 40) - 1); z[y * w + x] = 0.62 * r * r + 0.5 * q; }
  const g = (x: number, y: number) => z[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)];
  return toneOf(w, h, (u, v) => { const x = (u * w) | 0, y = (v * h) | 0, dx = g(x + 2, y) - g(x - 2, y), dy = g(x, y + 2) - g(x, y - 2); return [clamp(0.46 + (dx * 5.2 + dy * 7.4) + (0.55 - g(x, y)) * 0.5, 0.05, 0.97), g(x, y) * 1.6]; });
}
const fr = (v: number) => v - Math.floor(v);
type Look = "glow" | "paper" | "one" | "black";
const LOOKS: [Look, string][] = [["glow", "On dark"], ["paper", "On paper"], ["one", "One color"], ["black", "Color on black"]];
/** Colors for a shape, from its ground and back to it. The lightest is in the middle; cool colors lead up to it and warm ones lead away. */
function round(m: Model, s: Swatch, look: string): RGB[] {
  if (look === "one") return [paper(s), at(s, 0.84, 0.7), at(s, 0.66), ink(s), at(s, 0.66), at(s, 0.84, 0.7), paper(s)];
  if (look === "black") return [black(s), at(s, 0.34, 0.8), at(s, 0.58), at(s, 0.84), at(s, 0.58), at(s, 0.34, 0.8), black(s)];
  if (look === "glow") { // dark, up through the cool colors, over the lightest, down through the warm ones, and out through a deep warm shade
    const g = toRgb(lch(0.16, 0.015, s.H)), l = lead(m, 6).filter((q) => q.L > 0.24), top = [...l].sort((a, b) => b.L - a.L)[0] ?? s, rest = l.filter((q) => q !== top).sort((a, b) => a.lab[2] - b.lab[2]), n = Math.ceil(rest.length / 2), up = rest.slice(0, n).sort((a, b) => a.L - b.L), down = rest.slice(n).sort((a, b) => b.L - a.L);
    return [g, at(up[0] ?? top, 0.27, 0.75), ...up.map((q) => q.rgb), top.rgb, ...down.map((q) => q.rgb), at(down.at(-1) ?? top, 0.36, 0.7), g];
  }
  const g = paper(s), l = lead(m, 6).filter((q) => Math.abs(q.L - 0.96) > 0.12), top = [...l].sort((a, b) => b.L - a.L)[0]; if (!top) return [g, s.rgb, g];
  const rest = l.filter((q) => q !== top).sort((a, b) => a.lab[2] - b.lab[2]), n = Math.ceil(rest.length / 2), up = rest.slice(0, n).sort((a, b) => a.L - b.L), down = rest.slice(n).sort((a, b) => b.L - a.L);
  return [g, ...up.map((q) => q.rgb), top.rgb, ...down.map((q) => q.rgb), g];
}
/** The same colors one way: from the ground to the strongest. */
function oneWay(m: Model, s: Swatch, look: string): RGB[] {
  if (look === "one") return [paper(s), ink(s)]; if (look === "black") return [at(s, Math.max(s.L, 0.72)), black(s)];
  const l = lead(m, 5).sort((a, b) => a.L - b.L).map((q) => q.rgb); return look === "glow" ? [black(s), ...l] : [paper(s), ...l.reverse()];
}
/** The colors of flat shapes: the ground first. */
const setOf = (m: Model, s: Swatch, look: string): RGB[] => look === "one" ? [paper(s), at(s, 0.84, 0.7), at(s, 0.66), ink(s)] : look === "black" ? [black(s), at(s, 0.36, 0.8), at(s, 0.6), at(s, 0.84)] : [look === "glow" ? black(s) : paper(s), ...lead(m, 6).map((q) => q.rgb)];
const SHAPES: [string, string][] = [["swirl", "Swirl"], ["rings", "Rings"], ["folds", "Folds"], ["liquid", "Liquid"], ["hills", "Hills"], ["tiles", "Tiles"], ["dusk", "Dusk"], ["orbs", "Balls"]];

/** Hills one behind another, each darker toward its foot, under a sun. */
function hills(l: RGB[], w: number, h: number, seed: number) {
  const s = seed % 9973, n = Math.min(6, Math.max(4, l.length - 1)), by = l.slice(1).sort((a, b) => toLab(...b)[0] - toLab(...a)[0]), sx = w * (0.28 + 0.44 * rnd(s, 1)), sy = h * 0.27, R = Math.min(w, h) * 0.17, hot = [...by].sort((a, b) => Math.hypot(...toLab(...b).slice(1)) - Math.hypot(...toLab(...a).slice(1)))[0];
  const ridge = Array.from({ length: n }, (_, i) => Float32Array.from({ length: Math.ceil(w) + 4 }, (_, x) => h * (0.36 + (i / n) * 0.56) - h * 0.2 * (fbm(((x - 2) / h) * (1.1 + i * 0.25) + i * 9, i * 3.7, s + i, 3) - 0.35)));
  const col = Array.from({ length: n }, (_, i) => by[Math.round((i / Math.max(1, n - 1)) * (by.length - 1))]), low = col.map((c, i) => (i < n - 1 && col[i + 1] !== c ? col[i + 1] : shade(c, -0.16))), sky = l[0], haze = toRgb(mixLab(toLab(...sky), toLab(...col[0]), 0.7)), glow = shade(hot, 0.12);
  return (X: number, Y: number, q: Spot) => { const x = clamp(Math.round(X) + 2, 0, w + 3) | 0; for (let i = n - 1; i >= 0; i--) { const e = Y - ridge[i][x]; if (e > 0) { q.a = col[i]; q.b = low[i]; q.t = clamp(e / (h * 0.24)) ** 1.3; return; } } const r = Math.hypot(X - sx, Y - sy); if (r < R) { q.a = glow; q.b = hot; q.t = clamp((Y - sy + R) / (2 * R)); return; } q.a = sky; q.b = haze; q.t = clamp(Y / (h * 0.6)) ** 1.6 * 0.9; };
}
/** A page of quarter circles, discs, leaves and bars, each shaded from one side. */
function tiles(l: RGB[], w: number, h: number, seed: number) {
  const s = seed % 9973, cols = w > h * 1.3 ? 6 : 4, S = w / cols, n = l.length, dark = l.map((c) => shade(c, toLab(...c)[0] > 0.45 ? -0.2 : 0.16));
  const cell = (i: number, j: number) => { const a = (rnd(i, j, s) * n) | 0; let b = (rnd(i, j, s + 1) * (n - 1)) | 0; if (b >= a) b++; return { a, b: b % n, kind: (rnd(i, j, s + 2) * 6) | 0, turn: (rnd(i, j, s + 3) * 4) | 0 }; }, memo = new Map<number, ReturnType<typeof cell>>();
  return (X: number, Y: number, q: Spot) => {
    const i = Math.floor(X / S), j = Math.floor(Y / S), id = i * 512 + j; let c = memo.get(id); if (!c) memo.set(id, (c = cell(i, j))); let u = X / S - i, v = Y / S - j; for (let k = 0; k < c.turn; k++) [u, v] = [v, 1 - u];
    const in_ = c.kind === 0 ? Math.hypot(u, v) < 1 : c.kind === 1 ? Math.hypot(u - 0.5, v - 0.5) < 0.42 : c.kind === 2 ? Math.hypot(u, v) < 1 && Math.hypot(1 - u, 1 - v) < 1 : c.kind === 3 ? Math.hypot(u - 0.5, v) < 0.5 || Math.hypot(u - 0.5, v - 1) < 0.5 : c.kind === 4 ? fr(u * 2.5) < 0.5 : Math.hypot(u, v) < 1 && fr(Math.hypot(u, v) * 2.5) < 0.6;
    const k = in_ ? c.b : c.a; q.a = l[k]; q.b = dark[k]; q.t = clamp(in_ ? u * 0.55 + v * 0.45 : 0.25 * v);
  };
}
/** Balls with light on one side, some in front of others. */
function orbs(l: RGB[], w: number, h: number, seed: number) {
  const s = seed % 9973, D = Math.min(w, h), n = 9, b = Array.from({ length: n }, (_, i) => ({ x: w * (0.08 + 0.84 * rnd(i, 1, s)), y: h * (0.08 + 0.84 * rnd(i, 2, s)), r: D * (0.3 - 0.022 * i) * (0.75 + 0.5 * rnd(i, 3, s)), c: 1 + (i % (l.length - 1)) })), hi = l.map((c) => shade(c, 0.13)), lo = l.map((c, i) => (i ? toRgb(mixLab(toLab(...c), toLab(...l[0]), 0.86)) : c));
  return (X: number, Y: number, q: Spot) => { for (let i = n - 1; i >= 0; i--) { const o = b[i], u = (X - o.x) / o.r, v = (Y - o.y) / o.r; if (u * u + v * v < 1) { q.a = hi[o.c]; q.b = lo[o.c]; q.t = clamp(Math.hypot(u + 0.45, v + 0.5) / 1.5) ** 1.5; return; } } q.a = q.b = l[0]; q.t = 0; };
}
/** Shapes in one flat color each. A material brings its own shading. */
const plain = (f: (X: number, Y: number, q: Spot) => void) => (X: number, Y: number, q: Spot) => { f(X, Y, q); q.t = 0; };
/** A deep S. One side of it is tight and the other fades far out, and the two change places at each turn. */
function swirl(wide: number, seed: number): Tone {
  const h = 300, w = Math.round(h * wide), up = seed & 16 ? 1 : -1, ph = (((seed >>> 3) % 628) / 628 - 0.5) * 1.1, reach = 0.4 * Math.min(1.1, wide), sway = (v: number) => { const s = Math.sin(v * 6 - 0.1 + ph); return (up * s * 1.45) / Math.sqrt(1 + 1.1 * s * s); }, P = Array.from({ length: 180 }, (_, i) => { const v = -0.25 + (i / 179) * 1.5; return [wide / 2 + reach * sway(v), v]; });
  const T = toneOf(w, h, (a, v) => { const u = a * wide; let b = 99, j = 1; for (let i = 1; i < 179; i++) { const d = (u - P[i][0]) ** 2 + (v - P[i][1]) ** 2; if (d < b) { b = d; j = i; } } const [x, y] = P[j], side = (u - x) * (P[j + 1][1] - P[j - 1][1]) - (v - y) * (P[j + 1][0] - P[j - 1][0]) > 0 ? 1 : -1, q = Math.sqrt(b) / (0.15 + 0.42 * smooth(-0.7, 0.9, -side * sway(y))), t = 0.5 + side * 0.5 * clamp(q / (0.75 + 0.25 * q)); return [t, t]; });
  T.t = soften(T.t, w, h, 11); return T;
}
/** Sources that are one number at each place. */
function field(shape: string, wide: number, seed: number): Tone {
  if (shape === "folds") return cloth(seed, wide); if (shape === "swirl") return swirl(wide, seed);
  const s = seed % 9973, ph = ((seed >>> 3) % 628) / 100, h = 420, flip = seed & 16 ? 1 : -1, loop = shape !== "dusk";
  return { loop, ...toneOf(Math.round(h * wide), h, (a, v) => {
    const u = (a - 0.5) * wide; let t: number;
    if (shape === "rings") { const r = Math.hypot(u - flip * wide * 0.62, v - 1.12) + 0.05 * (fbm(u * 1.2 + 4, v * 1.2, s, 2) - 0.5); t = r * 6.5 + ph; }
    else if (shape === "liquid") { const p = fbm(u * 1.3 + 5, v * 1.3 + 5, s, 3), q = fbm(u * 1.3 + 9, v * 1.3 + 2, s + 7, 3); t = fbm(u * 1.1 + 2.6 * p, v * 1.1 + 2.6 * q, s + 3, 3) * 2.6 + ph * 0.16; }
    else t = clamp(1.04 - v * 0.98 - 0.42 * (fbm(u * 1.4 + 3, v * 0.6, s, 2) - 0.5) - 0.16 * Math.cos(u * 2.4 + ph)); // dusk
    return [loop ? t : clamp(t), t];
  }) };
}
export const shapes: Study = {
  id: "shapes", name: "Shapes", w: 1600, h: 1200, wears: MADE,
  says: "Drawn from the colors alone, with nothing of the picture in it. Draw again for another.",
  dims: (_, o) => pageOf(o, 1600, 1200),
  opts: [{ id: "shape", name: "Shape", items: SHAPES }, { id: "screen", name: "Printed in", or: "film", items: [["film", "Film grain"], ["smooth", "Smooth"], ...SCREENS] }, { id: "inks", name: "Inks", items: LOOKS }, COLOR, SIZE, FORMAT],
  pal: (m, o) => { const s = keyOf(m, o), look = chose(o, "inks", "glow"), shape = chose(o, "shape", "swirl"); if (shape === "hills" || shape === "tiles") return setOf(m, s, look); return steps(shape === "folds" || shape === "dusk" ? oneWay(m, s, look) : round(m, s, look), 14); },
  draw(c, m, o) {
    const z = shapes.dims!(m, o), s = keyOf(m, o), look = chose(o, "inks", "glow"), shape = chose(o, "shape", "swirl"), screen = o.tex ? "smooth" : (chose(o, "screen", "film") as Screen), k = o.w / z.w, cell = cellOf(o) * (screen === "waves" ? 0.8 : 1), flat = shape === "hills" ? hills : shape === "tiles" ? tiles : shape === "orbs" ? orbs : undefined, l = setOf(m, s, look);
    if (flat) print(c, 0, 0, o.w, o.h, { tone: toneOf(2, 2, () => [0, 0]), screen, inks: [l[0], l[0]], cell, k, paint: o.tex && shape !== "orbs" ? plain(flat(l, z.w, z.h, o.seed)) : flat(l, z.w, z.h, o.seed) });
    else print(c, 0, 0, o.w, o.h, { tone: field(shape, z.w / z.h, o.seed), screen, inks: shape === "folds" || shape === "dusk" ? oneWay(m, s, look) : round(m, s, look), cell, k });
    return `${SHAPES.find(([q]) => q === shape)![1]} in ${look === "one" || look === "black" ? nm(s) : "the picture's colors"}.`;
  },
};

/** Color rows at the foot of a strip: a name and a code on each. */
function codes(c: Parameters<Study["draw"]>[0], l: Swatch[], x: number, y: number, w: number, h: number, u: number) {
  const rh = h / l.length; l.forEach((s, i) => { const Y = y + i * rh, on = inkOn(s.rgb); c.fillStyle = css(s.rgb); c.fillRect(x, Math.floor(Y), w, Math.ceil(rh) + 1); text(c, cap(nm(s)), x + 26 * u, Y + rh / 2 + 7 * u, 21 * u, on, { bold: true, max: w - 160 * u }); text(c, s.hex, x + w - 26 * u, Y + rh / 2 + 7 * u, 20 * u, on, { align: "right", a: 0.85 }); });
}
/** From the ground to the color furthest from it in lightness, one near step at a time, and back. No step crosses the whole range, so no gray appears. */
const there = (g: Swatch, l: Swatch[]) => { const s = [...l].sort((a, b) => a.L - b.L), i = s.indexOf(g), up = s.slice(i + 1), down = s.slice(0, i).reverse(), [far, near] = up.length >= down.length ? [up, down] : [down, up], trip = (q: Swatch[]) => [...q, ...q.slice(0, -1).reverse(), g]; return [g, ...trip(far), ...(near.length ? trip(near) : [])]; };
const FINISH: [Screen, string][] = [["smooth", "Smooth"], ["grain", "Grain"], ["dither", "Dither"], ["dots", "Halftone"], ["pixels", "Pixels"]];
export const ribbon: Study = {
  id: "ribbon", ...STRIP, name: "Ribbon", own: true, strips: () => 5,
  says: "One ribbon of the picture's colors across five strips, with a different finish on each. Post them as a set and ask which one to keep.",
  opts: [{ id: "shape", name: "Shape", items: [["wave", "Wave"], ["arc", "Arc"], ["slope", "Slope"], ["melt", "Melt"]] }, { id: "screen", name: "Finish", items: [["each", "One of each"], ...FINISH] }, SIZE, { id: "words", name: "Words", plain: true, items: [["on", "Names and codes"], ["off", "None"]] }],
  draw(c, m, o) {
    const { w, h, seed } = o, sw = w / 5, u = sw / STRIP.w, words = chose(o, "words", "on") === "on", foot = words ? 480 * u : 0, H = h - foot, shape = chose(o, "shape", "wave"), one = chose(o, "screen", "each"), ph = ((seed >>> 3) % 628) / 100, s = seed % 9973;
    const l = lead(m, 5).sort((a, b) => b.L - a.L), dark = l.at(-1)!, pale = l[0], hot = keys(m)[0], grounds = [dark, pale, hot, l[Math.min(1, l.length - 1)], dark];
    const mid = (x: number) => (shape === "arc" ? 0.8 - 0.42 * Math.sin(x * 3.1416) : shape === "slope" ? 0.84 - 0.5 * x : 0.55 + 0.17 * Math.sin(x * 6.6 + ph)), wide = shape === "slope" ? 0.62 : 0.46;
    for (let i = 0; i < 5; i++) {
      const g = grounds[i], x0 = Math.round(i * sw), x1 = Math.round((i + 1) * sw), inks = there(g, l).map((q) => q.rgb);
      const tone = toneOf(186, 400, (a, b) => { const x = (i + a) / 5, bend = shape === "melt" ? (fbm(x * 3.2, b * 1.7, s, 3) - 0.5) * 1.1 : 0, t = clamp((b + bend - mid(x)) / wide + 0.5); return [t, t]; });
      const screen = one === "each" ? FINISH[i][0] : (one as Screen); print(c, x0, 0, x1 - x0, H, { tone, screen, inks, cell: cellOf(o) * 0.9, k: u });
    }
    if (words) for (let i = 0; i < 5; i++) { const x0 = Math.round(i * sw), g = grounds[i]; text(c, FINISH.find(([q]) => q === (one === "each" ? FINISH[i][0] : one))![1], x0 + 24 * u, 78 * u, 58 * u, inkOn(g.rgb), { bold: true, max: sw - 48 * u }); codes(c, l, x0, H, Math.round((i + 1) * sw) - x0, foot, u); }
    return `${l.length} colors in one ribbon, ${one === "each" ? "five finishes" : "one finish"}.`;
  },
};
