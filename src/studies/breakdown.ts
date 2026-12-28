import { families, type Model } from "../analyze.ts";
import { clamp, css, dist, inkOn, toLab, type RGB } from "../color.ts";
import { CARD, at, cap, fill, ground, pct, text, type Study } from "../study.ts";
import type { Ctx } from "../paint.ts";

type Box = { x: number; y: number; w: number; h: number };
/** One column for each family, one block for each color, at their true amounts. */
function blocks(m: Model, x0: number, y0: number, w: number, h: number) {
  let x = x0;
  return families(m).map((f) => { const fx = x, fw = f.share * w; x += fw; let y = y0; return { ...f, x: fx, w: fw, items: f.items.map((s) => { const b = { s, x: fx, y, w: fw, h: (s.share / f.share) * h }; y += b.h; return b; }) }; });
}
// Whole pixels, so no seam shows between two blocks.
const put = (c: Ctx, col: RGB, b: Box) => { const x = Math.round(b.x), y = Math.round(b.y); c.fillStyle = css(col); c.fillRect(x, y, Math.max(1, Math.round(b.x + b.w) - x), Math.max(1, Math.round(b.y + b.h) - y)); };
/** The places of the keys, smallest key first, in three passes of ten bits. Keys are under 2 ** 30. */
function sorted(key: Uint32Array): Uint32Array {
  let a = Uint32Array.from(key.keys()), b = new Uint32Array(key.length);
  for (let bit = 0; bit < 30; bit += 10) { const at = new Uint32Array(1025); for (let i = 0; i < key.length; i++) at[((key[i] >> bit) & 1023) + 1]++; for (let i = 0; i < 1024; i++) at[i + 1] += at[i]; for (let i = 0; i < a.length; i++) b[at[(key[a[i]] >> bit) & 1023]++] = a[i]; [a, b] = [b, a]; }
  return a;
}
/** Each color's own pixels from light to dark, in equal parts. The 15% farthest from the color are mostly soft edges, so they stay out. */
export function shades(m: Model, k: number): RGB[][] {
  const P = m.px ?? { w: m.w, h: m.h }, all = new Uint32Array(P.w * P.h);
  // A photo repeats its colors, so each one is measured once and counted. The palette entry goes above the color, which puts equal ones side by side.
  for (let y = 0, i = 0; y < P.h; y++) { const row = Math.min(m.h - 1, ((y / P.h) * m.h) | 0) * m.w; for (let x = 0; x < P.w; x++, i++) { const c = at(m, x, y); all[i] = m.map[row + Math.min(m.w - 1, ((x / P.w) * m.w) | 0)] * 2 ** 24 + c[0] * 65536 + c[1] * 256 + c[2]; } }
  const by = sorted(all); let i = 0;
  return m.pal.map((s) => {
    const col: number[] = [], cnt: number[] = [], start = i; for (let was = -1; i < by.length && all[by[i]] >> 24 === s.i; i++) { const v = all[by[i]]; if (v !== was) { col.push(v); cnt.push(0); was = v; } cnt[cnt.length - 1]++; }
    const total = i - start, size = Math.min(total, Math.max(1, Math.ceil(total * 0.85))), n = Math.max(1, Math.min(k, size)), L = new Float64Array(col.length), D = new Uint32Array(col.length);
    col.forEach((v, e) => { const l = toLab((v >> 16) & 255, (v >> 8) & 255, v & 255); L[e] = l[0]; D[e] = Math.min(1, dist(l, s.lab) / 2) * (2 ** 30 - 1); });
    const near: number[] = []; let left = size; for (const e of sorted(D)) { if (left <= 0) break; cnt[e] = Math.min(cnt[e], left); left -= cnt[e]; near.push(e); }
    const light = sorted(Uint32Array.from(near, (e) => (1 - clamp(L[e])) * (2 ** 30 - 1))); let q = 0, used = 0;
    return Array.from({ length: n }, (_, p) => { const from = ((p * size) / n) | 0, want = Math.max((((p + 1) * size) / n) | 0, from + 1) - from, t = [0, 0, 0]; for (let need = want; need > 0; ) { const e = near[light[q]], v = col[e], take = Math.min(need, cnt[e] - used); t[0] += ((v >> 16) & 255) * take; t[1] += ((v >> 8) & 255) * take; t[2] += (v & 255) * take; need -= take; used += take; if (used === cnt[e]) { q++; used = 0; } } return t.map((v) => v / want) as RGB; });
  });
}
export const shadesin: Study = {
  id: "shadesin", dark: true, name: "Color breakdown", ...CARD, still: true,
  says: "Each column is a family of colors, as wide as its part of the picture. Inside each block are that color's real shades, from light to dark.",
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, bg = ground(m), ink = inkOn(bg), n = m.pal.length, cols = n > 4 ? 3 : 2, rows = Math.ceil(n / cols), rh = 62 * u, yb = h - 32 * u - rows * rh, H = o.framed ? h : yb - 26 * u, sh = shades(m, 14); fill(c, bg, w, h);
    let best = 0, who = m.pal[0], k = 0; const W = w - 96 * u, fs = blocks(m, 0, 0, w, H);
    for (const f of fs) for (const b of f.items) {
      const l = sh[b.s.i], d = toLab(...l[0])[0] - toLab(...l.at(-1)!)[0]; if (d > best && b.s.share > 0.05) { best = d; who = b.s; } l.forEach((s, i) => put(c, s, { x: b.x, w: b.w, y: b.y + (i * b.h) / l.length, h: b.h / l.length }));
      if (o.framed) continue; const cw = W / cols, X = 48 * u + ((k / rows) | 0) * cw, Y = yb + (k % rows) * rh; k++; c.fillStyle = css(b.s.rgb); c.beginPath(); c.roundRect(X, Y, 46 * u, 46 * u, 7 * u); c.fill(); text(c, cap(b.s.name), X + 60 * u, Y + 19 * u, 22 * u, ink, { bold: true, max: cw - 76 * u }); text(c, `${b.s.hex}   ${pct(b.s.share)}`, X + 60 * u, Y + 43 * u, 19 * u, ink, { a: 0.7 });
    }
    const a = fs[0], line = `The ${a.name} family is ${pct(a.share)} of the picture. ${best < 0.03 ? "Every color here is flat." : `${cap(who.name)} has the widest range of shades.`}`;
    return line;
  },
};
