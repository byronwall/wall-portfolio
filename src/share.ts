import { build, type Model, type Swatch } from "./analyze.ts";
import { look, type Brief, type Look } from "./brief.ts";
import { css, dist, inkOn, toLab, toRgb, type RGB } from "./color.ts";
import { rng } from "./kit.ts";
import type { Ctx } from "./paint.ts";
import { canvas, ctxOf, fill, ground, pct, picture, setNight, text, wordsLast, type Pick5, type Study } from "./study.ts";
import { applyTexture, texture } from "./textures.ts";

const SIDE = 40;
/** The palette and a small map of where each color sits. The picture itself is never in the link. */
export function encode(m: Model): string {
  const k = Math.min(1, SIDE / Math.max(m.w, m.h)), w = Math.max(1, Math.round(m.w * k)), h = Math.max(1, Math.round(m.h * k)), cells: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = m.pal.map(() => 0);
    for (let j = ((y * m.h) / h) | 0; j < ((y + 1) * m.h) / h && j < m.h; j++) for (let i = ((x * m.w) / w) | 0; i < ((x + 1) * m.w) / w && i < m.w; i++) n[m.map[j * m.w + i]]++;
    n.forEach((v, i) => (n[i] = v / (m.pal[i].share + 0.01) ** 0.4)); // small accents keep their cells
    cells.push(n.indexOf(Math.max(...n)));
  }
  const by = [1, w, h, m.pal.length, ...m.pal.flatMap((s) => s.rgb)];
  for (let i = 0; i < cells.length; i += 2) by.push((cells[i] << 4) | (cells[i + 1] ?? 0));
  return btoa(String.fromCharCode(...by)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
export function decode(s: string): Model | undefined {
  try {
    const b = Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0)), [v, w, h, n] = b, at = 4 + n * 3;
    if (v !== 1 || !w || !h || w > SIDE || h > SIDE || !n || n > 16 || b.length < at + Math.ceil((w * h) / 2)) return;
    const map = Uint8Array.from({ length: w * h }, (_, i) => (i % 2 ? b[at + (i >> 1)] & 15 : b[at + (i >> 1)] >> 4));
    if (map.some((c) => c >= n)) return;
    // Studies expect a map with room for shapes, so each cell becomes a small block with a rounded edge.
    const Z = 5, W = w * Z, H = h * Z, big = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const fx = (x + 0.5) / Z - 0.5, fy = (y + 0.5) / Z - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), t = fx - x0, u = fy - y0, vote = new Map<number, number>();
      for (const [i, j, k] of [[0, 0, (1 - t) * (1 - u)], [1, 0, t * (1 - u)], [0, 1, (1 - t) * u], [1, 1, t * u]]) { const c = map[Math.min(h - 1, Math.max(0, y0 + j)) * w + Math.min(w - 1, Math.max(0, x0 + i))]; vote.set(c, (vote.get(c) ?? 0) + k); }
      big[y * W + x] = [...vote].sort((a, b) => b[1] - a[1])[0][0];
    }
    return build("shared palette", W, H, big, Array.from({ length: n }, (_, i) => [b[4 + i * 3], b[5 + i * 3], b[6 + i * 3]] as RGB));
  } catch { return; }
}

export type Job = { study: Study; m: Model; all: Model[]; turn: number; scale: number; guess?: [number, number, number][]; tex?: string; brief?: Partial<Brief> } & Pick5;
/** Reads the choices in a link. Only what the study offers gets through. */
export const readSet = (s: Study, k: string | null): Record<string, string> => Object.fromEntries((k ?? "").split("_").map((e) => e.split(".")).filter(([a, b]) => b !== undefined && (s.opts?.some((o) => o.id === a && o.items.some(([v]) => v === b)) || s.free?.[a]?.test(b))));
/** Empty space at the foot of a drawing, cut from what is shown and saved. */
const CUT: Record<string, number> = { scales: 98, stack: 96, fan: 46, comb: 106, tracks: 78, kit: 100, pass: 140, race: 116, rug: 100, job: 78, orbits: 118, terrain: 92, deal: 140, matter: 100, oneplant: 130, contact: 120, loud: 112, across: 122, plate: 92, roots: 78, metro: 168, blur: 97, tubes: 107, pots: 98, flags: 105, memory: 110, common: 200, front: 170, signs: 60, islands: 110, one: 80, gradient: 160, gradients: 86, pair: 60 }, cutOf = (s: Study) => CUT[s.id] ?? 0;
export const size = (s: Study, m: Model, o: Pick5 = {}) => { if (s.dims) return s.dims(m, o); const k = Math.min(1080 / m.w, 1350 / m.h); return s.fit ? { w: m.w * k, h: m.h * k } : { w: s.w * (s.strips?.(m, o) ?? 1), h: s.h - cutOf(s) }; };
/** How many tall strips a study can be cut into, or 0. */
export const stripsOf = (s: Study, m: Model, o: Pick5 = {}) => (s.id === "survey" ? ((o.layout ?? "strips") !== "bands" && o.layout !== "chart" && o.layout !== "patch" ? Math.round(s.dims!(m, o).w / 372) : 0) : s.strips?.(m, o) ?? 0);
/** Draws one study. The same call serves the wall, the stage, exports and the link preview. */
export function render({ study, m, all, turn, scale, guess, tex, grain, picks, layout, set, night, framed, brief }: Job) {
  setNight(!!night && !!study.dark);
  let seen: Look | undefined; if (study.theme) { const l = look(m, brief, study.theme); m = l.m; seen = l.look; turn += brief?.seed ?? 0; }
  const z = size(study, m, { picks, layout, set }), w = Math.round(z.w * scale), h = Math.round(z.h * scale), cv = canvas(w, h), seed = m.seed + turn * 7919;
  let line = ""; const draw = () => { line = study.draw(ctxOf(cv), m, { w, h: Math.round((z.h + cutOf(study)) * scale), r: rng(seed), seed, all, guess, picks, layout, set, grain, framed, look: seen }) || study.says; }, t = texture(tex);
  if (t) wordsLast(draw, () => applyTexture(cv, m, t, scale, grain)); else draw();
  return { cv, line };
}

/** Wide pictures get the source above them, so the study keeps its size on a phone. Everything else gets it on the left. */
const wide = (w: number, h: number) => w / h > 1.5;
export function frameSize(w: number, h: number, credit = true) { return wide(w, h) ? { w, h: Math.round(h + w * (credit ? 0.127 : 0.115)) } : { w: Math.round(w + Math.max(w, h * 0.8) * 0.25), h }; }
/** What gets shared: the picture and its colors on a panel of their own, then the study. */
export function frame(all: Model[], art: ReturnType<typeof canvas>, credit?: string) {
  const m = all[0], w = art.width, h = art.height, top = wide(w, h), z = frameSize(w, h, !!credit), cv = canvas(z.w, z.h), c = ctxOf(cv), a = ctxOf(art), n = m.pal.length, at = (x: number, y: number) => { const d = a.getImageData(Math.round(x), Math.round(y), 1, 1).data; return [d[0], d[1], d[2]] as RGB; };
  // The panel takes a plain ground from the study and moves it a step, darker on light and lighter on dark. A strong color stays the study's own.
  const edge = [0.01, 0.3, 0.6, 0.99].map((t) => (top ? at(t * (w - 1), 2) : at(2, t * (h - 1)))), flat = edge.every((q) => dist(toLab(...q), toLab(...edge[0])) < 0.03), [L, A, B] = toLab(...(flat && Math.hypot(...toLab(...edge[0]).slice(1)) < 0.045 ? edge[0] : ground(m, 0.965, 0.006))), g = toRgb([L > 0.5 ? L - 0.075 : L + 0.085, A * 1.3, B * 1.3]), ink = inkOn(g);
  fill(c, g, z.w, z.h); c.imageSmoothingQuality = "high";
  const pic = (x: number, y: number, W: number, H: number) => { const cols = Math.ceil(Math.sqrt(all.length)), rows = Math.ceil(all.length / cols), gap = all.length > 1 ? W * 0.03 : 0, cw = (W - gap * (cols - 1)) / cols, ch = (H - gap * (rows - 1)) / rows; let R = 0, B = 0; all.forEach((q, i) => { const k = Math.min(cw / q.w, ch / q.h), X = (i % cols) * (cw + gap), Y = ((i / cols) | 0) * (ch + gap); c.drawImage(picture(q) as CanvasImageSource, x + X, y + Y, q.w * k, q.h * k); R = Math.max(R, X + q.w * k); B = Math.max(B, Y + q.h * k); }); return { w: R, h: B }; };
  const block = (s: Swatch, x: number, y: number, W: number, H: number, u: number) => { c.fillStyle = css(s.rgb); c.beginPath(); c.roundRect(x, y, W, H, 5 * u); c.fill(); if (dist(s.lab, toLab(...g)) < 0.05) { c.strokeStyle = css(ink, 0.3); c.lineWidth = 1.5 * u; c.stroke(); } return inkOn(s.rgb); };
  if (top) {
    // Two rows, so the codes stay readable on a phone. Each row fills the width.
    const u = w / 1600, H = z.h - h, M = 22 * u, T = H - 2 * M - (credit ? 19 * u : 0), b = pic(M, M, 460 * u, T), x = M + b.w + 14 * u, gap = 7 * u, rows = n > 5 ? 2 : 1, first = Math.ceil(n / rows), bh = (T + gap) / rows - gap;
    c.drawImage(art as CanvasImageSource, 0, H);
    m.pal.forEach((s, i) => { const low = i >= first, k = low ? n - first : first, bw = (w - M - x + gap) / k - gap, X = x + (low ? i - first : i) * (bw + gap), Y = M + (low ? bh + gap : 0), f = Math.min(25 * u, ((w - M - x) / first - 26 * u) / 4.3), q = block(s, X, Y, bw, bh, u); text(c, s.hex, X + 10 * u, Y + bh / 2 - f * 0.12, f, q, { bold: true }); text(c, pct(s.share), X + 10 * u, Y + bh / 2 + f * 0.86, f * 0.84, q, { a: 0.8 }); });
    if (credit) text(c, credit, w - M, H - 12 * u, 16 * u, ink, { a: 0.65, align: "right" });
    return cv;
  }
  // The list keeps its own height, so it stays quiet beside the study. The rest of the panel is empty.
  const P = z.w - w, u = P / 300, M = 20 * u, W = P - 2 * M, b = pic(M, M, W, h * 0.42), y0 = M + b.h + 12 * u, end = h - M - (credit ? 24 * u : 0), gap = 4 * u, bh = Math.min(43 * u, (end - y0 + gap) / n - gap); c.drawImage(art as CanvasImageSource, P, 0);
  m.pal.forEach((s, i) => { const y = y0 + i * (bh + gap), f = Math.min(24 * u, bh * 0.6), q = block(s, M, y, W, bh, u); text(c, s.hex, M + 13 * u, y + bh / 2 + f * 0.35, f, q, { bold: true }); text(c, pct(s.share), M + W - 13 * u, y + bh / 2 + f * 0.33, f * 0.82, q, { a: 0.8, align: "right" }); });
  if (credit) text(c, credit, M, h - M + 4 * u, 16.5 * u, ink, { a: 0.65, max: W });
  return cv;
}
/** Only the credit, for a study saved without the frame. */
export function signed(m: Model, art: ReturnType<typeof canvas>, credit?: string) {
  if (!credit) return art; const w = art.width, h = art.height, u = Math.min(w / 1080, (1.45 * h) / 1350), cv = canvas(w, Math.round(h + 52 * u)), c = ctxOf(cv), d = ctxOf(art).getImageData(2, h - 3, 1, 1).data, e = ctxOf(art).getImageData(w >> 1, h - 3, 1, 1).data, g: RGB = dist(toLab(d[0], d[1], d[2]), toLab(e[0], e[1], e[2])) < 0.03 ? [d[0], d[1], d[2]] : ground(m, 0.965, 0.006);
  fill(c, g, w, cv.height); c.drawImage(art as CanvasImageSource, 0, 0); text(c, credit, w - 48 * u, cv.height - 16 * u, 16 * u, inkOn(g), { a: 0.6, align: "right" }); return cv;
}
/** 1200 x 630 for links: the study, and its colors as blocks. */
export function shareCard(c: Ctx, m: Model, art: { cv: ReturnType<typeof canvas> }) {
  const W = 1200, H = 630, g = ground(m, 0.13, 0.014), aw = Math.min(790, (art.cv.width / art.cv.height) * H), k = H / art.cv.height, sw = aw / k;
  fill(c, g, W, H); c.drawImage(art.cv as CanvasImageSource, 0, 0, sw, art.cv.height, 0, 0, aw, H);
  const x = aw + 24, n = Math.min(12, m.pal.length), cols = n > 5 ? 2 : 1, rows = Math.ceil(n / cols), bw = (W - 24 - x + 8) / cols - 8, bh = (H - 48 + 8) / rows - 8;
  m.pal.slice(0, n).forEach((s, i) => { const X = x + (i % cols) * (bw + 8), Y = 24 + ((i / cols) | 0) * (bh + 8), q = inkOn(s.rgb); c.fillStyle = css(s.rgb); c.beginPath(); c.roundRect(X, Y, bw, bh, 6); c.fill(); text(c, s.hex, X + 14, Y + bh - 16, 28, q, { bold: true, max: bw - 90 }); text(c, pct(s.share), X + bw - 14, Y + bh - 16, 22, q, { a: 0.8, align: "right" }); });
}
