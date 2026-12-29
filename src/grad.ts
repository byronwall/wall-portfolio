import type { Model } from "./analyze.ts";
import { chroma, clamp, dist, hex, lerp, mixLab, toLab, toRgb, type Lab, type RGB } from "./color.ts";
import { rng } from "./kit.ts";
import { smoothGradient } from "./smooth.js";
import { at as pixel } from "./study.ts";

/** A gradient taken from a picture: a line across it, and the few colors that rebuild what the line crosses. */
export type Stop = { c: RGB; at: number }; // at: 0-100, whole numbers
export type Line = [number, number, number, number]; // x0 y0 x1 y1, 0-1 of the picture
export const SHAPES = [["straight", "Straight"], ["round", "Round"], ["waves", "Waves"], ["folds", "Folds"], ["edge", "Edge"], ["silk", "Silk"], ["horizon", "Horizon"], ["petals", "Petals"], ["ring", "Ring"], ["tubes", "Tubes"], ["strands", "Strands"], ["glass", "Glass"]] as [string, string][];
/** The shapes drawn by smooth.js: one main form, from the darkest stop to the lightest. */
export const SMOOTH = ["edge", "silk", "horizon", "petals", "ring", "tubes", "strands", "glass"];
export const isSmooth = (g: { shape: string }) => SMOOTH.includes(g.shape);
export type Grad = { line: Line; stops: Stop[]; angle: number; shape: string; bend: number; grain: number; phase: number };
export const hexRgb = (s: string): RGB => [0, 2, 4].map((i) => parseInt(s.replace("#", "").slice(i, i + 2), 16)) as RGB;

/** What the line crosses. Each sample is the average of a small patch, so one stray pixel is not a color. */
function along(m: Model, [x0, y0, x1, y1]: Line, n: number): Lab[] {
  const w = m.px?.w ?? m.w, h = m.px?.h ?? m.h, r = Math.min(w, h) * 0.008;
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1), s: Lab = [0, 0, 0]; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) toLab(...pixel(m, lerp(x0, x1, t) * (w - 1) + j * r, lerp(y0, y1, t) * (h - 1) + k * r)).forEach((v, q) => (s[q] += v / 9)); return s; });
}
const soften = (l: Lab[], R: number) => l.map((_, i) => { const s: Lab = [0, 0, 0]; let t = 0; for (let j = -R; j <= R; j++) { const q = l[clamp(i + j, 0, l.length - 1)], k = 1 - Math.abs(j) / (R + 1); q.forEach((v, e) => (s[e] += v * k)); t += k; } return s.map((v) => v / t) as Lab; });
/** Both ends, then a stop wherever the gradient so far is furthest from the picture. */
function fit(l: Lab[], n: number): Stop[] {
  const N = l.length - 1, on = [0, N];
  while (on.length < n) { let b = -1, e = 0.012; for (let i = 1; i < N; i++) { const k = on.findIndex((v) => v > i), p = on[k - 1], q = on[k]; if (Math.min(i - p, q - i) < N * 0.05) continue; const d = dist(l[i], mixLab(l[p], l[q], (i - p) / (q - p))); if (d > e) { e = d; b = i; } } if (b < 0) break; on.push(b); on.sort((x, y) => x - y); }
  return on.map((i) => ({ c: toRgb(l[i]).map(Math.round) as RGB, at: Math.round((i / N) * 100) }));
}
export const stopsOn = (m: Model, line: Line, n: number) => fit(soften(along(m, line, 101), 4), n);
/** Clear, unlike colors on the line, for a form that shows few of them. Dull middle tones come last. */
export function clearOn(m: Model, line: Line, n: number): Stop[] {
  const l = soften(along(m, line, 101), 1), worth = l.map((q) => 0.25 + 4 * chroma(q) + (q[0] < 0.3 ? 0.4 : q[0] > 0.9 ? 0.3 : 0)), on = [worth.indexOf(Math.max(...worth))];
  while (on.length < n) { let b = -1, e = 0.035; l.forEach((q, i) => { if (on.some((j) => Math.abs(i - j) < 4)) return; const d = Math.min(...on.map((j) => dist(q, l[j]))) * worth[i]; if (d > e) { e = d; b = i; } }); if (b < 0) break; on.push(b); }
  if (on.length < 2) return stopsOn(m, line, n); return on.sort((a, b) => a - b).map((i) => ({ c: toRgb(l[i]).map(Math.round) as RGB, at: i }));
}
/** The direction of the line on the picture, as CSS counts it: 0 is up, 90 is right. */
export const angleOf = (m: Model, [x0, y0, x1, y1]: Line) => { const dx = (x1 - x0) * m.w, dy = (y1 - y0) * m.h; return Math.hypot(dx, dy) < 1e-6 ? 180 : (Math.round((Math.atan2(dx, -dy) * 180) / Math.PI) + 360) % 360; };

const found = new WeakMap<Model, Map<number, Line[]>>();
/** Five lines that cross a lot of color without much back and forth, and differ from each other. */
export function lines(m: Model, seed: number): Line[] {
  const had = found.get(m) ?? new Map<number, Line[]>(); found.set(m, had); if (had.has(seed)) return had.get(seed)!;
  const r = rng(seed + 11), short = Math.min(m.w, m.h), rnd = () => Math.round((0.04 + 0.92 * r()) * 1000) / 1000, L: { line: Line; l: Lab[]; v: number }[] = [];
  const loud = [...m.pal].sort((a, b) => b.C - a.C)[0], big = m.blobs.find((b) => b.c === loud.i), hot: number[] = []; if (big && loud.C > 0.08) m.map.forEach((v, i) => { const x = i % m.w, y = (i / m.w) | 0; if (v === loud.i && x >= big.x0 && x <= big.x1 && y >= big.y0 && y <= big.y1) hot.push(i); });
  while (L.length < 120) { let line: Line = [rnd(), rnd(), rnd(), rnd()]; for (let k = 0; k < 20 && Math.hypot((line[2] - line[0]) * m.w, (line[3] - line[1]) * m.h) < short * 0.55; k++) line = [rnd(), rnd(), rnd(), rnd()];
    // Every third line starts on a bright color, so a small one is not missed.
    if (hot.length && L.length % 3 === 0) { const i = hot[(r() * hot.length) | 0]; for (let k = 0; k < 20; k++) { line = [((i % m.w) + 0.5) / m.w, (((i / m.w) | 0) + 0.5) / m.h, rnd(), rnd()]; if (Math.hypot((line[2] - line[0]) * m.w, (line[3] - line[1]) * m.h) > short * 0.55) break; } }
    const l = soften(along(m, line, 31), 2), s = fit(l, 5).map((q) => toLab(...q.c)), way = (q: Lab[]) => q.slice(1).reduce((t, p, i) => t + dist(p, q[i]), 0), far = Math.max(...s.flatMap((a) => s.map((b) => dist(a, b)))), C = (l.reduce((t, q) => t + chroma(q), 0) / l.length) * 0.5 + Math.max(...l.map(chroma)) * 0.5; L.push({ line, l, v: ((far + 0.02) * (0.25 + 4 * C)) / (1 + 1.4 * Math.max(0, way(l) - far)) }); }
  const o = [L.reduce((a, b) => (b.v > a.v ? b : a))], gap = (a: Lab[], b: Lab[]) => Math.min(...[b, [...b].reverse()].map((q) => a.reduce((t, p, i) => t + dist(p, q[i]), 0) / a.length));
  while (o.length < 5) o.push(L.filter((q) => !o.includes(q)).map((q) => ({ q, s: q.v * Math.min(...o.map((p) => gap(p.l, q.l))) })).reduce((a, b) => (b.s > a.s ? b : a)).q);
  const out = o.map((q) => q.line); had.set(seed, out); return out;
}

// Edits travel in the study's own settings, and so in a link: "120-80-900-940" and "364e50:0~bd5d4f:42".
export const packLine = (l: Line) => l.map((v) => Math.round(clamp(v) * 1000)).join("-");
export const packStops = (s: Stop[]) => s.map((q) => `${hex(q.c).slice(1)}:${q.at}`).join("~");
/** Settings beyond the listed options, with what each may hold. */
export const FREE: Record<string, RegExp> = { line: /^\d{1,4}(-\d{1,4}){3}$/, stops: /^[0-9a-f]{6}:\d{1,3}(~[0-9a-f]{6}:\d{1,3}){1,11}$/, a: /^\d{1,3}$/, bend: /^\d{1,3}$/, ph: /^\d{1,3}$/, grain: /^\d{1,3}$/ };
/** The gradient the settings describe. Anything not set comes from the picture. */
export function gradOf(m: Model, set: Record<string, string> | undefined, seed: number, k = 0): Grad {
  const s = set ?? {}, shape = s.shape ?? "edge", line = s.line ? (s.line.split("-").map((v) => +v / 1000) as Line) : lines(m, seed)[k], num = (id: string, or: number, top = 100) => (s[id] ? clamp(+s[id], 0, top) : or);
  const stops = s.stops ? s.stops.split("~").map((q) => { const [c, a] = q.split(":"); return { c: hexRgb(c), at: clamp(+a, 0, 100) }; }).sort((a, b) => a.at - b.at) : (SMOOTH.includes(shape) ? clearOn : stopsOn)(m, line, +(s.n ?? 5));
  return { line, stops, angle: num("a", angleOf(m, line), 359), shape, bend: num("bend", 50), grain: num("grain", 25), phase: num("ph", Math.round((((seed + k * 131) % 997) / 997) * 100)) / 100 };
}
/** The color at 0-100. */
export function colorAt(stops: Stop[], v: number): RGB { const j = stops.findIndex((s) => s.at >= v); if (j <= 0) return stops[j < 0 ? stops.length - 1 : 0].c; const a = stops[j - 1], b = stops[j]; return b.at === a.at ? b.c : toRgb(mixLab(toLab(...a.c), toLab(...b.c), (v - a.at) / (b.at - a.at))); }

const T = Math.PI * 2;
/** How far along the gradient a point is, 0-1. The JavaScript export has the same lines; pnpm check:draw compares the two. */
function placer(g: Grad, w: number, h: number) {
  const a = (g.angle * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), len = Math.abs(w * s) + Math.abs(h * c), b = g.bend / 100, f = g.phase, cx = g.line[0] * w, cy = g.line[1] * h, R = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)), D = Math.max(w, h);
  return (x: number, y: number) => {
    if (g.shape === "round") return Math.hypot(x - cx, y - cy) / R;
    const X = x - w / 2, Y = y - h / 2, p = (X * s - Y * c) / len + 0.5, q = (X * c + Y * s) / D;
    if (g.shape === "waves") return p + b * 0.4 * (Math.sin(T * (q * 0.9 + f)) + 0.45 * Math.sin(T * (q * 2.1 + p * 0.7 + f * 1.7)));
    if (g.shape === "folds") { const k = p * 1.7 + b * 1.1 * (Math.sin(T * (q * 0.8 + p * 0.35 + f)) + 0.5 * Math.sin(T * (q * 1.7 - p * 0.6 + f * 2.3))); return 1 - Math.abs((((k % 2) + 2) % 2) - 1); }
    return p;
  };
}
const N = 1024;
const smoothOf = (g: Grad) => ({ shape: g.shape, angle: g.angle, bend: g.bend / 100, grain: g.grain / 100, phase: g.phase, stops: g.stops.map((s): [string, number] => [hex(s.c), s.at]) });
/** Fills RGBA pixels with the gradient. */
export function paint(d: Uint8ClampedArray, w: number, h: number, g: Grad) {
  if (isSmooth(g)) return smoothGradient(d, w, h, smoothOf(g));
  const lut = new Uint8ClampedArray(N * 3); for (let i = 0; i < N; i++) lut.set(colorAt(g.stops, (i / (N - 1)) * 100).map(Math.round), i * 3);
  const t = placer(g, w, h), n = (g.grain / 100) * 0.16;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { let e = Math.imul(x, 374761393) + Math.imul(y, 668265263); e = Math.imul(e ^ (e >>> 13), 1274126177); const v = t(x + 0.5, y + 0.5) + (((e ^ (e >>> 16)) >>> 0) / 4294967296 - 0.5) * n, k = Math.round((v < 0 ? 0 : v > 1 ? 1 : v) * (N - 1)) * 3; d[i] = lut[k]; d[i + 1] = lut[k + 1]; d[i + 2] = lut[k + 2]; d[i + 3] = 255; }
}

const list = (g: Grad, sep = ", ") => g.stops.map((s) => `${hex(s.c)} ${s.at}%`).join(sep);
export const bent = (g: Grad) => g.shape === "waves" || g.shape === "folds" || isSmooth(g);
/** The CSS value. A bent gradient gives its straight version. */
export const cssOf = (g: Grad) => (g.shape === "round" ? `radial-gradient(in oklab circle farthest-corner at ${Math.round(g.line[0] * 100)}% ${Math.round(g.line[1] * 100)}%, ${list(g)})` : `linear-gradient(in oklab ${g.angle}deg, ${list(g)})`);
export function svgOf(g: Grad, w = 1600, h = 900) {
  // SVG mixes in sRGB, so extra stops between the real ones keep the same colors.
  const all = g.stops.flatMap((s, i) => { const q = g.stops[i + 1]; return q && q.at > s.at ? [0, 0.25, 0.5, 0.75].map((t) => s.at + (q.at - s.at) * t) : [s.at]; }), tags = all.map((v) => `    <stop offset="${+v.toFixed(2)}%" stop-color="${hex(colorAt(g.stops, v))}"/>`).join("\n");
  const a = (g.angle * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), L = (Math.abs(w * s) + Math.abs(h * c)) / 2, n = (v: number) => +v.toFixed(2), cx = g.line[0] * w, cy = g.line[1] * h, round = g.shape === "round";
  const open = round ? `<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${n(cx)}" cy="${n(cy)}" r="${n(Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)))}">` : `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${n(w / 2 - s * L)}" y1="${n(h / 2 + c * L)}" x2="${n(w / 2 + s * L)}" y2="${n(h / 2 - c * L)}">`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">\n  <defs>${open}\n${tags}\n  </${round ? "radial" : "linear"}Gradient></defs>\n  <rect width="${w}" height="${h}" fill="url(#g)"/>\n</svg>`;
}
const jsonOf = (g: Grad) => JSON.stringify({ shape: g.shape, angle: g.angle, ...(g.shape === "round" ? { center: g.line.slice(0, 2) } : {}), ...(bent(g) ? { bend: g.bend, phase: g.phase } : {}), grain: g.grain, mix: "oklab", stops: g.stops.map((s) => ({ color: hex(s.c), at: s.at })), line: g.line }, null, 2);
/** The text of smooth.js, for the export. The built page has a short, unreadable copy of the function, so main.tsx gives the file itself. */
let source = ""; export const setSource = (s: string) => (source = s);
/** A function with no imports that draws the same gradient on a canvas, bend and grain included. */
export const jsOf = (g: Grad) => {
  if (isSmooth(g)) return `function drawGradient(canvas) {
  const w = canvas.width, h = canvas.height, ctx = canvas.getContext("2d"), im = ctx.createImageData(w, h);
  smoothGradient(im.data, w, h, ${JSON.stringify(smoothOf(g))});
  ctx.putImageData(im, 0, 0);
}

${(source || smoothGradient.toString()).replace("export function", "function").trim()}`;
  const where = g.shape === "round" ? `const cx = ${g.line[0]} * w, cy = ${g.line[1]} * h;
    return Math.hypot(x - cx, y - cy) / Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));` : `const X = x - w / 2, Y = y - h / 2, p = (X * s - Y * c) / len + 0.5${bent(g) ? ", q = (X * c + Y * s) / Math.max(w, h)" : ""};
    ${g.shape === "waves" ? `return p + bend * 0.4 * (Math.sin(T * (q * 0.9 + phase)) + 0.45 * Math.sin(T * (q * 2.1 + p * 0.7 + phase * 1.7)));` : g.shape === "folds" ? `const k = p * 1.7 + bend * 1.1 * (Math.sin(T * (q * 0.8 + p * 0.35 + phase)) + 0.5 * Math.sin(T * (q * 1.7 - p * 0.6 + phase * 2.3)));
    return 1 - Math.abs((((k % 2) + 2) % 2) - 1);` : "return p;"}`;
  return `function drawGradient(canvas) {
  const stops = [${g.stops.map((s) => `["${hex(s.c)}", ${s.at / 100}]`).join(", ")}];
  const w = canvas.width, h = canvas.height, grain = ${g.grain / 100}${bent(g) ? `, bend = ${g.bend / 100}, phase = ${g.phase}` : ""};${g.shape === "round" ? "" : `
  const T = Math.PI * 2, a = (${g.angle} * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), len = Math.abs(w * s) + Math.abs(h * c);`}
  // Colors mix in OKLab, like "in oklab" in CSS.
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  const lab = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), n = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * n, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * n, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * n];
  };
  const rgb = ([L, A, B]) => {
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, n = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * n, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * n, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * n].map((v) => gam(Math.min(1, Math.max(0, v))));
  };
  const at = (v) => {
    const j = stops.findIndex((q) => q[1] >= v);
    if (j <= 0) return rgb(lab(stops[j < 0 ? stops.length - 1 : 0][0]));
    const [p, q] = [stops[j - 1], stops[j]], t = q[1] === p[1] ? 1 : (v - p[1]) / (q[1] - p[1]), e = lab(q[0]);
    return rgb(lab(p[0]).map((k, i) => k + (e[i] - k) * t));
  };
  const table = Array.from({ length: 1024 }, (_, i) => at(i / 1023));
  const place = (x, y) => {
    ${where}
  };
  const ctx = canvas.getContext("2d"), im = ctx.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    let e = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    e = Math.imul(e ^ (e >>> 13), 1274126177);
    const noise = ((e ^ (e >>> 16)) >>> 0) / 4294967296 - 0.5, v = place(x + 0.5, y + 0.5) + noise * grain * 0.16;
    im.data.set([...table[Math.round(Math.min(1, Math.max(0, v)) * 1023)], 255], i);
  }
  ctx.putImageData(im, 0, 0);
}`;
};
/** Every form it can leave in. */
export const CODE: { id: string; name: string; of: (g: Grad) => string; flat?: boolean }[] = [
  { id: "css", name: "CSS", of: (g) => `background: ${cssOf(g)};`, flat: true },
  { id: "tw", name: "Tailwind", of: (g) => `bg-[${cssOf(g).replace(/, /g, ",").replace(/ /g, "_")}]`, flat: true },
  { id: "svg", name: "SVG", of: (g) => svgOf(g), flat: true },
  { id: "js", name: "Canvas", of: jsOf },
  { id: "json", name: "JSON", of: jsonOf },
];
