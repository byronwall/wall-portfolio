import type { Model } from "../analyze.ts";
import { css, dist, shade } from "../color.ts";
import { between, noise } from "../kit.ts";
import { cap, CARD, chose, fill, ground, label, nm, type Study } from "../study.ts";

const X = 108, Y = 135;
export const RUGS: [string, string][] = [["auto", "Auto"], ["kilim", "Stripes"], ["medallion", "Medallion"], ["diamonds", "Diamonds"], ["patch", "Tiles"], ["mirror", "Mirrored"]];
const SAYS: Record<string, string> = {
  kilim: "Every stripe is one slice of the picture, top to bottom, in its two main colors", medallion: "The rings run from the picture's edge in to its middle", diamonds: "Every diamond holds the three main colors of its own place in the picture",
  patch: "Every tile holds the main colors of its own place in the picture", mirror: "The field is the middle of the picture, mirrored",
};
/** Colors in one part of the picture, most first. The second one always differs enough to see. */
const seen = new WeakMap<Model, Map<string, number[]>>();
function here(m: Model, x0: number, y0: number, x1: number, y1: number) {
  const at = [x0, y0, x1, y1].join(), had = seen.get(m) ?? new Map<string, number[]>(); seen.set(m, had); const old = had.get(at); if (old) return old;
  const n = m.pal.map(() => 0); for (let y = Math.floor(y0 * m.h); y < Math.max(y1 * m.h, Math.floor(y0 * m.h) + 1) && y < m.h; y++) for (let x = Math.floor(x0 * m.w); x < Math.max(x1 * m.w, Math.floor(x0 * m.w) + 1) && x < m.w; x++) n[m.map[y * m.w + x]]++;
  const o = three(m, n); had.set(at, o); return o;
}
function three(m: Model, n: number[]): number[] {
  const o = n.map((v, i) => ({ i, v: v * (1 + m.pal[i].C * 1.5) })).sort((a, b) => b.v - a.v).map((q) => q.i), a = o[0], far = (i: number, l: number[]) => Math.min(...l.map((j) => dist(m.pal[i].lab, m.pal[j].lab)));
  const b = o.find((i) => i !== a && n[i] > 0 && far(i, [a]) > 0.12) ?? [...o].sort((p, q) => far(q, [a]) - far(p, [a]))[0], c = o.find((i) => i !== a && i !== b && n[i] > 0 && far(i, [a, b]) > 0.09) ?? b; return [a, b, c];
}
/** What suits this picture: rows of one color, one thing in the middle, or many small patches. */
export function suits(m: Model) {
  let row = 0; for (let y = 0; y < m.h; y++) { const n = m.pal.map(() => 0); for (let x = 0; x < m.w; x++) n[m.map[y * m.w + x]]++; row += Math.max(...n) / m.w / m.h; }
  const mid = here(m, 0.35, 0.35, 0.65, 0.65)[0], n = m.pal.map(() => 0); m.map.forEach((v, i) => { const x = i % m.w, y = (i / m.w) | 0; if (x < m.w * 0.1 || x > m.w * 0.9 || y < m.h * 0.1 || y > m.h * 0.9) n[v]++; });
  return row > 0.56 ? "kilim" : dist(m.pal[mid].lab, m.pal[n.indexOf(Math.max(...n))].lab) > 0.16 ? "medallion" : m.blobs.length > 260 ? "diamonds" : "patch";
}
const mod = (a: number, b: number) => ((a % b) + b) % b;
/** Small figures, 0 to 2, drawn from the middle of a tile. s and t are whole knots from the center. */
const FIG: ((s: number, t: number, R: number) => number)[] = [
  (s, t, R) => { const d = Math.abs(s) + Math.abs(t); return d < R * 0.3 ? 2 : d < R * 0.8 ? 1 : 0; }, // diamond
  (s, t, R) => { const a = Math.abs(s), b = Math.abs(t); return Math.max(a, b) < R * 0.24 ? 2 : (a < R * 0.24 || b < R * 0.24) && Math.max(a, b) < R * 0.8 ? 1 : 0; }, // cross
  (s, t, R) => { const a = Math.abs(s), b = Math.abs(t); return a + b < R * 0.34 ? 2 : Math.min(Math.max(a, b), (a + b) * 0.72) < R * 0.66 ? 1 : 0; }, // eight sides
  (s, t, R) => { const d = Math.abs(s) + Math.abs(t); return d < R * 1.5 ? [0, 1, 0, 2][mod(Math.floor(d / Math.max(2, R * 0.24)), 4)] : 0; }, // nested
  (s, t, R) => { const a = Math.abs(s), b = Math.abs(t), h = Math.abs(a - b) < R * 0.2 && Math.max(a, b) < R * 0.8; return a + b < R * 0.35 ? 2 : h || (Math.min(a, b) < 1 && Math.max(a, b) < R * 0.85) ? 1 : 0; }, // star
  (s, t, R) => { const b = t + R * 0.7; return b > 0 && Math.abs(s) < (R * 1.4 - b) * 0.55 ? (mod(Math.floor(b), 5) < 2 ? 2 : 1) : 0; }, // tree
];
/** Repeats for a border or a stripe: s runs along it, t across it, from 0 to 1. */
const RUN: ((s: number, t: number, k: number) => number)[] = [
  (s, t, k) => { const P = k * 1.5, z = Math.abs(mod(s, P) - P / 2) / (P / 2); return Math.abs(z - t) < 0.24 ? 1 : 0; }, // zigzag
  (s, t, k) => { const P = k * 1.2, z = Math.abs(mod(s, P) - P / 2) / (P / 2) + Math.abs(t - 0.5) * 2; return z < 0.34 ? 2 : z < 0.86 ? 1 : 0; }, // diamonds
  (s, t, k) => { const P = k, z = Math.abs(mod(s, P) - P / 2) / (P / 2); return z < 1 - t ? 1 : 0; }, // teeth
  (s, t, k) => { const P = k * 0.8; return Math.abs(t - 0.5) < 0.24 && Math.abs(mod(s, P) - P / 2) < P * 0.27 ? 1 : 0; }, // blocks
  (s, t, k) => { const P = k * 2, q = mod(s, P) / P; return t < 0.26 || (q < 0.18 && t < 0.8) || (t > 0.54 && t < 0.8 && q < 0.6) || (q > 0.42 && q < 0.6 && t > 0.34) ? 1 : 0; }, // key
];
export const rug: Study = {
  id: "rug", dark: true, name: "Rug", group: "Made things", ...CARD, opts: [{ id: "pattern", name: "Pattern", items: RUGS }],
  says: "Auto picks the pattern that suits the picture. Every part takes its colors from its own place.",
  draw(c, m, o) {
    const { w, h, r } = o, kind = chose(o, "pattern", "auto"), u = w / 1080, g = ground(m, 0.9, 0.014), K = new Uint8Array(X * Y), type = kind === "auto" ? suits(m) : kind; fill(c, g, w, h);
    const deep = [here(m, 0, 0, 1, 0.12), here(m, 0, 0.88, 1, 1), here(m, 0, 0, 0.12, 1), here(m, 0.88, 0, 1, 1)], rim = three(m, m.pal.map((s) => deep.filter((d) => d[0] === s.i).length * 3 + deep.filter((d) => d[1] === s.i).length + s.share)), whole = three(m, m.pal.map((s) => s.share)), turn = m.seed % RUN.length;
    // Every rug has a plain edge, one patterned border and a thin guard; its colors come from the edge of the picture.
    const B = type === "medallion" ? 21 : type === "kilim" ? 8 : 15, put = (x: number, y: number, v: number) => { K[y * X + x] = v; }, cx = (X - 1) / 2, cy = (Y - 1) / 2;
    for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
      const dx = Math.min(x, X - 1 - x), dy = Math.min(y, Y - 1 - y), e = Math.min(dx, dy), s = dx < dy ? y - cy : x - cx;
      if (e < B) {
        if (type === "kilim") { put(x, y, e < 3 ? rim[0] : e < 5 ? rim[1] : rim[0]); continue; }
        const mainW = type === "medallion" ? 11 : 9, a = 3; put(x, y, e < a ? rim[0] : e === a ? rim[1] : e < a + 1 + mainW ? [rim[0], rim[1], rim[2]][RUN[turn](s, (e - a - 1) / (mainW - 1), mainW)] : type === "medallion" && e > a + 2 + mainW ? [whole[1], whole[0]][mod(Math.floor(s), 4) < 2 ? 1 : 0] : rim[2]); continue;
      }
      const W = X - 2 * B, H = Y - 2 * B, fx = x - B, fy = y - B, U = (fx + 0.5) / W, V = (fy + 0.5) / H;
      if (type === "mirror") put(x, y, label(m, 0.5 + Math.abs(U - 0.5) * 0.6, 0.5 - Math.abs(V - 0.5) * 0.7));
      else if (type === "kilim") {
        // Wide patterned stripes with thin plain ones between them.
        const n = 9, sh = H / n, k = Math.min(n - 1, Math.floor(fy / sh)), t = (fy - k * sh) / sh, [a, b, d] = here(m, 0, k / n, 1, (k + 1) / n);
        put(x, y, t < 0.13 ? d : t > 0.87 ? b : [a, b, d][RUN[(k * 2 + turn) % RUN.length](x - cx, (t - 0.13) / 0.74, sh * 0.74)]);
      } else if (type === "medallion") {
        const S = Math.abs(x - cx) / (W / 2), T = Math.abs(y - cy) / (H / 2), d = Math.max(S * 0.96 + T * 0.96, Math.max(S, T) * 1.28), step = Math.floor(d * 13) / 13, near = here(m, 0.5 - step * 0.42, 0.5 - step * 0.42, 0.5 + step * 0.42, 0.5 + step * 0.42);
        const cS = 1 - S, cT = 1 - T, q = cS * 1.05 + cT * 1.3; // quarter figures in the corners
        if (d < 1) { const ring = Math.floor(d * 13); put(x, y, ring < 2 ? near[2] : ring % 4 === 0 ? near[1] : ring % 4 === 2 && mod(Math.floor(Math.atan2(y - cy, x - cx) * 9), 2) ? near[2] : near[0]); }
        else if (q < 0.62) { const ring = Math.floor(q * 14), l = here(m, x < cx ? 0 : 0.8, y < cy ? 0 : 0.8, x < cx ? 0.2 : 1, y < cy ? 0.2 : 1); put(x, y, ring % 3 === 2 ? l[1] : ring < 3 ? l[2] : l[0]); }
        else put(x, y, [whole[0], whole[1], whole[2]][FIG[0](mod(x - cx + 5.5, 11) - 5.5, mod(y - cy + 5.5, 11) - 5.5, 3)]);
      } else {
        const nx = type === "diamonds" ? 5 : 4, ny = type === "diamonds" ? 6 : 5, tw = W / nx, th = H / ny, i = Math.min(nx - 1, Math.floor(fx / tw)), j = Math.min(ny - 1, Math.floor(fy / th)), s2 = fx + 0.5 - (i + 0.5) * tw, t2 = fy + 0.5 - (j + 0.5) * th;
        if (type === "patch") { const l = here(m, i / nx, j / ny, (i + 1) / nx, (j + 1) / ny), eg = Math.min(tw / 2 - Math.abs(s2), th / 2 - Math.abs(t2)); put(x, y, eg < 1.1 ? rim[0] : l[FIG[(i * 5 + j * 3 + m.seed) % FIG.length](s2, t2, tw / 2 - 1)]); }
        else {
          // A lattice of diamonds: the ones between the rows take the colors of the place between.
          const a = Math.abs(s2) / tw + Math.abs(t2) / th, inn = a < 0.5, I = inn ? i + 0.5 : i + (s2 < 0 ? 0 : 1), J = inn ? j + 0.5 : j + (t2 < 0 ? 0 : 1), d = (inn ? a : 1 - a) * 2, l = here(m, Math.max(0, (I - 0.5) / nx), Math.max(0, (J - 0.5) / ny), Math.min(1, (I + 0.5) / nx), Math.min(1, (J + 0.5) / ny)); put(x, y, d > 0.86 ? rim[0] : d > 0.62 ? l[0] : d > 0.46 ? l[1] : d > 0.2 ? l[0] : l[2]);
        }
      }
    }
    // A color with no place yet becomes beads on the thin line inside the edge.
    const has = new Set(K), rest = m.pal.filter((s) => !has.has(s.i)), at = type === "kilim" ? 4 : 3;
    if (rest.length) for (let y = at; y < Y - at; y++) for (let x = at; x < X - at; x++) { const dx = Math.min(x, X - 1 - x), dy = Math.min(y, Y - 1 - y); if (Math.min(dx, dy) !== at) continue; const s = dx < dy ? y : x, k = Math.floor(s / 4); if (mod(s, 4) < 2) put(x, y, rest[k % rest.length].i); }
    const x0 = 70 * u, y0 = 78 * u, kw = (w - 2 * x0) / X, kh = (h - y0 - 206 * u) / Y;
    c.fillStyle = "rgba(0,0,0,.2)"; c.fillRect(x0 + 6 * u, y0 + 9 * u, kw * X, kh * Y);
    for (const top of [true, false]) for (let i = 0; i < 216; i++) { const x = x0 + ((i + 0.5) / 216) * kw * X, y = top ? y0 : y0 + kh * Y, s = top ? -1 : 1; c.strokeStyle = css(shade(ground(m, 0.93, 0.02), (r() - 0.5) * 0.12)); c.lineWidth = 2.6 * u; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + between(r, -5, 5) * u, y + s * 18 * u, x + between(r, -8, 8) * u, y + s * between(r, 26, 38) * u); c.stroke(); }
    for (let y = 0; y < Y; y++) { const ab = (noise(y * 0.13, 3, 5) - 0.5) * 0.035; for (let x = 0; x < X; x++) { const p = shade(m.pal[K[y * X + x]].rgb, (r() - 0.5) * 0.045 + ab), px = x0 + x * kw, py = y0 + y * kh; c.fillStyle = css(p); c.fillRect(px, py, kw + 0.5, kh + 0.5); c.fillStyle = css(shade(p, -0.09), 0.7); c.fillRect(px, py + kh * 0.78, kw + 0.5, kh * 0.24); c.fillStyle = css(shade(p, 0.07), 0.55); c.fillRect(px + kw * 0.2, py + kh * 0.1, kw * 0.22, kh * 0.5); } }
    const line = `${SAYS[type]}. ${cap(nm(m.pal[rim[0]]))} at the edge.`; return line;
  },
};
