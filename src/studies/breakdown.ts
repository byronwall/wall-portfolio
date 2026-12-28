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
/** Each color's own pixels from light to dark, in equal parts. The 15% farthest from the color are mostly soft edges, so they stay out. */
export function shades(m: Model, k: number): RGB[][] {
  const P = m.px ?? { w: m.w, h: m.h }, got: { L: number; c: RGB; d: number }[][] = m.pal.map(() => []);
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) { const c = at(m, x, y), k = m.map[Math.min(m.h - 1, ((y / P.h) * m.h) | 0) * m.w + Math.min(m.w - 1, ((x / P.w) * m.w) | 0)], l = toLab(...c); got[k].push({ L: l[0], c, d: dist(l, m.pal[k].lab) }); }
  return got.map((all) => { const g = all.sort((a, b) => a.d - b.d).slice(0, Math.max(1, Math.ceil(all.length * 0.85))); g.sort((a, b) => b.L - a.L); const n = Math.max(1, Math.min(k, g.length)); return Array.from({ length: n }, (_, i) => { const s = g.slice(((i * g.length) / n) | 0, Math.max((((i + 1) * g.length) / n) | 0, (((i * g.length) / n) | 0) + 1)); return [0, 1, 2].map((q) => s.reduce((t, e) => t + e.c[q], 0) / s.length) as RGB; }); });
}
export const shadesin: Study = {
  id: "shadesin", name: "Color breakdown", group: "Evidence", ...CARD,
  says: "Each column is a family of colors, as wide as its part of the picture. Inside each block are that color's real shades, from light to dark. The bar below gives every color its amount and name.",
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, bg = ground(m), ink = inkOn(bg), n = m.pal.length, cols = n > 4 ? 3 : 2, rows = Math.ceil(n / cols), rh = 46 * u, yb = h - 160 * u - rows * rh, H = yb - 78 * u, sh = shades(m, 14); fill(c, bg, w, h);
    let best = 0, who = m.pal[0], x = 48 * u, k = 0; const W = w - 96 * u, fs = blocks(m, 0, 0, w, H);
    for (const f of fs) for (const b of f.items) {
      const l = sh[b.s.i], d = toLab(...l[0])[0] - toLab(...l.at(-1)!)[0]; if (d > best && b.s.share > 0.05) { best = d; who = b.s; } l.forEach((s, i) => put(c, s, { x: b.x, w: b.w, y: b.y + (i * b.h) / l.length, h: b.h / l.length }));
      put(c, b.s.rgb, { x, y: H + 22 * u, w: b.s.share * W, h: 34 * u }); x += b.s.share * W;
      const cw = W / cols, X = 48 * u + ((k / rows) | 0) * cw, Y = yb + (k % rows) * rh; k++; c.fillStyle = css(b.s.rgb); c.beginPath(); c.roundRect(X, Y, 32 * u, 32 * u, 6 * u); c.fill(); text(c, cap(b.s.name), X + 44 * u, Y + 24 * u, 23 * u, ink, { bold: true, max: cw - 150 * u }); text(c, pct(b.s.share), X + cw - 28 * u, Y + 24 * u, 22 * u, ink, { a: 0.7, align: "right" });
    }
    const a = fs[0], line = `${cap(a.name)} is ${pct(a.share)} of the picture. ${best < 0.03 ? "Every color here is flat." : `${cap(who.name)} has the widest range of shades.`}`;
    foot(c, o, "Color breakdown", line, bg); return line;
  },
};
