import { css, hue, inkOn, lch, toRgb, type RGB } from "../color.ts";
import { canvas, cap, CARD, ctxOf, fill, foot, ground, inside, nm, text, type Study } from "../study.ts";

export const deal: Study = {
  id: "deal", dark: true, still: true, name: "Dealt again", group: "Evidence", ...CARD,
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
