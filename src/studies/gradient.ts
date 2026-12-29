import { colorName, css, dist, hex, inkOn, toLab, type RGB } from "../color.ts";
import { bent, colorAt, cssOf, FREE, gradOf, paint, SHAPES, type Grad, type Line, type Stop } from "../grad.ts";
import type { Model } from "../analyze.ts";
import type { Ctx } from "../paint.ts";
import { canvas, cap, CARD, ctxOf, fill, ground, picture, text, type Study } from "../study.ts";

const name = (c: RGB) => colorName(toLab(...c));
function field(w: number, h: number, g: Grad) { const cv = canvas(w, h), c = ctxOf(cv), im = c.createImageData(cv.width, cv.height); paint(im.data, cv.width, cv.height, g); c.putImageData(im, 0, 0); return cv as CanvasImageSource; }
/** Where each label goes so that a straight line down from its stop meets it, and crosses no other label. Uses as few rows as it can. */
export function drops(X: number[], width: number, a: number, b: number, most: number): { k: number; rows: number; at: { x: number; row: number }[] } {
  const n = X.length, pad = width * 0.07;
  const fit = (R: number[], w: number) => {
    const l: number[] = [], lo: number[] = [], hi: number[] = [], last: number[] = [];
    for (let i = 0; i < n; i++) {
      let L = Math.max(a, Math.min(b - w, X[i] - w + pad)), H = Math.min(b - w, Math.max(a, X[i] - pad));
      for (let j = 0; j < n; j++) if (R[j] > R[i]) { if (j < i) L = Math.max(L, X[j] + pad); else H = Math.min(H, X[j] - pad - w); }
      if (last[R[i]] !== undefined) L = Math.max(L, last[R[i]] + pad * 1.4); if (L > H) return; lo[i] = l[i] = L; hi[i] = H; last[R[i]] = L + w;
    }
    // Everything fits as far left as it goes. Now move each one back under its stop.
    const next: number[] = []; for (let i = n - 1; i >= 0; i--) { l[i] = Math.max(lo[i], Math.min(hi[i], X[i] - w / 2, (next[R[i]] ?? Infinity) - pad * 1.4 - w)); next[R[i]] = l[i]; }
    return l;
  };
  for (const [rows, k] of [[1, 1], [2, 1], [2, 0.88], [3, 1], [3, 0.85], [4, 0.85], [4, 0.7], [6, 0.7], [12, 0.6]] as const) {
    if (rows > most) break; const all = n <= 6 ? rows ** n : rows <= 2 ? 2 ** n : 0;
    const tries = all && all < 5000 ? Array.from({ length: all }, (_, q) => X.map((_, i) => Math.floor(q / rows ** i) % rows)) : [X.map((_, i) => i % rows), X.map((_, i) => rows - 1 - (i % rows))];
    let won: { l: number[]; R: number[]; c: number } | undefined; for (const R of tries) { const l = fit(R, width * k); if (!l) continue; const c = R.reduce((t, r, i) => t + r * 0.4 + Math.abs(l[i] + (width * k) / 2 - X[i]) / width, 0); if (!won || c < won.c) won = { l, R, c }; }
    if (won) return { k, rows: Math.max(...won.R) + 1, at: won.l.map((x, i) => ({ x, row: won!.R[i] })) };
  }
  return { k: 0.6, rows: n, at: X.map((x, i) => ({ x: Math.max(a, x - width * 0.6 + pad), row: i })) };
}
/** The code and place of every stop, each at the foot of a straight line from its stop. Returns where the last row ends. */
function labels(c: Ctx, stops: Stop[], D: ReturnType<typeof drops>, x0: number, W: number, y: number, lh: number, size: number, ink: RGB, u: number) {
  stops.forEach((s, i) => { const { x, row } = D.at[i], X = Math.min(x0 + W - 0.8 * u, Math.max(x0 + 0.8 * u, x0 + (s.at / 100) * W)), Y = y + (row + 1) * lh; c.fillStyle = css(ink, 0.55); c.fillRect(X - 0.8 * u, y, 1.6 * u, Y - y - size * 0.82); text(c, hex(s.c), x, Y, size, ink, { bold: true }); const cw = c.measureText(hex(s.c)).width; text(c, `${s.at}%`, x + cw + size * 0.3, Y, size * 0.92, ink, { a: 0.7 }); });
  return y + D.rows * lh;
}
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
  id: "gradient", shows: true, name: "Gradient", ...CARD, own: true, dark: true, free: FREE,
  says: "One line across the picture, turned into a gradient. A stop goes wherever the color along the line changes most, at the place where it changes.",
  opts: [shapes(4, 5, 6, 7, 8, 9, 10, 11, 3, 2, 0, 1), { id: "n", name: "Most stops", plain: true, or: "5", items: [["2", "2"], ["3", "3"], ["5", "5"], ["8", "8"]] }],
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, gr = gradOf(m, o.set, o.seed), g = ground(m, 0.965, 0.006), ink = inkOn(g), F = Math.round(830 * u), { stops } = gr; fill(c, g, w, h); c.drawImage(field(w, F, gr), 0, 0);
    const y = F + 40 * u, box = map(c, m, 48 * u, y, 270 * u, 270 * u, u, [gr]), x0 = 48 * u + box.w + 40 * u, x1 = w - 48 * u, W = x1 - x0;
    for (let i = 0; i < W; i++) { c.fillStyle = css(colorAt(stops, (i / W) * 100)); c.fillRect(x0 + i, y, 1.6, 54 * u); }
    const D = drops(stops.map((s) => x0 + (s.at / 100) * W), 126 * u, x0, x1 + 4 * u, 12), lh = Math.min(25 * u, (100 * u) / D.rows), size = Math.min(19 * u * D.k, lh * 0.85), foot = labels(c, stops, D, x0, W, y + 54 * u, lh, size, ink, u);
    // The definition, whole: the CSS, and the numbers CSS has no word for.
    const words = `${cssOf(gr)}${bent(gr) ? `, ${gr.shape} bent ${gr.bend}% from ${gr.phase}` : ""}${gr.grain ? `, grain ${gr.grain}%` : ""}`.split(" "), fs = 19 * u; c.font = `500 ${fs}px 'Schibsted Grotesk'`; const rows = [""]; for (const t of words) { const q = rows.at(-1)! + (rows.at(-1) ? " " : "") + t; if (c.measureText(q).width > W && rows.at(-1)) rows.push(t); else rows[rows.length - 1] = q; }
    rows.slice(0, 5).forEach((r, i) => text(c, r, x0, foot + 46 * u + i * 27 * u, fs, ink, { a: 0.78, max: W }));
    const [a, b] = [name(stops[0].c), name(stops.at(-1)!.c)], line = `${cap(a)} to ${a === b ? "another " : ""}${b} in ${stops.length} stops, ${gr.shape === "round" ? "from the center out" : `at ${gr.angle}°`}.`; return line;
  },
};

/** Five shapes that look good side by side, one for each line. */
const MIX = ["silk", "horizon", "edge", "strands", "petals"];
export const gradients: Study = {
  id: "gradients", shows: true, name: "Five gradients", ...CARD, own: true, dark: true,
  says: "Five lines across the picture, each a gradient. The bars put every stop where the color really changes, not at even steps.",
  opts: [{ id: "shape", name: "Shape", items: [["mix", "Mixed"], ...shapes(4, 5, 6, 7, 8, 9, 10, 11, 2, 3, 0, 1).items] }],
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, g = ground(m, 0.965, 0.006), ink = inkOn(g), P = 14 * u, cw = (w - 96 * u - 4 * P) / 5, F = 716 * u, y1 = 48 * u + F + 64 * u, tall = 388 * u; fill(c, g, w, h);
    const all = [0, 1, 2, 3, 4].map((k) => gradOf(m, { ...o.set, bend: "60", shape: !o.set?.shape || o.set.shape === "mix" ? MIX[k] : o.set.shape }, o.seed, k)), box = map(c, m, 48 * u, y1, 300 * u, tall, u, all.map((q, k) => ({ line: q.line, n: k + 1 }))), x0 = 48 * u + box.w + 70 * u, x1 = w - 48 * u, W = x1 - x0, D = all.map((q) => drops(q.stops.map((s) => x0 + (s.at / 100) * W), 113 * u, x0, x1 + 4 * u, 12)), sum = D.reduce((t, d) => t + d.rows, 0), lh = Math.min(22 * u, (tall - 5 * 36 * u) / sum), rest = Math.min(26 * u, (tall - 5 * 28 * u - sum * lh) / 4); let y = y1;
    all.forEach((gr, k) => {
      const x = 48 * u + k * (cw + P); c.save(); c.beginPath(); c.roundRect(x, 48 * u, cw, F, 10 * u); c.clip(); c.drawImage(field(cw, F, gr), x, 48 * u, cw, F); c.restore();
      text(c, String(k + 1), x, y1 - 32 * u, 22 * u, ink, { bold: true }); text(c, gr.shape === "round" ? "round" : `${gr.angle}°`, x + cw, y1 - 32 * u, 20 * u, ink, { a: 0.7, align: "right" });
      text(c, String(k + 1), x0 - 18 * u, y + 22 * u, 22 * u, ink, { bold: true, align: "right" });
      for (let i = 0; i < W; i++) { c.fillStyle = css(colorAt(gr.stops, (i / W) * 100)); c.fillRect(x0 + i, y, 1.6, 28 * u); }
      y = labels(c, gr.stops, D[k], x0, W, y + 28 * u, lh, Math.min(17 * u * D[k].k, lh * 0.85), ink, u) + rest;
    });
    const far = all.map((q, k) => ({ k, q, d: Math.max(...q.stops.flatMap((a) => q.stops.map((b) => dist(toLab(...a.c), toLab(...b.c))))) })).reduce((a, b) => (b.d > a.d ? b : a)), line = `Line ${far.k + 1} crosses the most color, from ${name(far.q.stops[0].c)} to ${name(far.q.stops.at(-1)!.c)}.`;
    return line;
  },
};
