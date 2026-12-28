import { families, type Model, type Swatch } from "../analyze.ts";
import { css, hue, inkOn, lch, toLab, toRgb, type Lab, type RGB } from "../color.ts";
import { canvas, cap, CARD, ctxOf, fill, foot, ground, inside, nm, pct, STRIP, text, type Study } from "../study.ts";

/** Pixels of one color family, dark to light. */
function tones(m: Model, items: Swatch[]): Lab[] {
  const on = new Set(items.map((s) => s.i)), o: Lab[] = [], p = m.px; if (!p) return items.map((s) => s.lab).sort((a, b) => a[0] - b[0]);
  for (let y = 0; y < p.h; y += 3) for (let x = 0; x < p.w; x += 3) if (on.has(m.map[Math.min(m.h - 1, ((y * m.h) / p.h) | 0) * m.w + Math.min(m.w - 1, ((x * m.w) / p.w) | 0)])) { const i = (y * p.w + x) * 4; o.push(toLab(p.data[i], p.data[i + 1], p.data[i + 2])); }
  return o.sort((a, b) => a[0] - b[0]);
}
export const oneHue: Study = {
  id: "onehue", name: "Every shade of one", group: "Evidence", ...STRIP,
  says: "The strongest color family in the picture, from its darkest real shade to its lightest. Each strip is an equal part of those pixels.",
  strips: () => 8,
  draw(c, m, { w, h }) {
    const F = families(m).map((f) => ({ f, v: Math.sqrt(f.share) * (f.items.reduce((t, s) => t + s.C * s.share, 0) / f.share + 0.01) })).sort((a, b) => b.v - a.v)[0].f, T = tones(m, F.items), n = 8, u = h / 2048, sw = w / n;
    const of = Array.from({ length: n }, (_, k): Lab => { const a = Math.floor((k * T.length) / n), q = T.slice(a, Math.max(a + 1, Math.floor(((k + 1) * T.length) / n))), s: Lab = [0, 0, 0]; if (!q.length) return T[Math.min(a, T.length - 1)]; for (const l of q) l.forEach((v, i) => (s[i] += v / q.length)); return s; });
    const gap = Math.abs(of[n - 1][0] - of[0][0]), flat = gap < 0.02;
    of.forEach((l, k) => { const rgb = toRgb(l), x = Math.round(k * sw); c.fillStyle = css(rgb); c.fillRect(x, 0, Math.ceil(sw) + 1, h); const ink = inkOn(rgb); text(c, "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join(""), x + 26 * u, h - 44 * u, 34 * u, ink, { bold: true, max: sw - 40 * u }); if (!k) text(c, cap(F.name), x + 26 * u, 78 * u, 46 * u, ink, { bold: true, max: sw - 40 * u }); });
    return flat ? `${cap(F.name)} is ${pct(F.share)} of the picture, in one flat shade.` : `${cap(F.name)} is ${pct(F.share)} of the picture. Here is all of it, dark to light.`;
  },
};

export const deal: Study = {
  id: "deal", name: "Dealt again", group: "Evidence", ...CARD,
  says: "The same shapes with the hues passed round. The first is the picture as it was. In the rest, every color hands its hue to the next, while light stays light and dark stays dark.",
  draw(c, m, { w, h }) {
    const u = w / 1080, g = ground(m, 0.965, 0.006), ink = inkOn(g), wide = m.w >= m.h, cols = wide ? 2 : 3, rows = 6 / cols, M = 48 * u, gp = 28 * u, cw = (w - 2 * M - gp * (cols - 1)) / cols, ch = (h - 150 * u - M) / rows; fill(c, g, w, h);
    const n = m.pal.length, live = m.pal.filter((s) => s.share > 0.002).sort((a, b) => hue(a.lab) - hue(b.lab)), at = new Map(live.map((s, i) => [s.i, i]));
    /** Color i takes the hue and strength of the one k places round the wheel, and keeps most of its own lightness. */
    const turned = (k: number): RGB[] => m.pal.map((s) => { const i = at.get(s.i); if (!k || i === undefined) return s.rgb; const q = live[(i + k) % live.length]; return toRgb(lch(s.L * 0.72 + q.L * 0.28, Math.min(q.C, 0.24), q.H)); });
    const steps = [0, 1, 2, 3, 4, 5].map((k) => Math.round((k * live.length) / 6));
    steps.forEach((k, j) => { const im = canvas(m.w, m.h), x = ctxOf(im), d = x.createImageData(m.w, m.h), P = turned(k); m.map.forEach((v, i) => d.data.set([P[v][0], P[v][1], P[v][2], 255], i * 4)); x.putImageData(d, 0, 0); const b = inside(m, 0, 0, cw, ch - 62 * u), X = (w - cols * b.w - (cols - 1) * gp) / 2 + (j % cols) * (b.w + gp), Y = M + ((j / cols) | 0) * ch; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(im as CanvasImageSource, X, Y, b.w, b.h);
      const L = [...m.pal].slice(0, 12); L.forEach((s, i) => { c.fillStyle = css(P[s.i]); c.fillRect(X + (i * b.w) / L.length, Y + b.h + 8 * u, b.w / L.length + 0.6, 14 * u); }); if (!j) text(c, "As it was", X, Y + b.h + 46 * u, 19 * u, ink, { a: 0.7 }); });
    const big = m.pal[0], to = live.length > 1 ? live[((at.get(big.i) ?? 0) + steps[1]) % live.length] : big, line = n < 2 ? "One color has nowhere else to go." : steps[1] && to !== big ? `${cap(nm(big))} holds the most room. In the second it takes the hue of ${nm(to)}.` : `${live.length} colors, moved round.`;
    foot(c, { w, h } as never, "Dealt again", line, g); return line;
  },
};
