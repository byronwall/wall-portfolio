import { apart, type Model, type Swatch } from "../analyze.ts";
import { clamp, css, hex, inkOn, lch, lerp, mixLab, shade, toLab, toRgb, type RGB } from "../color.ts";
import { fbm, noise, smooth } from "../kit.ts";
import type { Ctx } from "../paint.ts";
import { print, readTone, SCREENS, soften, toneOf, toneOfPicture, type Screen, type Spot, type Tone } from "../screen.ts";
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
/** The color most unlike this one, for a second ink. */
const other = (m: Model, s: Swatch) => m.pal.reduce((b, q) => { const v = (x: Swatch) => (x === s ? -1 : apart(x.lab, s.lab) * (x.share + 0.01) ** 0.12); return v(q) > v(b) ? q : b; }, m.pal[0]);
type Inks = "paper" | "color" | "two" | "tones" | "own";
const INKS: [Inks, string][] = [["paper", "Ink on paper"], ["color", "Black on color"], ["two", "Two colors"], ["tones", "Four tones"], ["own", "Own colors"]];
/** The inks for a look, lightest part of the picture first. */
function inksFor(m: Model, s: Swatch, how: string): RGB[] {
  if (how === "color") return [at(s, Math.max(s.L, 0.72)), black(s)];
  if (how === "two") { const q = other(m, s), [a, b] = q.L > s.L ? [q, s] : [s, q]; return [at(a, Math.max(a.L, 0.8)), at(b, Math.min(b.L, 0.42))]; }
  if (how === "tones") { const l = lead(m, 5).sort((a, b) => b.L - a.L).map((q) => q.rgb); return [paper(s), ...(l.length > 2 ? [l[1], l[Math.floor(l.length * 0.6)]] : [at(s, 0.7)]), black(s)]; }
  return [paper(s), how === "own" ? black(s) : ink(s)];
}
const COLOR: Opt = { id: "color", name: "Color", items: [["1", "First"], ["2", "Second"], ["3", "Third"], ["4", "Fourth"]] };
const SIZE: Opt = { id: "size", name: "Size", plain: true, or: "m", items: [["s", "Fine"], ["m", "Medium"], ["l", "Large"]] };
const CELL: Record<string, number> = { s: 8, m: 12.5, l: 24 };
const cellOf = (o: Pick5, or = "m") => CELL[chose(o, "size", or)];
const named = (m: Model, how: string, s: Swatch) => (how === "own" ? "its own colors" : how === "tones" ? "four tones" : how === "two" ? `${nm(s)} and ${nm(other(m, s))}` : how === "color" ? `black on ${nm(s)}` : `${nm(s)} ink`);

/** How the page is cut. X shows a wide, square or tall picture whole. */
const FORMAT: Opt = { id: "cut", name: "Format", plain: true, items: [["whole", "Whole"], ["wide", "Wide"], ["square", "Square"], ["tall", "Tall"]] };
const PAGE: Record<string, [number, number]> = { wide: [1600, 900], square: [1350, 1350], tall: [1200, 1500] };
const pageOf = (o: Pick5, w: number, h: number) => { const [a, b] = PAGE[chose(o, "cut", "whole")] ?? [w, h]; return { w: a, h: b }; };
/** The part of the picture a page shows, 0-1, from its middle. */
const windowOf = (m: Model, w: number, h: number) => { const k = Math.min(m.w / w, m.h / h), u = (w * k) / m.w, v = (h * k) / m.h; return { x: (1 - u) / 2, y: (1 - v) / 2, u, v }; };
const steps = (l: RGB[], n: number): RGB[] => { const q = l.map((c) => toLab(...c)); return Array.from({ length: n }, (_, i) => { const p = (i / (n - 1)) * (l.length - 1), j = Math.min(l.length - 2, p | 0); return toRgb(mixLab(q[j], q[j + 1], p - j)); }); };
const TONES = 5;

/** The picture as a few flat shapes with smooth edges, for a material to be laid on. */
function flats(c: Ctx, m: Model, how: string, inks: RGB[], w: number, h: number) {
  const z = windowOf(m, w, h), W = Math.round(w), H = Math.round(h), im = c.createImageData(W, H), d = im.data;
  if (how !== "own") { const T = toneOfPicture(m), l = steps(inks, TONES); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const q = l[Math.round(readTone(T, T.t, z.x + ((x + 0.5) / W) * z.u, z.y + ((y + 0.5) / H) * z.v) * (TONES - 1))]; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; } c.putImageData(im, 0, 0); return; }
  // Each color as a soft mask; the strongest one wins at each place.
  const l = lead(m, 9), to = m.pal.map((s) => l.reduce((b, q, i) => (apart(q.lab, s.lab) < apart(l[b].lab, s.lab) ? i : b), 0)), masks = l.map((_, i) => soften(Float32Array.from(m.map, (v) => (to[v] === i ? 1 : 0)), m.w, m.h, 1)), T = { w: m.w, h: m.h };
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const u = z.x + ((x + 0.5) / W) * z.u, v = z.y + ((y + 0.5) / H) * z.v; let b = 0, bv = -1; for (let j = 0; j < l.length; j++) { const q = readTone(T, masks[j], u, v); if (q > bv) { bv = q; b = j; } } const q = l[b].rgb; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; }
  c.putImageData(im, 0, 0);
}
const cropped = (T: Tone, z: { x: number; y: number; u: number; v: number }): Tone => { if (z.u > 0.999 && z.v > 0.999) return T; const w = Math.max(1, Math.round(T.w * z.u)), h = Math.max(1, Math.round(T.h * z.v)); return toneOf(w, h, (a, b) => { const x = z.x + a * z.u, y = z.y + b * z.v; return [readTone(T, T.t, x, y), readTone(T, T.hgt, x, y)]; }); };

/** What a print can be made of, best first. The other textures repeat a screen, bring colors of their own, or are too fine to see here. */
const MADE = "satin ribbed wood leaded cutpaper knit engrave crumple corduroy herringbone mosaic linocut felt wax impasto sunprint pebble marble spray crayon block brushed facet beads stone chevron scales terrazzo aquatint pile tied wiped card linen bloom glaze ikat canvas twill stipple woodblock granulate pencil dabs denim cross led".split(" ");
/** The ones that keep a picture readable. */
const SHOWN = "satin linocut cutpaper wood ribbed spray sunprint crumple facet stone felt wax crayon stipple aquatint tied wiped impasto block brushed marble bloom corduroy knit woodblock linen granulate pencil chevron card photocopy".split(" ");
export const halftone: Study = {
  id: "halftone", shows: true, still: true, name: "Your picture", w: 1600, h: 1600, wears: SHOWN,
  says: "Your picture as a print, or made of a material. The inks come from its own colors.",
  dims: (m, o) => { const k = 1600 / Math.max(m.w, m.h); return pageOf(o, Math.max(200, m.w * k), Math.max(200, m.h * k)); },
  opts: [{ id: "screen", name: "Printed in", items: SCREENS }, { id: "inks", name: "Inks", items: INKS }, COLOR, SIZE, FORMAT],
  pal: (m, o) => { const how = chose(o, "inks", "paper"); return how === "own" ? m.pal.map((s) => s.rgb) : steps(inksFor(m, keyOf(m, o), how), TONES); },
  draw(c, m, o) {
    const z = halftone.dims!(m, o), s = keyOf(m, o), how = chose(o, "inks", "paper"), screen = chose(o, "screen", "dots") as Screen, inks = inksFor(m, s, how);
    if (o.tex) { flats(c, m, how, inks, o.w, o.h); return `${cap(named(m, how, s))}, made of something else.`; }
    print(c, 0, 0, o.w, o.h, { tone: cropped(toneOfPicture(m), windowOf(m, z.w, z.h)), screen, inks, cell: cellOf(o), k: o.w / z.w, own: how === "own" ? m : undefined, part: windowOf(m, z.w, z.h) });
    return `${SCREENS.find(([q]) => q === screen)![1]} in ${named(m, how, s)}.`;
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
  const g = look === "glow" ? toRgb(lch(0.16, 0.02, s.H)) : paper(s), l = lead(m, 6).filter((q) => Math.abs(q.L - (look === "glow" ? 0.16 : 0.96)) > 0.12), top = [...l].sort((a, b) => b.L - a.L)[0]; if (!top) return [g, s.rgb, g];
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
/** Sources that are one number at each place. */
function field(shape: string, wide: number, seed: number): Tone {
  if (shape === "folds") return cloth(seed, wide);
  const s = seed % 9973, ph = ((seed >>> 3) % 628) / 100, h = 420, flip = seed & 16 ? 1 : -1;
  return toneOf(Math.round(h * wide), h, (a, v) => {
    const u = (a - 0.5) * wide; let t: number;
    if (shape === "swirl") { const y = v * 5.2 + ph * 0.25 - 0.6, x = flip * 0.27 * Math.sin(y) * Math.min(1.5, wide), k = Math.hypot(1, 0.27 * 5.2 * Math.cos(y) * 0.62); t = 0.5 + (u - x) / (0.86 + 0.16 * Math.sin(v * 3 + ph)) / k; }
    else if (shape === "rings") { const r = Math.hypot(u - flip * wide * 0.62, v - 1.12) + 0.05 * (fbm(u * 1.2 + 4, v * 1.2, s, 2) - 0.5); t = fr(r * 6.5 + ph); }
    else if (shape === "liquid") { const p = fbm(u * 1.3 + 5, v * 1.3 + 5, s, 3), q = fbm(u * 1.3 + 9, v * 1.3 + 2, s + 7, 3); t = fr(fbm(u * 1.1 + 2.6 * p, v * 1.1 + 2.6 * q, s + 3, 3) * 2.6 + ph * 0.16); }
    else t = clamp(1.04 - v * 0.98 - 0.42 * (fbm(u * 1.4 + 3, v * 0.6, s, 2) - 0.5) - 0.16 * Math.cos(u * 2.4 + ph)); // dusk
    return [clamp(t), t];
  });
}
export const shapes: Study = {
  id: "shapes", name: "Shapes", w: 1600, h: 1200, wears: MADE,
  says: "Drawn from the colors alone, with nothing of the picture in it. Draw again for another.",
  dims: (_, o) => pageOf(o, 1600, 1200),
  opts: [{ id: "shape", name: "Shape", items: SHAPES }, { id: "screen", name: "Printed in", or: "grain", items: [["smooth", "Smooth"], ...SCREENS] }, { id: "inks", name: "Inks", items: LOOKS }, COLOR, SIZE, FORMAT],
  pal: (m, o) => { const s = keyOf(m, o), look = chose(o, "inks", "glow"), shape = chose(o, "shape", "swirl"); if (shape === "hills" || shape === "tiles") return setOf(m, s, look); return steps(shape === "folds" || shape === "dusk" ? oneWay(m, s, look) : round(m, s, look), 14); },
  draw(c, m, o) {
    const z = shapes.dims!(m, o), s = keyOf(m, o), look = chose(o, "inks", "glow"), shape = chose(o, "shape", "swirl"), screen = o.tex ? "smooth" : (chose(o, "screen", "grain") as Screen), k = o.w / z.w, cell = cellOf(o) * (screen === "waves" ? 0.8 : 1), flat = shape === "hills" ? hills : shape === "tiles" ? tiles : shape === "orbs" ? orbs : undefined, l = setOf(m, s, look);
    if (flat) print(c, 0, 0, o.w, o.h, { tone: toneOf(2, 2, () => [0, 0]), screen, inks: [l[0], l[0]], cell, k, paint: o.tex && shape !== "orbs" ? plain(flat(l, z.w, z.h, o.seed)) : flat(l, z.w, z.h, o.seed) });
    else print(c, 0, 0, o.w, o.h, { tone: field(shape, z.w / z.h, o.seed), screen, inks: shape === "folds" || shape === "dusk" ? oneWay(m, s, look) : round(m, s, look), cell, k });
    return `${SHAPES.find(([q]) => q === shape)![1]} in ${look === "one" || look === "black" ? nm(s) : "the picture's colors"}.`;
  },
};

/** The colors of the picture from top to bottom, as a loaded brush would leave them. */
export const bands: Study = {
  id: "bands", name: "Painted bands", w: 1080, h: 1440,
  says: "The colors of the picture from top to bottom, pulled sideways in long dry strokes on paper.",
  opts: [{ id: "order", name: "Order", plain: true, items: [["place", "As in the picture"], ["light", "Dark to light"]] }, { id: "pull", name: "Strokes", plain: true, items: [["long", "Streaks"], ["cloud", "Clouds"]] }],
  draw(c, m, o) {
    const { w, h, seed } = o, k = w / 1080, s = seed % 9973, cloud = chose(o, "pull", "long") === "cloud", P = toRgb(lch(0.955, 0.022, 85)), N = 96;
    // One color for each level: the one that is most at home there, for its size. Then short runs join their neighbors.
    const rows = Array.from({ length: N }, (_, i) => {
      if (chose(o, "order", "place") === "light") return -1;
      const n = new Float64Array(m.pal.length), y0 = Math.floor((i / N) * m.h), y1 = Math.max(y0 + 1, Math.floor(((i + 1) / N) * m.h)); for (let y = y0; y < y1; y++) for (let x = 0; x < m.w; x++) n[m.map[y * m.w + x]]++;
      let b = 0, v = -1; m.pal.forEach((q) => { const p = (n[q.i] / ((y1 - y0) * m.w)) * (1 + 5 * q.C) / (q.share + 0.05) ** 0.6; if (p > v) { v = p; b = q.i; } }); return b;
    });
    if (rows[0] < 0) { const l = lead(m, 7).sort((a, b) => a.L - b.L), sum = l.reduce((t, q) => t + Math.sqrt(q.share), 0); let i = 0; l.forEach((q, j) => { const to = j === l.length - 1 ? N : Math.min(N, i + Math.max(3, Math.round((N * Math.sqrt(q.share)) / sum))); while (i < to) rows[i++] = q.i; }); }
    const runs: { c: number; n: number }[] = []; for (const r of rows) runs.at(-1)?.c === r ? runs.at(-1)!.n++ : runs.push({ c: r, n: 1 });
    while (runs.length > 1 && runs.some((r) => r.n < 5)) { const i = runs.reduce((b, r, j) => (r.n < runs[b].n ? j : b), 0), a = i ? i - 1 : 1; runs[a].n += runs[i].n; runs.splice(i, 1); for (let j = runs.length - 1; j; j--) if (runs[j].c === runs[j - 1].c) { runs[j - 1].n += runs[j].n; runs.splice(j, 1); } }
    const lab = runs.flatMap((r) => Array.from({ length: r.n }, () => m.pal[r.c].lab)), row = (v: number) => { const y = clamp(v, 0, 0.9999) * (N - 1), i = y | 0; return mixLab(lab[i], lab[Math.min(N - 1, i + 1)], y - i); };
    const im = c.createImageData(w, h), d = im.data, L = 92, T = 92, Rt = 1080 - 92, B = 1440 - 176;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const X = x / k, Y = y / k, tilt = Y + (X - 540) * 0.035, fine = noise(X * 0.0035, tilt * 0.42, s), mid = fbm(X * 0.0028 + 5, tilt * 0.045, s + 3, 3), big = cloud ? fbm(X * 0.0042, tilt * 0.011, s + 9, 4) : 0.5;
      const v = (tilt - T) / (B - T) + (fine - 0.5) * 0.07 + (mid - 0.5) * (cloud ? 0.12 : 0.1) + (big - 0.5) * 0.42, q = row(v), hair = noise(X * 0.012, tilt * 0.95, s + 5), grain = 0.96 + 0.06 * noise(X * 0.9, Y * 0.9, s + 6);
      const r = toRgb([clamp(q[0] + (hair - 0.5) * 0.09 + (fine - 0.5) * 0.07, 0.05, 0.99), q[1], q[2]]);
      // Paint runs out at the ends of the strokes, and thins where the brush was dry.
      const rag = (noise(3, tilt * 0.11, s + 11) - 0.5) * 15 + (noise(7, tilt * 0.6, s + 12) - 0.5) * 9, rag2 = (noise(3, tilt * 0.11, s + 13) - 0.5) * 17 + (noise(7, tilt * 0.6, s + 14) - 0.5) * 10, top = (noise(X * 0.012, 1, s + 15) - 0.5) * 12;
      const a = smooth(0, 2.4, Math.min(X - L - rag, Rt + rag2 - X, Y - T - top, B - top - Y)) * (1 - 0.55 * smooth(0.72, 0.92, noise(X * 0.006, tilt * 0.8, s + 8)) * smooth(0.45, 0.7, mid));
      for (let j = 0; j < 3; j++) d[i + j] = lerp(P[j], r[j], a) * grain; d[i + 3] = 255;
    }
    c.putImageData(im, 0, 0); return `${runs.length} bands of color, ${chose(o, "order", "place") === "light" ? "dark to light" : "in the order of the picture"}.`;
  },
};

const light = (c: RGB) => { const [r, g, b] = c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: RGB, b: RGB) => { const [p, q] = [light(a), light(b)].sort((x, y) => y - x); return (p + 0.05) / (q + 0.05); };
/** Color rows at the foot of a strip: a name and a code on each. */
function codes(c: Parameters<Study["draw"]>[0], l: Swatch[], x: number, y: number, w: number, h: number, u: number) {
  const rh = h / l.length; l.forEach((s, i) => { const Y = y + i * rh, on = inkOn(s.rgb); c.fillStyle = css(s.rgb); c.fillRect(x, Math.floor(Y), w, Math.ceil(rh) + 1); text(c, cap(nm(s)), x + 26 * u, Y + rh / 2 + 7 * u, 21 * u, on, { bold: true, max: w - 160 * u }); text(c, s.hex, x + w - 26 * u, Y + rh / 2 + 7 * u, 20 * u, on, { align: "right", a: 0.85 }); });
}
const FINISH: [Screen, string][] = [["smooth", "Smooth"], ["grain", "Grain"], ["dither", "Dither"], ["dots", "Halftone"], ["pixels", "Pixels"]];
export const ribbon: Study = {
  id: "ribbon", ...STRIP, name: "Ribbon", own: true, strips: () => 5,
  says: "One ribbon of the picture's colors across five strips, with a different finish on each. Post them as a set and ask which one to keep.",
  opts: [{ id: "shape", name: "Shape", items: [["wave", "Wave"], ["arc", "Arc"], ["slope", "Slope"], ["melt", "Melt"]] }, { id: "screen", name: "Finish", items: [["each", "One of each"], ...FINISH] }, SIZE, { id: "words", name: "Words", plain: true, items: [["on", "Names and codes"], ["off", "None"]] }],
  draw(c, m, o) {
    const { w, h, seed } = o, sw = w / 5, u = sw / STRIP.w, words = chose(o, "words", "on") === "on", foot = words ? 480 * u : 0, H = h - foot, shape = chose(o, "shape", "wave"), one = chose(o, "screen", "each"), ph = ((seed >>> 3) % 628) / 100, s = seed % 9973;
    const l = lead(m, 5).sort((a, b) => b.L - a.L), dark = l.at(-1)!, pale = l[0], hot = keys(m)[0], grounds = [dark, pale, hot, l[Math.min(1, l.length - 1)], dark];
    const mid = (x: number) => (shape === "arc" ? 0.8 - 0.42 * Math.sin(x * 3.1416) : shape === "slope" ? 0.84 - 0.5 * x : 0.55 + 0.17 * Math.sin(x * 6.6 + ph)), wide = shape === "slope" ? 0.62 : 0.54;
    for (let i = 0; i < 5; i++) {
      const g = grounds[i], x0 = Math.round(i * sw), x1 = Math.round((i + 1) * sw), seq = l.filter((q) => q !== g), inks = [g, ...(seq.length ? [...seq, ...(i % 2 ? [] : seq.slice(1, -1).reverse())] : [g]), g].map((q) => q.rgb);
      const tone = toneOf(186, 400, (a, b) => { const x = (i + a) / 5, bend = shape === "melt" ? (fbm(x * 3.2, b * 1.7, s, 3) - 0.5) * 1.1 : 0, t = clamp((b + bend - mid(x)) / wide + 0.5); return [t, t]; });
      const screen = one === "each" ? FINISH[i][0] : (one as Screen); print(c, x0, 0, x1 - x0, H, { tone, screen, inks, cell: cellOf(o) * 0.9, k: u });
    }
    if (words) for (let i = 0; i < 5; i++) { const x0 = Math.round(i * sw), g = grounds[i]; text(c, FINISH.find(([q]) => q === (one === "each" ? FINISH[i][0] : one))![1], x0 + 24 * u, 78 * u, 58 * u, inkOn(g.rgb), { bold: true, max: sw - 48 * u }); codes(c, l, x0, H, Math.round((i + 1) * sw) - x0, foot, u); }
    return `${l.length} colors in one ribbon, ${one === "each" ? "five finishes" : "one finish"}.`;
  },
};

export const pair: Study = {
  id: "duet", ...STRIP, name: "Color pair", own: true, shows: true, still: true, strips: () => 5,
  says: "Two colors of the picture with their codes and contrast, the picture printed in only those two, and a ramp from one to the other.",
  opts: [COLOR, { id: "screen", name: "Screen", items: [["each", "One of each"], ...SCREENS] }, SIZE],
  draw(c, m, o) {
    const { w, h } = o, sw = w / 5, u = sw / STRIP.w, a = keyOf(m, o), b = other(m, a), ratio = contrast(a.rgb, b.rgb), one = chose(o, "screen", "each"), [hi, lo] = a.L > b.L ? [a, b] : [b, a], three: Screen[] = one === "each" ? ["dots", "waves", "dither"] : [one, one, one] as Screen[];
    // The first strip is the two colors, each named in the other.
    [a, b].forEach((s, i) => { const on = i ? a : b, q = ratio > 2.2 ? on.rgb : inkOn(s.rgb); c.save(); c.translate(0, (i * h) / 2); c.fillStyle = css(s.rgb); c.fillRect(0, 0, Math.ceil(sw), Math.ceil(h / 2) + 1); text(c, `${ratio.toFixed(2)}:1`, 40 * u, 74 * u, 30 * u, q, { bold: true }); c.translate(0, h / 2); c.rotate(-Math.PI / 2); text(c, cap(nm(s)), 44 * u, 142 * u, 92 * u, q, { bold: true, max: h / 2 - 180 * u }); text(c, s.hex.toUpperCase(), 48 * u, 206 * u, 42 * u, q); c.restore(); });
    // One picture runs across the next three, cut where the two colors are most at home.
    const T = toneOfPicture(m), W3 = 3 * sw, cut = Math.min(T.w, T.h * (W3 / h)), ch = Math.min(T.h, cut / (W3 / h)), cx = clamp((a.x * a.share + b.x * b.share) / (a.share + b.share) * T.w - cut / 2, 0, T.w - cut), y0 = clamp(((a.y + b.y) / 2) * T.h - ch / 2, 0, T.h - ch);
    three.forEach((screen, i) => { const g = Math.max(1, Math.round(cut / 3)), gh = Math.max(1, Math.round(ch)), pick = (z: Float32Array, p: number, v: number) => z[clamp((y0 + v * ch) | 0, 0, T.h - 1) * T.w + clamp((cx + ((i + p) * cut) / 3) | 0, 0, T.w - 1)]; const x0 = Math.round((i + 1) * sw); print(c, x0, 0, Math.round((i + 2) * sw) - x0, h, { tone: toneOf(g, gh, (p, v) => [pick(T.t, p, v), pick(T.hgt, p, v)]), screen, inks: [hi.rgb, lo.rgb], cell: cellOf(o), k: u }); });
    const n = 11, X = Math.round(4 * sw), ramp = Array.from({ length: n }, (_, i) => toRgb(mixLab(hi.lab, lo.lab, i / (n - 1)))); ramp.forEach((q, i) => { c.fillStyle = css(q); c.fillRect(X, Math.floor((i * h) / n), w - X, Math.ceil(h / n) + 1); text(c, hex(q).toUpperCase(), X + 40 * u, ((i + 1) * h) / n - 34 * u, 32 * u, inkOn(q), { bold: true }); });
    return `${cap(nm(a))} and ${nm(b)}, at a contrast of ${ratio.toFixed(2)} to 1.`;
  },
};
