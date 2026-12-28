import { colorName, css, dist, hex, inkOn, toLab, type RGB } from "../color.ts";
import { bent, colorAt, cssOf, FREE, gradOf, paint, SHAPES, type Grad, type Line, type Stop } from "../grad.ts";
import type { Model } from "../analyze.ts";
import type { Ctx } from "../paint.ts";
import { canvas, cap, CARD, ctxOf, fill, foot, ground, picture, text, type Study } from "../study.ts";

const name = (c: RGB) => colorName(toLab(...c));
function field(w: number, h: number, g: Grad) { const cv = canvas(w, h), c = ctxOf(cv), im = c.createImageData(cv.width, cv.height); paint(im.data, cv.width, cv.height, g); c.putImageData(im, 0, 0); return cv as CanvasImageSource; }
/** Moves labels apart along one axis, and keeps them between two ends. */
function apart(want: number[], gap: number, a: number, b: number) { const o = [...want]; for (let i = 0; i < o.length; i++) o[i] = Math.max(o[i], i ? o[i - 1] + gap : a); for (let i = o.length - 1; i >= 0; i--) o[i] = Math.min(o[i], i < o.length - 1 ? o[i + 1] - gap : b); return o; }
/** The picture, with the lines the gradients came from. */
function map(c: Ctx, m: Model, x: number, y: number, W: number, H: number, u: number, ls: { line: Line; stops?: Stop[]; n?: number }[]) {
  const k = Math.min(W / m.w, H / m.h), w = m.w * k, h = m.h * k; c.imageSmoothingQuality = "high"; c.drawImage(picture(m) as CanvasImageSource, x, y, w, h);
  for (const { line: [a, b, d, e], stops, n } of ls) {
    const X = (t: number) => x + (a + (d - a) * t) * w, Y = (t: number) => y + (b + (e - b) * t) * h; c.lineCap = "round";
    for (const [q, s] of [[7 * u, "rgba(0,0,0,.4)"], [3.5 * u, "#fff"]] as const) { c.lineWidth = q; c.strokeStyle = s; c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(1), Y(1)); c.stroke(); }
    stops?.forEach((s) => { c.beginPath(); c.arc(X(s.at / 100), Y(s.at / 100), 8.5 * u, 0, 7); c.fillStyle = css(s.c); c.fill(); c.lineWidth = 3 * u; c.strokeStyle = "#fff"; c.stroke(); });
    if (n) { c.beginPath(); c.arc(X(0), Y(0), 14 * u, 0, 7); c.fillStyle = "#fff"; c.fill(); text(c, String(n), X(0), Y(0) + 6.5 * u, 19 * u, "#1c1c1a", { bold: true, align: "center" }); }
  }
  return { w, h };
}
const shapes = (...l: number[]) => ({ id: "shape", name: "Shape", items: l.map((i) => SHAPES[i]) });

export const gradient: Study = {
  id: "gradient", name: "Gradient", group: "Use", ...CARD, own: true, dark: true, free: FREE,
  says: "One line across the picture, turned into a gradient. A stop goes wherever the color along the line changes most, at the place where it changes.",
  opts: [shapes(3, 2, 0, 1), { id: "n", name: "Most stops", or: "5", items: [["2", "2"], ["3", "3"], ["5", "5"], ["8", "8"]] }],
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, gr = gradOf(m, o.set, o.seed), g = ground(m, 0.965, 0.006), ink = inkOn(g), F = Math.round(830 * u), { stops } = gr; fill(c, g, w, h); c.drawImage(field(w, F, gr), 0, 0);
    const y = F + 40 * u, box = map(c, m, 48 * u, y, 270 * u, 270 * u, u, [gr]), x0 = 48 * u + box.w + 40 * u, x1 = w - 48 * u, W = x1 - x0;
    for (let i = 0; i < W; i++) { c.fillStyle = css(colorAt(stops, (i / W) * 100)); c.fillRect(x0 + i, y, 1.6, 54 * u); }
    const size = Math.min(19 * u, (W / stops.length) * 0.21), half = size * 2.15, lx = apart(stops.map((s) => x0 + (s.at / 100) * W), half * 2 + 6 * u, x0 + half, x1 - half);
    stops.forEach((s, i) => { const X = x0 + (s.at / 100) * W; c.strokeStyle = css(ink, 0.55); c.lineWidth = 2 * u; c.beginPath(); c.moveTo(X, y + 54 * u); c.lineTo(X, y + 64 * u); c.lineTo(lx[i], y + 78 * u); c.stroke(); text(c, hex(s.c), lx[i], y + 102 * u, size, ink, { bold: true, align: "center" }); text(c, `${s.at}%`, lx[i], y + 126 * u, size, ink, { align: "center", a: 0.7 }); });
    // The definition, whole: the CSS, and the numbers CSS has no word for.
    const words = `${cssOf(gr)}${bent(gr) ? `, ${gr.shape} bent ${gr.bend}% from ${gr.phase}` : ""}${gr.grain ? `, grain ${gr.grain}%` : ""}`.split(" "), fs = 19 * u; c.font = `500 ${fs}px 'Schibsted Grotesk'`; const rows = [""]; for (const t of words) { const q = rows.at(-1)! + (rows.at(-1) ? " " : "") + t; if (c.measureText(q).width > W && rows.at(-1)) rows.push(t); else rows[rows.length - 1] = q; }
    rows.slice(0, 5).forEach((r, i) => text(c, r, x0, y + 172 * u + i * 27 * u, fs, ink, { a: 0.78, max: W }));
    const [a, b] = [name(stops[0].c), name(stops.at(-1)!.c)], line = `${cap(a)} to ${a === b ? "another " : ""}${b} in ${stops.length} stops, ${gr.shape === "round" ? "from the center out" : `at ${gr.angle}°`}.`; foot(c, o, "Gradient", line, g); return line;
  },
};

export const gradients: Study = {
  id: "gradients", name: "Five gradients", group: "Use", ...CARD, own: true, dark: true,
  says: "Five lines across the picture, each a gradient. The bars put every stop where the color really changes, not at even steps.",
  opts: [shapes(2, 3, 0, 1)],
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, g = ground(m, 0.965, 0.006), ink = inkOn(g), P = 14 * u, cw = (w - 96 * u - 4 * P) / 5, F = 690 * u, y1 = 48 * u + F + 46 * u, B = 214 * u; fill(c, g, w, h);
    const all = [0, 1, 2, 3, 4].map((k) => gradOf(m, { shape: "waves", ...o.set, bend: "60" }, o.seed, k));
    all.forEach((gr, k) => {
      const x = 48 * u + k * (cw + P); c.save(); c.beginPath(); c.roundRect(x, 48 * u, cw, F, 10 * u); c.clip(); c.drawImage(field(cw, F, gr), x, 48 * u, cw, F); c.restore();
      text(c, String(k + 1), x, y1 - 14 * u, 22 * u, ink, { bold: true }); text(c, gr.shape === "round" ? "round" : `${gr.angle}°`, x + cw, y1 - 14 * u, 20 * u, ink, { a: 0.7, align: "right" });
      for (let i = 0; i < B; i++) { c.fillStyle = css(colorAt(gr.stops, (i / B) * 100)); c.fillRect(x, y1 + i, 40 * u, 1.6); }
      const ly = apart(gr.stops.map((s) => y1 + (s.at / 100) * B), 40 * u, y1 + 8 * u, y1 + B - 14 * u);
      gr.stops.forEach((s, i) => { const Y = y1 + (s.at / 100) * B; c.strokeStyle = css(ink, 0.5); c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(x + 40 * u, Y); c.lineTo(x + 47 * u, Y); c.lineTo(x + 56 * u, ly[i]); c.stroke(); text(c, hex(s.c), x + 62 * u, ly[i] + 6 * u, 18 * u, ink, { bold: true, max: cw - 62 * u }); text(c, `${s.at}%`, x + 62 * u, ly[i] + 24 * u, 15.5 * u, ink, { a: 0.7 }); });
    });
    const y2 = y1 + B + 36 * u, box = map(c, m, 48 * u, y2, 420 * u, h - y2 - 40 * u, u, all.map((q, k) => ({ line: q.line, n: k + 1 }))), far = all.map((q, k) => ({ k, q, d: Math.max(...q.stops.flatMap((a) => q.stops.map((b) => dist(toLab(...a.c), toLab(...b.c))))) })).reduce((a, b) => (b.d > a.d ? b : a)), x = 48 * u + box.w + 36 * u, line = `Line ${far.k + 1} crosses the most color, from ${name(far.q.stops[0].c)} to ${name(far.q.stops.at(-1)!.c)}.`;
    text(c, "Five gradients", x, h - 78 * u, 34 * u, ink, { bold: true, max: w - 48 * u - x }); text(c, line, x, h - 42 * u, 23 * u, ink, { a: 0.68, max: w - 48 * u - x }); return line;
  },
};
