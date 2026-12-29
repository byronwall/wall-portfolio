import type { Model, Swatch } from "../analyze.ts";
import { clamp, css, dist, inkOn, mixLab, toRgb, type Lab } from "../color.ts";
import { rng, shuffle, smooth } from "../kit.ts";
import { canvas, cap, ctxOf, fill, ground, nm, pixels, text, wordsLast, type Study } from "../study.ts";
import { blot } from "./places.ts";
import { applyTexture, texture, type Tex } from "../textures.ts";

export const LAYOUTS = [["strips", "Strips"], ["bands", "Bands"], ["chart", "Chart"], ["blots", "Blots"]] as const;
export type Layout = (typeof LAYOUTS)[number][0] | "patch";
export const MOST = 5;
/** Five that differ in how they are made, for a picture nobody has picked for yet. */
const SETS = [["satin", "corduroy", "knit", "ikat", "cross"], ["cutpaper", "crumple", "card"], ["halftone", "engrave", "dither", "linocut"], ["ribbed", "mosaic", "leaded", "glaze", "block"], ["wood", "brushed", "pebble", "impasto", "crayon"]];
export const autoPicks = (m: Model, turn = 0) => { const r = rng(m.seed + turn * 7919 + 5); return shuffle(r, SETS.map((s) => s[Math.floor(r() * s.length)])); };

/** Four big colors and one loud one: enough to show how a texture carries a color, an edge and an accent. */
function cast(m: Model) {
  const big: Swatch[] = []; for (const s of m.pal) if (big.length < 4 && big.every((q) => dist(q.lab, s.lab) > 0.075)) big.push(s);
  for (const s of m.pal) if (big.length < 3 && !big.includes(s)) big.push(s);
  const rest = m.pal.filter((s) => !big.includes(s) && s.share > 0.002), hot = (rest.length ? rest : m.pal).map((s) => ({ s, v: s.C * 2 + Math.min(...big.map((b) => dist(b.lab, s.lab))) })).sort((a, b) => b.v - a.v)[0].s;
  return { big: big.sort((a, b) => a.y - b.y || b.L - a.L), hot };
}
/** One continuous field of the image's colors. Every panel shows its own part, so only the texture changes. */
function field(m: Model, asp: number) {
  const { big, hot } = cast(m), n = big.length, tot = big.reduce((t, s) => t + s.share ** 0.5, 0); let at = 0; const ends = big.map((s) => (at += s.share ** 0.5 / tot));
  return (u: number, v: number): Lab => { const y = v + Math.sin(u * 5.2 + 0.5) * 0.085 + Math.sin(u * 11 + 2) * 0.02; let l = big[0].lab; for (let i = 1; i < n; i++) l = mixLab(l, big[i].lab, smooth(ends[i - 1] - 0.022, ends[i - 1] + 0.022, y)); return Math.hypot((u - 0.56) * asp, v - 0.36) < Math.min(asp, 1) * 0.2 ? hot.lab : l; };
}
const wear = (m: Model, t: Tex | undefined, w: number, h: number, scale: number, f: (x: number, y: number) => ReturnType<typeof toRgb>, grain = 1) => { const c = canvas(w, h); pixels(ctxOf(c), w, h, f); if (t) applyTexture(c, m, t, scale, grain); return c as CanvasImageSource; };

export const survey: Study = {
  id: "survey", dark: true, name: "Five materials", w: 1080, h: 1350,
  says: "The same colors in up to five materials, side by side. Pick your own below, or draw again for another five.",
  dims: (m, { layout = "strips", picks }) => { const n = (picks?.length ? picks : autoPicks(m)).length; return layout === "patch" ? { w: 480, h: 360 } : layout === "strips" ? { w: 372 * n, h: 2048 } : layout === "blots" ? { w: 372 * clamp(m.pal.length, 1, 10), h: 2048 } : { w: 1080, h: 1350 }; },
  draw(c, m, { w, h, seed, picks, layout = "strips", grain = 1 }) {
    const ids = picks?.length ? picks : autoPicks(m, Math.round((seed - m.seed) / 7919)), T = ids.map(texture).filter((t): t is Tex => !!t).slice(0, MOST), n = T.length, L = Math.max(...cast(m).big.map((s) => s.L)), g = ground(m, L > 0.86 ? 0.15 : 0.965, 0.012), ink = inkOn(g);
    fill(c, g, w, h); const names = T.map((t) => t.name.toLowerCase()), line = n > 1 ? `The same colors in ${names.slice(0, -1).join(", ")} and ${names.at(-1)}.` : `These colors in ${names[0]}.`;
    if (layout === "patch") { const s = w / 480, f = field(m, w / h); c.drawImage(wear(m, T[0], w, h, s, (x, y) => toRgb(f(x / w, y / h)), 0.8 * grain), 0, 0); return line; }
    if (layout === "strips") {
      const s = h / 2048, sw = w / n, pad = 11 * s, top = 22 * s, ph = h - 132 * s, f = field(m, w / h);
      T.forEach((t, i) => { const x0 = Math.round(i * sw + pad), pw = Math.round(sw - pad * 2); c.drawImage(wear(m, t, pw, ph, s, (x, y) => toRgb(f((x0 + x) / w, y / ph)), grain), x0, top); text(c, t.name, x0 + 2 * s, h - 58 * s, 34 * s, ink, { bold: true, max: pw }); const q = [...cast(m).big, cast(m).hot], cw = pw / q.length; q.forEach((k, j) => { c.fillStyle = css(k.rgb); c.fillRect(x0 + j * cw, h - 38 * s, cw + 1, 16 * s); }); });
      return line;
    }
    const s = w / 1080;
    if (layout === "bands") {
      const pad = 40 * s, lw = 210 * s, bh = (h - pad * 2 - 14 * s * (n - 1)) / n, bw = w - pad * 2 - lw, f = field(m, bw / (h - pad * 2));
      T.forEach((t, i) => { const y0 = Math.round(pad + i * (bh + 14 * s)), hh = Math.round(bh); c.drawImage(wear(m, t, bw, hh, s, (x, y) => toRgb(f((y0 - pad + y) / (h - pad * 2), x / bw)), grain), pad + lw, y0); text(c, t.name, pad, y0 + 26 * s, 27 * s, ink, { bold: true, max: lw - 20 * s }); });
      return line;
    }
    if (layout === "chart") {
      const { big, hot } = cast(m), rows = [...big, hot, ...m.pal.filter((q) => !big.includes(q) && q !== hot)].slice(0, 7).sort((a, b) => b.L - a.L), pad = 40 * s, lw = 176 * s, top = 92 * s, gap = 12 * s, cw = (w - pad * 2 - lw - gap * (n - 1)) / n, ch = (h - top - pad - gap * (rows.length - 1)) / rows.length;
      T.forEach((t, i) => { const x0 = Math.round(pad + lw + i * (cw + gap)); text(c, t.name, x0, top - 24 * s, 24 * s, ink, { bold: true, max: cw }); rows.forEach((q, j) => { const nx = rows[(j + 1) % rows.length]; c.drawImage(wear(m, t, cw, ch, s, (x, y) => (x / cw + y / ch > 1.62 ? nx.rgb : q.rgb), grain), x0, Math.round(top + j * (ch + gap))); }); });
      rows.forEach((q, j) => { const y = top + j * (ch + gap); text(c, cap(nm(q)), pad, y + 24 * s, 25 * s, ink, { bold: true, max: lw - 14 * s }); text(c, q.hex, pad, y + 54 * s, 21 * s, ink, { a: 0.65 }); });
      return `${rows.length} colors, each in ${n === 1 ? names[0] : `the same ${n} textures`}.`;
    }
    // Blots: blotting paper has soft ramps on white, which is what lets a texture build tone.
    const bs = h / 2048, art = canvas(w, h), k = clamp(m.pal.length, 1, 10), sw = w / k; wordsLast(() => void blot.draw(ctxOf(art), m, { w, h, seed, r: rng(seed), all: [m] }), () => { T.forEach((t, i) => { const a = Math.round(Math.round((i * k) / n) * sw), b = Math.round(Math.round(((i + 1) * k) / n) * sw); if (b <= a) return; const part = canvas(b - a, h); ctxOf(part).drawImage(art as CanvasImageSource, -a, 0); applyTexture(part, m, t, bs, grain); ctxOf(art).drawImage(part as CanvasImageSource, a, 0); }); });
    c.drawImage(art as CanvasImageSource, 0, 0); T.forEach((t, i) => { const a = Math.round((i * k) / n), b = Math.round(((i + 1) * k) / n); if (b > a) text(c, t.name, a * sw + 24 * bs, 62 * bs, 36 * bs, [22, 22, 24], { bold: true, halo: true, max: (b - a) * sw - 44 * bs }); if (i) { c.fillStyle = css(g); c.fillRect(a * sw - 11 * bs, 0, 22 * bs, h); } });
    return `One color climbs each strip, printed in ${n === 1 ? names[0] : `${n} textures`}.`;
  },
};
