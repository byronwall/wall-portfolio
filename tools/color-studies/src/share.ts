import { build, type Model } from "./analyze.ts";
import { look, type Brief, type Look } from "./brief.ts";
import { css, dist, inkOn, toLab, type RGB } from "./color.ts";
import { rng } from "./kit.ts";
import type { Ctx } from "./paint.ts";
import { SERIF, canvas, ctxOf, fill, ground, pct, picture, setNight, text, wordsLast, type Pick5, type Study } from "./study.ts";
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
const CUT: Record<string, number> = { stack: 96, fan: 46, comb: 106, tracks: 78, kit: 100, pass: 140, race: 116, rug: 100, job: 78, orbits: 118, terrain: 92, deal: 140, matter: 100, oneplant: 130, contact: 120, loud: 112, across: 122, plate: 92, roots: 78, metro: 168, blur: 97, tubes: 107, pots: 98, flags: 105, memory: 110, common: 200, front: 170, signs: 60, islands: 110, one: 80, gradient: 160, gradients: 86, pair: 60 }, cutOf = (s: Study) => CUT[s.id] ?? 0;
export const size = (s: Study, m: Model, o: Pick5 = {}) => { if (s.dims) return s.dims(m, o); const k = Math.min(1080 / m.w, 1350 / m.h); return s.fit ? { w: m.w * k, h: m.h * k } : { w: s.w * (s.strips?.(m, o) ?? 1), h: s.h - cutOf(s) }; };
/** How many tall strips a study can be cut into, or 0. */
export const stripsOf = (s: Study, m: Model, o: Pick5 = {}) => (s.id === "survey" ? ((o.layout ?? "strips") !== "bands" && o.layout !== "chart" && o.layout !== "patch" ? Math.round(s.dims!(m, o).w / 372) : 0) : s.strips?.(m, o) ?? 0);
/** Draws one study. The same call serves the wall, the stage, exports and the link preview. */
export function render({ study, m, all, turn, scale, guess, tex, grain, picks, layout, set, night, framed, brief }: Job) {
  setNight(!!night && !!study.dark); if (study.pal) grain = ({ s: 0.65, l: 1.6 } as Record<string, number>)[set?.size ?? ""] ?? 1; // a print has one size for its dots and its materials
  let seen: Look | undefined; if (study.theme) { const l = look(m, brief, study.theme); m = l.m; seen = l.look; turn += brief?.seed ?? 0; }
  const z = size(study, m, { picks, layout, set }), w = Math.round(z.w * scale), h = Math.round(z.h * scale), cv = canvas(w, h), seed = m.seed + turn * 7919;
  let line = ""; const draw = () => { line = study.draw(ctxOf(cv), m, { w, h: Math.round((z.h + cutOf(study)) * scale), r: rng(seed), seed, all, guess, picks, layout, set, grain, framed, tex, look: seen }) || study.says; }, t = texture(tex);
  if (t) wordsLast(draw, () => applyTexture(cv, m, t, scale, grain, study.pal?.(m, { set }))); else draw();
  return { cv, line };
}

/** The measures of a shared page. A wide study gets a smaller unit, so its foot stays in proportion. */
const page = (w: number, h: number) => { const u = Math.min(w, 1.1 * Math.sqrt(w * h)) / 1080, M = 96 * u, H = 250 * u; return { u, M, H, w: Math.round(w + 2 * M), h: Math.round(M + h + 44 * u + H + M) }; };
export const frameSize = (w: number, h: number) => { const p = page(w, h); return { w: p.w, h: p.h }; };
/** What gets shared: a page from an art book. The study with wide margins, then the picture and its colors under it. */
export function frame(all: Model[], art: ReturnType<typeof canvas>, credit?: string) {
  const m = all[0], w = art.width, h = art.height, { u, M, H, ...z } = page(w, h), cv = canvas(z.w, z.h), c = ctxOf(cv), a = ctxOf(art), at = (x: number, y: number) => { const d = a.getImageData(Math.round(x * (w - 1)), Math.round(y * (h - 1)), 1, 1).data; return [d[0], d[1], d[2]] as RGB; };
  // A study on a plain quiet ground lends it to the whole page. Any other study sits on paper, as a plate.
  const edge = [[0.01, 0.01], [0.99, 0.01], [0.01, 0.5], [0.99, 0.5], [0.01, 0.99], [0.99, 0.99], [0.3, 0.01], [0.7, 0.99]].map(([x, y]) => at(x, y)), flat = edge.every((q) => dist(toLab(...q), toLab(...edge[0])) < 0.03) && Math.hypot(...toLab(...edge[0]).slice(1)) < 0.045, g = flat ? edge[0] : ground(m, 0.975, 0.004), ink = inkOn(g);
  const put = (s: string, x: number, y: number, f: number, al: number, right = false) => { c.font = `400 ${f}px ${SERIF}`; c.textAlign = right ? "right" : "left"; c.textBaseline = "alphabetic"; c.fillStyle = css(ink, al); c.fillText(s, x, y); return c.measureText(s).width; };
  fill(c, g, z.w, z.h); c.imageSmoothingQuality = "high"; c.drawImage(art as CanvasImageSource, M, M);
  // The picture fills the foot's height, or its widest space. Several pictures share it as a grid.
  const y = M + h + 44 * u, cols = Math.ceil(Math.sqrt(all.length)), rows = Math.ceil(all.length / cols), pg = all.length > 1 ? 8 * u : 0, cw = (360 * u - pg * (cols - 1)) / cols, ch = (H - pg * (rows - 1)) / rows; let R = 0, B = 0;
  all.forEach((q, i) => { const k = Math.min(cw / q.w, ch / q.h), X = (i % cols) * (cw + pg), Y = ((i / cols) | 0) * (ch + pg); c.drawImage(picture(q) as CanvasImageSource, M + X, y + Y, q.w * k, q.h * k); R = Math.max(R, X + q.w * k); B = Math.max(B, Y + q.h * k); });
  // Separate swatches as tall as the picture, in one row when each has room for its code and share, else in two.
  const n = m.pal.length, x0 = M + R + 34 * u, W = M + w - x0, gap = 14 * u, sr = (W + gap) / n - gap < 94 * u ? 2 : 1, per = Math.ceil(n / sr), bw = Math.min(200 * u, (W + gap) / per - gap), T = Math.max(B, 190 * u), rg = 18 * u, rh = (T + rg) / sr - rg, f = Math.min(19 * u, bw / 5.6);
  m.pal.forEach((s, i) => { const X = x0 + (i % per) * (bw + gap), Y = y + ((i / per) | 0) * (rh + rg), bh = rh - 27 * u; c.fillStyle = css(s.rgb); c.fillRect(X, Y, bw, bh); if (dist(s.lab, toLab(...g)) < 0.05) { c.strokeStyle = css(ink, 0.25); c.lineWidth = u; c.strokeRect(X + u / 2, Y + u / 2, bw - u, bh - u); } const tw = put(s.hex.slice(1), X, Y + rh - 2 * u, f, 0.9); put(pct(s.share), X + tw + f * 0.38, Y + rh - 2 * u, f, 0.5); });
  // Who made the picture at the left, the tool at the right. A long name gets smaller before it touches the other.
  const fy = z.h - M * 0.42, cr = credit ? put(credit, M + w, fy, 17 * u, 0.55, true) + 40 * u : 0, by = [...new Set(all.flatMap((q) => q.by ?? []))].join("; ");
  if (by) { c.font = `400 ${17 * u}px ${SERIF}`; put(by, M, fy, 17 * u * Math.min(1, (w - cr) / c.measureText(by).width), 0.55); }
  return cv;
}
/** Only the credits, for a study saved without the frame. `by` is for a study that shows the picture. */
export function signed(m: Model, art: ReturnType<typeof canvas>, credit?: string, by?: string) {
  if (!credit && !by) return art; const w = art.width, h = art.height, u = Math.min(w / 1080, (1.45 * h) / 1350), cv = canvas(w, Math.round(h + 52 * u)), c = ctxOf(cv), d = ctxOf(art).getImageData(2, h - 3, 1, 1).data, e = ctxOf(art).getImageData(w >> 1, h - 3, 1, 1).data, g: RGB = dist(toLab(d[0], d[1], d[2]), toLab(e[0], e[1], e[2])) < 0.03 ? [d[0], d[1], d[2]] : ground(m, 0.965, 0.006);
  fill(c, g, w, cv.height); c.drawImage(art as CanvasImageSource, 0, 0); const o = { a: 0.6 } as const, cr = credit ? 300 * u : 0;
  if (credit) text(c, credit, w - 48 * u, cv.height - 16 * u, 16 * u, inkOn(g), { ...o, align: "right" }); if (by) text(c, by, 48 * u, cv.height - 16 * u, 16 * u, inkOn(g), { ...o, max: w - 96 * u - cr }); return cv;
}
/** 1200 x 630 for links: the study, and its colors as blocks. */
export function shareCard(c: Ctx, m: Model, art: { cv: ReturnType<typeof canvas> }) {
  const W = 1200, H = 630, g = ground(m, 0.13, 0.014), aw = Math.min(790, (art.cv.width / art.cv.height) * H), k = H / art.cv.height, sw = aw / k;
  fill(c, g, W, H); c.drawImage(art.cv as CanvasImageSource, 0, 0, sw, art.cv.height, 0, 0, aw, H);
  const x = aw + 24, n = Math.min(12, m.pal.length), cols = n > 5 ? 2 : 1, rows = Math.ceil(n / cols), bw = (W - 24 - x + 8) / cols - 8, bh = (H - 48 + 8) / rows - 8;
  m.pal.slice(0, n).forEach((s, i) => { const X = x + (i % cols) * (bw + 8), Y = 24 + ((i / cols) | 0) * (bh + 8), q = inkOn(s.rgb); c.fillStyle = css(s.rgb); c.beginPath(); c.roundRect(X, Y, bw, bh, 6); c.fill(); text(c, s.hex, X + 14, Y + bh - 16, 28, q, { bold: true, max: bw - 90 }); text(c, pct(s.share), X + bw - 14, Y + bh - 16, 22, q, { a: 0.8, align: "right" }); });
}
