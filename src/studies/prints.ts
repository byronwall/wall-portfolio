import { apart, type Model, type Swatch } from "../analyze.ts";
import { clamp, css, hex, inkOn, lch, lerp, mixLab, toRgb, type RGB } from "../color.ts";
import { fbm, noise, smooth } from "../kit.ts";
import { print, SCREENS, toneOf, toneOfPicture, type Screen, type Tone } from "../screen.ts";
import { cap, chose, lead, nm, STRIP, text, type Opt, type Opts, type Study } from "../study.ts";

// Pictures to post, made from the colors of a picture. Each is a source, a screen and a few inks, through `print` in ../screen.ts.

/** Up to four colors that could carry a print by themselves: vivid, and unlike each other. */
function keys(m: Model): Swatch[] {
  const l = [...m.pal].sort((a, b) => b.C * b.share ** 0.2 - a.C * a.share ** 0.2), o: Swatch[] = [];
  for (const s of l) if (o.length < 4 && o.every((q) => apart(q.lab, s.lab) > 0.09)) o.push(s);
  return o;
}
const keyOf = (m: Model, o: Opts) => { const l = keys(m); return l[(+chose(o, "color", "1") - 1) % l.length]; };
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
const cellOf = (o: Opts, or = "m") => CELL[chose(o, "size", or)];
const named = (m: Model, how: string, s: Swatch) => (how === "own" ? "its own colors" : how === "tones" ? "four tones" : how === "two" ? `${nm(s)} and ${nm(other(m, s))}` : how === "color" ? `black on ${nm(s)}` : `${nm(s)} ink`);

export const halftone: Study = {
  id: "halftone", shows: true, still: true, name: "Halftone", w: 1600, h: 1600,
  says: "Your picture as a print: one screen, and inks taken from its own colors.",
  dims: (m) => { const k = 1600 / Math.max(m.w, m.h); return { w: Math.max(200, m.w * k), h: Math.max(200, m.h * k) }; },
  opts: [{ id: "screen", name: "Screen", items: SCREENS }, { id: "inks", name: "Inks", items: INKS }, COLOR, SIZE],
  draw(c, m, o) {
    const z = halftone.dims!(m, o), s = keyOf(m, o), how = chose(o, "inks", "paper"), screen = chose(o, "screen", "dots") as Screen;
    print(c, 0, 0, o.w, o.h, { tone: toneOfPicture(m), screen, inks: inksFor(m, s, how), cell: cellOf(o), k: o.w / z.w, own: how === "own" ? m : undefined });
    return `${SCREENS.find(([q]) => q === screen)![1]} in ${named(m, how, s)}.`;
  },
};

/** Cloth lit from one side. The height bends the lines, the slope shades them. */
function cloth(seed: number): Tone {
  const w = 480, h = 300, s = seed % 9973, ang = 0.5 + ((seed >>> 4) % 100) / 160, ca = Math.cos(ang), sa = Math.sin(ang), z = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / h, v = y / h, a = u * sa + v * ca, b = u * ca - v * sa, q = fbm(b * 0.9 + 3, a * 1.6 + 7, s, 3), r = 1 - Math.abs(2 * noise(a * 3.1 + q * 3.4, b * 0.75 + q * 1.2, s + 40) - 1); z[y * w + x] = 0.62 * r * r + 0.5 * q; }
  const g = (x: number, y: number) => z[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)];
  return toneOf(w, h, (u, v) => { const x = (u * w) | 0, y = (v * h) | 0, dx = g(x + 2, y) - g(x - 2, y), dy = g(x, y + 2) - g(x, y - 2); return [clamp(0.46 + (dx * 5.2 + dy * 7.4) + (0.55 - g(x, y)) * 0.5, 0.05, 0.97), g(x, y) * 1.6]; });
}
export const folds: Study = {
  id: "folds", name: "Folds", w: 1600, h: 1000,
  says: "Cloth that was never in the picture, printed in its colors. Draw again for new folds.",
  opts: [{ id: "screen", name: "Screen", or: "waves", items: SCREENS }, { id: "inks", name: "Inks", or: "paper", items: INKS.filter(([q]) => q !== "own") }, COLOR, SIZE],
  draw(c, m, o) {
    const s = keyOf(m, o), how = chose(o, "inks", "paper"), k = o.w / 1600, screen = chose(o, "screen", "waves") as Screen;
    print(c, 0, 0, o.w, o.h, { tone: cloth(o.seed), screen, inks: inksFor(m, s, how), cell: cellOf(o) * (screen === "waves" ? 0.8 : 1), k });
    return `Folds in ${named(m, how, s)}.`;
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
