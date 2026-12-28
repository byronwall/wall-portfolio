import { build, type Model, type Swatch } from "./analyze.ts";
import { look, type Brief, type Look } from "./brief.ts";
import { css, dist, inkOn, toLab, type RGB } from "./color.ts";
import { rng } from "./kit.ts";
import type { Ctx } from "./paint.ts";
import { canvas, ctxOf, fill, FONT, ground, pct, picture, setNight, text, wordsLast, type Pick5, type Study } from "./study.ts";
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
export const size = (s: Study, m: Model, o: Pick5 = {}) => { if (s.dims) return s.dims(m, o); const k = Math.min(1080 / m.w, 1350 / m.h); return s.fit ? { w: m.w * k, h: m.h * k } : { w: s.w * (s.strips?.(m, o) ?? 1), h: s.h }; };
/** How many tall strips a study can be cut into, or 0. */
export const stripsOf = (s: Study, m: Model, o: Pick5 = {}) => (s.id === "survey" ? ((o.layout ?? "strips") !== "bands" && o.layout !== "chart" && o.layout !== "patch" ? Math.round(s.dims!(m, o).w / 372) : 0) : s.strips?.(m, o) ?? 0);
/** Draws one study. The same call serves the wall, the stage, exports and the link preview. */
export function render({ study, m, all, turn, scale, guess, tex, grain, picks, layout, set, night, brief }: Job) {
  setNight(!!night && !!study.dark);
  let seen: Look | undefined; if (study.theme) { const l = look(m, brief, study.theme); m = l.m; seen = l.look; turn += brief?.seed ?? 0; }
  const z = size(study, m, { picks, layout, set }), w = Math.round(z.w * scale), h = Math.round(z.h * scale), cv = canvas(w, h), seed = m.seed + turn * 7919;
  let line = ""; const draw = () => { line = study.draw(ctxOf(cv), m, { w, h, r: rng(seed), seed, all, guess, picks, layout, set, grain, look: seen }) || study.says; }, t = texture(tex);
  if (t) wordsLast(draw, () => applyTexture(cv, m, t, scale, grain)); else draw();
  return { cv, line };
}

/** Wide pictures get the source above them, so the study keeps its size on a phone. Everything else gets it on the left. */
const wide = (w: number, h: number) => w / h > 1.5;
export function frameSize(w: number, h: number) { return wide(w, h) ? { w, h: Math.round(h + w * 0.2) } : { w: Math.round(w + Math.max(w, h * 0.8) * 0.36), h }; }
/** What gets shared, read in order: the picture, its colors, then what the study found in them. */
export function frame(all: Model[], art: ReturnType<typeof canvas>, study: Study, line: string, credit?: string) {
  const m = all[0], w = art.width, h = art.height, top = wide(w, h), z = frameSize(w, h), cv = canvas(z.w, z.h), c = ctxOf(cv), a = ctxOf(art), n = m.pal.length, at = (x: number, y: number) => { const d = a.getImageData(Math.round(x), Math.round(y), 1, 1).data; return [d[0], d[1], d[2]] as RGB; };
  // A study on plain ground runs on into the frame. One that fills its box gets a ground of its own.
  const edge = top ? [0.01, 0.3, 0.6, 0.99].map((x) => at(x * (w - 1), 2)) : [0.01, 0.3, 0.6, 0.99].map((y) => at(2, y * (h - 1))), g = edge.every((q) => dist(toLab(...q), toLab(...edge[0])) < 0.03) ? edge[0] : ground(m, 0.965, 0.006), ink = inkOn(g);
  fill(c, g, z.w, z.h); c.imageSmoothingQuality = "high"; const pic = (x: number, y: number, W: number, H: number) => { const cols = Math.ceil(Math.sqrt(all.length)), rows = Math.ceil(all.length / cols), gap = all.length > 1 ? W * 0.03 : 0, cw = (W - gap * (cols - 1)) / cols, ch = (H - gap * (rows - 1)) / rows; let R = 0, B = 0; all.forEach((q, i) => { const k = Math.min(cw / q.w, ch / q.h), X = (i % cols) * (cw + gap), Y = ((i / cols) | 0) * (ch + gap); c.drawImage(picture(q) as CanvasImageSource, x + X, y + Y, q.w * k, q.h * k); R = Math.max(R, X + q.w * k); B = Math.max(B, Y + q.h * k); }); return { w: R, h: B }; };
  const chip = (s: Swatch, x: number, y: number, W: number, H: number, u: number) => { c.fillStyle = css(s.rgb); c.beginPath(); c.roundRect(x, y, W, H, 5 * u); c.fill(); if (dist(s.lab, toLab(...g)) < 0.06) { c.strokeStyle = css(ink, 0.3); c.lineWidth = 1.5 * u; c.stroke(); } };
  if (top) {
    const u = w / 1600, H = z.h - h, M = 32 * u, b = pic(M, M, 420 * u, H - 2 * M), x = M + b.w + 36 * u, W = w - M - x, cols = n > 6 ? Math.ceil(n / 2) : n, rows = Math.ceil(n / cols), cw = (W + 14 * u) / cols, y0 = M + 82 * u, rh = (H - M - y0 + 12 * u) / rows;
    c.drawImage(art as CanvasImageSource, 0, H); text(c, study.name, x, M + 32 * u, 40 * u, ink, { bold: true }); text(c, line, x, M + 64 * u, 23 * u, ink, { a: 0.7, max: W - (credit ? 200 * u : 0) }); if (credit) text(c, credit, w - M, M + 64 * u, 19 * u, ink, { a: 0.6, align: "right" });
    m.pal.forEach((s, i) => { const X = x + (i % cols) * cw, Y = y0 + ((i / cols) | 0) * rh, bh = rh - 12 * u - 30 * u; chip(s, X, Y, cw - 14 * u, bh, u); text(c, s.hex, X, Y + bh + 24 * u, 24 * u, ink, { bold: true, max: (cw - 14 * u) * 0.68 }); text(c, pct(s.share), X + cw - 14 * u, Y + bh + 24 * u, 18 * u, ink, { a: 0.65, align: "right" }); });
    return cv;
  }
  const P = z.w - w, u = P / 390, M = 28 * u, W = P - M, b = pic(M, M, W - M * 0.4, h * 0.36), y0 = M + b.h + 26 * u, name = study.strips || study.w === study.h, end = h - M - (credit ? 40 * u : 0) - (name ? 56 * u : 0), rh = Math.min(84 * u, (end - y0) / n), RW = W - M * 0.4; c.drawImage(art as CanvasImageSource, P, 0);
  m.pal.forEach((s, i) => { const y = y0 + i * rh, bh = Math.min(rh - 10 * u, 62 * u), f = Math.min(32 * u, bh * 0.68); chip(s, M, y, 84 * u, bh, u); text(c, s.hex, M + 100 * u, y + bh / 2 + f * 0.35, f, ink, { bold: true }); text(c, pct(s.share), M + RW, y + bh / 2 + f * 0.32, f * 0.78, ink, { a: 0.65, align: "right" }); });
  if (name) text(c, study.name, M, h - M - (credit ? 36 * u : 0), 32 * u, ink, { bold: true, max: RW });
  if (credit) text(c, credit, M, h - M, 21 * u, ink, { a: 0.6 });
  return cv;
}
/** Only the credit, for a study saved without the frame. */
export function signed(m: Model, art: ReturnType<typeof canvas>, credit?: string) {
  if (!credit) return art; const w = art.width, h = art.height, u = Math.min(w / 1080, (1.45 * h) / 1350), cv = canvas(w, Math.round(h + 52 * u)), c = ctxOf(cv), d = ctxOf(art).getImageData(2, h - 3, 1, 1).data, e = ctxOf(art).getImageData(w >> 1, h - 3, 1, 1).data, g: RGB = dist(toLab(d[0], d[1], d[2]), toLab(e[0], e[1], e[2])) < 0.03 ? [d[0], d[1], d[2]] : ground(m, 0.965, 0.006);
  fill(c, g, w, cv.height); c.drawImage(art as CanvasImageSource, 0, 0); text(c, credit, w - 48 * u, cv.height - 16 * u, 16 * u, inkOn(g), { a: 0.6, align: "right" }); return cv;
}
function wrap(c: Ctx, s: string, max: number) {
  const o = [""]; for (const w of s.split(" ")) { const t = o.at(-1) ? `${o.at(-1)} ${w}` : w; if (c.measureText(t).width > max && o.at(-1)) o.push(w); else o[o.length - 1] = t; } return o;
}
/** 1200 x 630: the study, what it found, and the colors by family. */
export function shareCard(c: Ctx, m: Model, art: { cv: ReturnType<typeof canvas>; line: string }, name: string) {
  const W = 1200, H = 630, g = ground(m, 0.13, 0.014), ink = inkOn(g), aw = Math.min(790, (art.cv.width / art.cv.height) * H), k = H / art.cv.height, sw = aw / k;
  fill(c, g, W, H); c.drawImage(art.cv as CanvasImageSource, 0, 0, sw, art.cv.height, 0, 0, aw, H);
  const x = aw + 48, max = W - x - 48; let size = 54, ls: string[] = [];
  for (; size > 26; size -= 2) { c.font = `700 ${size}px ${FONT}`; ls = wrap(c, art.line, max); if (ls.length * size * 1.14 < 330 && ls.every((l) => c.measureText(l).width <= max)) break; }
  ls.forEach((l, i) => text(c, l, x, 62 + size * 0.8 + i * size * 1.14, size, ink, { bold: true }));
  text(c, name, x, H - 172, 26, ink, { a: 0.7 });
  const cw = (max + 8) / 4; m.pal.slice(0, 8).forEach((s, i) => { const X = x + (i % 4) * cw, Y = H - 152 + (i >> 2) * 62; c.fillStyle = css(s.rgb); c.fillRect(X, Y, cw - 8, 30); text(c, s.hex, X, Y + 48, 16, ink, { bold: true, max: cw - 8 }); });
}
