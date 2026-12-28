import { families, type Model } from "../analyze.ts";
import { css, dist, inkOn, toLab, type RGB } from "../color.ts";
import { CARD, at, cap, fill, foot, ground, pct, text, type Study } from "../study.ts";
import type { Ctx } from "../paint.ts";

type Box = { x: number; y: number; w: number; h: number };
/** One column for each family, one block for each color, at their true amounts. */
function blocks(m: Model, x0: number, y0: number, w: number, h: number) {
  let x = x0;
  return families(m).map((f) => { const fx = x, fw = f.share * w; x += fw; let y = y0; return { ...f, x: fx, w: fw, items: f.items.map((s) => { const b = { s, x: fx, y, w: fw, h: (s.share / f.share) * h }; y += b.h; return b; }) }; });
}
// Whole pixels, so no seam shows between two blocks.
const put = (c: Ctx, col: RGB, b: Box) => { const x = Math.round(b.x), y = Math.round(b.y); c.fillStyle = css(col); c.fillRect(x, y, Math.max(1, Math.round(b.x + b.w) - x), Math.max(1, Math.round(b.y + b.h) - y)); };
/** Family names under their columns. Names of narrow columns move left and keep a line to their column. */
function names(c: Ctx, fs: ReturnType<typeof blocks>, y: number, w: number, u: number, ink: RGB) {
  const need = fs.map((f) => { c.font = `700 ${24 * u}px 'Schibsted Grotesk'`; return Math.max(c.measureText(cap(f.name)).width, 50 * u) + 20 * u; }), at = fs.map((f) => f.x);
  for (let i = fs.length - 1, right = w; i >= 0; i--) { at[i] = Math.max(0, Math.min(at[i], right - need[i])); right = at[i]; }
  fs.forEach((f, i) => {
    const mid = f.x + f.w / 2, tx = at[i], off = Math.abs(tx - f.x) > 1;
    c.strokeStyle = css(ink, 0.45); c.lineWidth = 2 * u; c.beginPath(); c.moveTo(off ? mid : f.x + 1, y); if (off) { c.lineTo(mid, y + 12 * u + (fs.length - i) * 5 * u); c.lineTo(tx + 1, y + 12 * u + (fs.length - i) * 5 * u); } c.lineTo((off ? tx : f.x) + 1, y + 88 * u); c.stroke();
    text(c, cap(f.name), tx + 10 * u, y + 82 * u - 26 * u + 22 * u - 10 * u, 24 * u, ink, { bold: true }); text(c, pct(f.share), tx + 10 * u, y + 96 * u, 21 * u, ink, { a: 0.7 });
  });
}
export const breakdown: Study = {
  id: "breakdown", name: "Color breakdown", group: "Evidence", ...CARD,
  says: "Each column is a family of colors, as wide as its part of the picture. Each block is one color, as tall as its part of the family.",
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, bg = ground(m), H = h - 266 * u, fs = blocks(m, 0, 0, w, H);
    fill(c, bg, w, h);
    for (const f of fs) for (const b of f.items) {
      put(c, b.s.rgb, b); const ink = inkOn(b.s.rgb), L = [cap(b.s.name), `${b.s.hex}  ${pct(b.s.share)}`];
      if (b.w > 150 * u && b.h > 84 * u) { text(c, L[0], b.x + 20 * u, b.y + 40 * u, 27 * u, ink, { bold: true, max: b.w - 32 * u }); text(c, L[1], b.x + 20 * u, b.y + 69 * u, 21 * u, ink, { a: 0.75, max: b.w - 32 * u }); }
      else if (b.w > 150 * u && b.h > 30 * u) text(c, `${L[0]}  ${pct(b.s.share)}`, b.x + 20 * u, b.y + b.h / 2 + 7 * u, 21 * u, ink, { bold: true, max: b.w - 32 * u });
      else if (b.w > 34 * u && b.h > 230 * u) { c.save(); c.translate(b.x + b.w / 2 + 8 * u, b.y + 20 * u); c.rotate(Math.PI / 2); text(c, `${L[0]}  ${L[1]}`, 0, 16 * u, 21 * u, ink, { bold: true, max: b.h - 40 * u }); c.restore(); }
    }
    names(c, fs, H, w, u, inkOn(bg));
    const a = fs[0], line = fs.length === 1 ? `Everything here is ${a.name}, in ${a.items.length} colors.` : `${cap(a.name)} is ${pct(a.share)} of the picture, in ${a.items.length === 1 ? "one color" : a.items.length + " colors"}. ${cap(fs.at(-1)!.name)} is ${pct(fs.at(-1)!.share)}.`;
    foot(c, o, "Color breakdown", line, bg); return line;
  },
};
/** Each color's own pixels from light to dark, in equal parts. The 15% farthest from the color are mostly soft edges, so they stay out. */
function shades(m: Model, k: number): RGB[][] {
  const P = m.px ?? { w: m.w, h: m.h }, got: { L: number; c: RGB; d: number }[][] = m.pal.map(() => []);
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) { const c = at(m, x, y), k = m.map[Math.min(m.h - 1, ((y / P.h) * m.h) | 0) * m.w + Math.min(m.w - 1, ((x / P.w) * m.w) | 0)], l = toLab(...c); got[k].push({ L: l[0], c, d: dist(l, m.pal[k].lab) }); }
  return got.map((all) => { const g = all.sort((a, b) => a.d - b.d).slice(0, Math.max(1, Math.ceil(all.length * 0.85))); g.sort((a, b) => b.L - a.L); const n = Math.max(1, Math.min(k, g.length)); return Array.from({ length: n }, (_, i) => { const s = g.slice(((i * g.length) / n) | 0, Math.max((((i + 1) * g.length) / n) | 0, (((i * g.length) / n) | 0) + 1)); return [0, 1, 2].map((q) => s.reduce((t, e) => t + e.c[q], 0) / s.length) as RGB; }); });
}
export const shadesin: Study = {
  id: "shadesin", name: "Every shade inside", group: "Evidence", ...CARD,
  says: "The color breakdown, opened up. Each block shows the real shades of its color from light to dark, and every sliver is an equal part of it.",
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, bg = ground(m), H = h - 130 * u, sh = shades(m, 14); fill(c, bg, w, h);
    let best = 0, who = m.pal[0];
    for (const f of blocks(m, 0, 0, w, H)) for (const b of f.items) { const l = sh[b.s.i], d = toLab(...l[0])[0] - toLab(...l.at(-1)!)[0]; if (d > best && b.s.share > 0.05) { best = d; who = b.s; } l.forEach((s, i) => put(c, s, { x: b.x, w: b.w, y: b.y + (i * b.h) / l.length, h: b.h / l.length })); }
    const line = best < 0.03 ? "Every color here is flat: one shade each." : `${cap(who.name)} has the widest range, from light to dark.`;
    foot(c, o, "Every shade inside", line, bg); return line;
  },
};
