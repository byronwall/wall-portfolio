import { build, families, type Model } from "./analyze.ts";
import { look, type Brief, type Look } from "./brief.ts";
import { css, inkOn, type RGB } from "./color.ts";
import { rng } from "./kit.ts";
import type { Ctx } from "./paint.ts";
import { canvas, ctxOf, fill, FONT, ground, inside, picture, text, wordsLast, type Pick5, type Study } from "./study.ts";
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
export const size = (s: Study, m: Model, o: Pick5 = {}) => { if (s.dims) return s.dims(m, o); const k = Math.min(1080 / m.w, 1350 / m.h); return s.fit ? { w: m.w * k, h: m.h * k } : { w: s.w * (s.strips?.(m) ?? 1), h: s.h }; };
/** How many tall strips a study can be cut into, or 0. */
export const stripsOf = (s: Study, m: Model, o: Pick5 = {}) => (s.dims ? ((o.layout ?? "strips") !== "bands" && o.layout !== "chart" && o.layout !== "patch" ? Math.round(s.dims(m, o).w / 372) : 0) : s.strips?.(m) ?? 0);
/** Draws one study. The same call serves the wall, the stage, exports and the link preview. */
export function render({ study, m, all, turn, scale, guess, tex, grain, picks, layout, kind, brief }: Job) {
  let seen: Look | undefined; if (study.theme) { const l = look(m, brief, study.theme); m = l.m; seen = l.look; turn += brief?.seed ?? 0; }
  const z = size(study, m, { picks, layout }), w = Math.round(z.w * scale), h = Math.round(z.h * scale), cv = canvas(w, h), seed = m.seed + turn * 7919;
  let line = ""; const draw = () => { line = study.draw(ctxOf(cv), m, { w, h, r: rng(seed), seed, all, guess, picks, layout, kind, grain, look: seen }) || study.says; }, t = texture(tex);
  if (t) wordsLast(draw, () => applyTexture(cv, m, t, scale, grain)); else draw();
  return { cv, line };
}

/** The study beside the picture it came from. */
export function beside(m: Model, art: ReturnType<typeof canvas>) {
  const H = art.height, d = ctxOf(art).getImageData(2, 2, 1, 1).data, g: RGB = [d[0], d[1], d[2]], pad = H * 0.036, W = Math.round(Math.max(H * 0.5, Math.min(H * 0.8, ((H - 2 * pad) * m.w) / m.h + 2 * pad))), cv = canvas(W + art.width, H), c = ctxOf(cv); fill(c, g, W + art.width, H);
  const b = inside(m, pad, pad, W - pad * 1.4, H - 2 * pad); c.imageSmoothingQuality = "high"; c.drawImage(picture(m) as CanvasImageSource, b.x, b.y, b.w, b.h); c.drawImage(art as CanvasImageSource, W, 0); return cv;
}
/** A quiet credit in the lower right corner, on whatever color is there. */
export function credit(cv: ReturnType<typeof canvas>, s: string) {
  const c = ctxOf(cv), u = cv.height / 1350, d = c.getImageData(cv.width - 4, cv.height - Math.round(30 * u), 1, 1).data; text(c, s, cv.width - 26 * u, cv.height - 14 * u, 17 * u, inkOn([d[0], d[1], d[2]]), { a: 0.6, align: "right" });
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
  text(c, name, x, H - 132, 26, ink, { a: 0.7 });
  let q = x; const fs = families(m); for (const f of fs) for (const s of f.items) { const w = Math.max(3, s.share * max); c.fillStyle = css(s.rgb); c.fillRect(q, H - 108, Math.min(w, x + max - q), 60); q += w; }
}
