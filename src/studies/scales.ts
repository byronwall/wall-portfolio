import type { Model, Swatch } from "../analyze.ts";
import { css, dist, hex, inkOn, shade, toLab } from "../color.ts";
import { smooth } from "../kit.ts";
import { canvas, cap, CARD, chose, ctxOf, fill, ground, picture, text, type Pick5, type Study } from "../study.ts";
import { combed, hueOrder } from "./apart.ts";
import { shades } from "./breakdown.ts";
import { ramp, STEPS } from "./system.ts";

/** The colors that say most about the picture: big or vivid, and unlike the ones already taken. */
function main(m: Model, n: number): Swatch[] {
  const o = [m.pal[0]], v = (s: Swatch) => (s.share + 0.004) ** 0.3 * (1 + 3 * s.C) * Math.min(...o.map((q) => dist(q.lab, s.lab)));
  while (o.length < n) { const q = m.pal.filter((s) => !o.includes(s)).sort((a, b) => v(b) - v(a))[0]; if (!q) break; o.push(q); }
  return hueOrder(o);
}
const LEFT = 182, TOP = 72, EDGE = 48, GAP = 9, CELL = (CARD.w - EDGE - LEFT) / STEPS.length - 2;
const rows = (m: Model, o: Pick5) => { const n = chose(o, "n", "8"); return main(m, n === "all" ? 99 : +n); };
export const scales: Study = {
  id: "scales", dark: true, name: "Color scales", group: "Use", ...CARD, still: true,
  says: "Every main color of the picture as a full scale, light to dark, with a code for each step. The dot marks the step that is the picture's own color.",
  // The swatches are square, so the picture is as tall as its rows need.
  dims: (m, o) => ({ w: CARD.w, h: Math.round(TOP + rows(m, o).length * (CELL + GAP) - GAP + EDGE) }),
  opts: [{ id: "n", name: "Colors", items: [["8", "Eight"], ["5", "Five"], ["all", "All"]] }, { id: "from", name: "Steps", items: [["built", "Even steps"], ["real", "Real shades only"]] }],
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, g = ground(m, 0.975, 0.006), ink = inkOn(g), real = chose(o, "from", "built") === "real", list = rows(m, o), M = EDGE * u, x0 = LEFT * u, cw = (w - M - x0) / STEPS.length, y0 = TOP * u, gap = GAP * u, rh = (CELL + GAP) * u, sh = real ? shades(m, STEPS.length) : []; fill(c, g, w, h);
    // The numbers stand on their columns, and each name is at the left of its row.
    if (!real) STEPS.forEach((s, i) => text(c, String(s), x0 + (i + 0.5) * cw, y0 - 11 * u, 18 * u, ink, { align: "center", bold: true, a: 0.7 })); else { text(c, "Lightest", x0, y0 - 11 * u, 18 * u, ink, { bold: true, a: 0.7 }); text(c, "Darkest", w - M, y0 - 11 * u, 18 * u, ink, { bold: true, a: 0.7, align: "right" }); }
    let count = 0;
    list.forEach((s, k) => {
      const y = y0 + k * rh, bh = rh - gap, l = real ? sh[s.i] : ramp(s.name, s.rgb).c, at = real ? l.reduce((b, q, i) => (Math.abs(q[1] - s.rgb[1]) < Math.abs(l[b][1] - s.rgb[1]) ? i : b), 0) : ramp(s.name, s.rgb).at, bw = (w - M - x0) / l.length; count += l.length;
      const words = cap(s.name).split(" "), f = Math.min(22 * u, bh * 0.36); words.forEach((t, i) => text(c, t, M, y + bh / 2 + f * 0.35 + (i - (words.length - 1) / 2) * f * 1.12, f, ink, { bold: true, max: x0 - M - 12 * u }));
      l.forEach((q, i) => { const x = x0 + i * bw, on = inkOn(q); c.fillStyle = css(q); c.beginPath(); c.roundRect(x + u, y, bw - 2 * u, bh, 4 * u); c.fill(); if (dist(toLab(...q), toLab(...g)) < 0.05) { c.strokeStyle = css(ink, 0.14); c.lineWidth = u; c.stroke(); } if (i === at) { c.fillStyle = css(on); c.beginPath(); c.arc(x + bw / 2, y + bh * 0.3, 5.5 * u, 0, 7); c.fill(); } text(c, hex(q), x + bw / 2, y + bh / 2 + Math.max(5.5 * u, bh * 0.14 + 5 * u * (bh < 80 * u ? 1 : 0)), Math.min(17 * u, bw * 0.195), on, { align: "center", a: 0.9, max: bw - 8 * u }); });
    });
    const line = real ? `${count} shades of ${list.length} colors, every one taken from the picture.` : `${count} shades built from ${list.length} colors.`; return line;
  },
};

/** Rows and columns for a number of pictures. */
const grid = (n: number) => { const cols = n < 4 ? n : n === 4 ? 2 : 3; return { cols, rows: Math.ceil(n / cols) }; };
export const spill: Study = {
  id: "spill", dark: true, name: "Spilled out", group: "Together", w: 1350, h: 1270, many: true, own: true, still: true,
  says: "A slice of each picture, with all of its colors running out to the right. Every row keeps its height, so you can see where in the picture each color comes from.",
  opts: [{ id: "cut", name: "Slice", items: [["narrow", "Narrow"], ["half", "Half"]] }],
  draw(c, _, o: { w: number; h: number; all: Model[] } & Pick5) {
    const { w, h, all } = o, u = w / 1350, g = ground(all[0], 0.965, 0.004), M = 40 * u, gp = 20 * u, { cols, rows } = grid(all.length), cw = (w - 2 * M - gp * (cols - 1)) / cols, ch = (h - M - 160 * u - gp * (rows - 1)) / rows; fill(c, g, w, h);
    all.forEach((m, i) => {
      const inRow = Math.min(cols, all.length - ((i / cols) | 0) * cols), W = (w - 2 * M - gp * (inRow - 1)) / inRow, X = M + (i % cols) * (W + gp), Y = M + ((i / cols) | 0) * (ch + gp), p = picture(m), k = ch / p.height, part = chose(o, "cut", "narrow") === "half" ? 0.5 : 0.32, sw = Math.min(cw * part, p.width * k), run = Math.min(cw * 0.16, p.width * k - sw);
      const { cv, edge, list } = combed(m, W - sw, ch, true, g); c.save(); c.beginPath(); c.roundRect(X, Y, W, ch, 10 * u); c.clip(); c.drawImage(cv as CanvasImageSource, X + sw, Y, W - sw, ch); c.lineWidth = 1.5 * u; c.lineJoin = "round"; edge.slice(0, -1).forEach((e, j) => { c.strokeStyle = css(shade((list[j].L < list[j + 1].L ? list[j] : list[j + 1]).rgb, -0.13), 0.7); c.beginPath(); e.forEach(([x, y], k) => { if (k % 3 === 0) c.lineTo(X + sw + x, Y + y); }); c.stroke(); });
      // The picture runs on a little and fades into its own colors.
      const t = canvas(sw + run, ch), q = ctxOf(t), from = (p.width - (sw + run) / k) / 2; q.imageSmoothingQuality = "high"; q.drawImage(p as CanvasImageSource, from, 0, (sw + run) / k, p.height, 0, 0, sw + run, ch);
      if (run > 1) { q.globalCompositeOperation = "destination-in"; const G = q.createLinearGradient(sw, 0, sw + run, 0); for (let j = 0; j <= 8; j++) G.addColorStop(j / 8, `rgba(0,0,0,${1 - smooth(0, 1, j / 8)})`); q.fillStyle = G; q.fillRect(0, 0, sw + run, ch); }
      c.drawImage(t as CanvasImageSource, X, Y); c.restore();
    });
    const line = `${all.length} picture${all.length === 1 ? "" : "s"} and every color in ${all.length === 1 ? "it" : "them"}, row by row.`;
    return line;
  },
};
