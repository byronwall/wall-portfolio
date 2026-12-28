import type { Blob, Model, Swatch } from "../analyze.ts";
import { clamp, css, dist, inkOn, lch, lerp, mixLab, shade, toLab, toRgb, type Lab, type RGB } from "../color.ts";
import { between, fbm, noise } from "../kit.ts";
import type { Ctx } from "../paint.ts";
import { canvas, cap, CARD, chain, ctxOf, fill, foot, ground, nm, pct, SQUARE, STRIP, text, touching, type Study } from "../study.ts";
import { pulls } from "./evidence.ts";

type Pt = [number, number];
/** The edge of one region as a closed, smoothed path in map cells. */
function outline(m: Model, b: Blob, want = 90): Pt[] {
  const { w } = m, bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1, P = 3, W = bw + P * 2, H = bh + P * 2; let g = new Float32Array(W * H);
  // Find this region, not its color: flood from cells in its box until the size matches.
  const seen = new Uint8Array(bw * bh);
  for (let s = 0; s < seen.length; s++) {
    if (seen[s] || m.map[(b.y0 + ((s / bw) | 0)) * w + b.x0 + (s % bw)] !== b.c) continue; const st = [s], c: number[] = []; seen[s] = 1;
    while (st.length) { const i = st.pop()!, x = i % bw; c.push(i); for (const q of [x ? i - 1 : -1, x < bw - 1 ? i + 1 : -1, i - bw, i + bw]) if (q >= 0 && q < seen.length && !seen[q] && m.map[(b.y0 + ((q / bw) | 0)) * w + b.x0 + (q % bw)] === b.c) { seen[q] = 1; st.push(q); } }
    if (c.length === b.n) { c.forEach((i) => (g[(((i / bw) | 0) + P) * W + (i % bw) + P] = 1)); break; }
  }
  for (let p = 0; p < (b.n > 60 ? 2 : 1); p++) { const o = new Float32Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += g[(y + j) * W + x + i]; o[y * W + x] = s / 9; } g = o; }
  // Marching squares: directed edges, solid on the left, then joined into loops.
  const T = b.n < 12 ? 0.3 : 0.45, next = new Map<string, Pt>(), key = (p: Pt) => p[0].toFixed(3) + "," + p[1].toFixed(3), v = (x: number, y: number) => g[y * W + x], mid = (x: number, y: number, X: number, Y: number): Pt => { const a = v(x, y), z = v(X, Y), t = (T - a) / (z - a || 1); return [x + (X - x) * t, y + (Y - y) * t]; };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const k = (v(x, y) >= T ? 1 : 0) | (v(x + 1, y) >= T ? 2 : 0) | (v(x + 1, y + 1) >= T ? 4 : 0) | (v(x, y + 1) >= T ? 8 : 0); if (!k || k === 15) continue;
    const t = () => mid(x, y, x + 1, y), r = () => mid(x + 1, y, x + 1, y + 1), d = () => mid(x, y + 1, x + 1, y + 1), l = () => mid(x, y, x, y + 1);
    const E: Record<number, [() => Pt, () => Pt][]> = { 1: [[t, l]], 2: [[r, t]], 3: [[r, l]], 4: [[d, r]], 5: [[t, l], [d, r]], 6: [[d, t]], 7: [[d, l]], 8: [[l, d]], 9: [[t, d]], 10: [[r, t], [l, d]], 11: [[r, d]], 12: [[l, r]], 13: [[t, r]], 14: [[l, t]] };
    for (const [p, q] of E[k]) next.set(key(p()), q());
  }
  let best: Pt[] = [], ba = 0;
  while (next.size) { const [k0] = next.keys(), loop: Pt[] = []; let k = k0; for (let q = next.get(k); q; q = next.get(k)) { loop.push(q); next.delete(k); k = key(q); } const a = Math.abs(area(loop)); if (a > ba) { ba = a; best = loop; } }
  if (best.length < 3) best = [[P, P], [P + bw, P], [P + bw, P + bh], [P, P + bh]];
  let o = even(best, want); for (let i = 0; i < 2; i++) o = o.map((p, i) => { const a = o[(i + o.length - 1) % o.length], z = o[(i + 1) % o.length]; return [p[0] * 0.5 + (a[0] + z[0]) * 0.25, p[1] * 0.5 + (a[1] + z[1]) * 0.25]; });
  return o.map(([x, y]) => [x - P + b.x0 + 0.5, y - P + b.y0 + 0.5]);
}
const area = (p: Pt[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const middle = (p: Pt[]): Pt => { const A = area(p) || 1e-6; let x = 0, y = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length], c = a[0] * b[1] - b[0] * a[1]; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; }); return [x / (6 * A), y / (6 * A)]; };
/** Points at even steps along a closed path. */
function even(p: Pt[], n: number): Pt[] { const L = [0]; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }); const o: Pt[] = []; let j = 0; for (let i = 0; i < n; i++) { const t = (L[p.length] * i) / n; while (j < p.length - 1 && L[j + 1] < t) j++; const k = (t - L[j]) / (L[j + 1] - L[j] || 1), a = p[j], b = p[(j + 1) % p.length]; o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } return o; }
const path = (c: Ctx, p: Pt[]) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
const soft = (c: Ctx, p: Pt[]) => { c.beginPath(); p.forEach((a, i) => { const b = p[(i + 1) % p.length], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; i ? c.quadraticCurveTo(a[0], a[1], x, y) : c.moveTo(x, y); }); const a = p[0], b = p[1]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); c.closePath(); };
/** A color of the picture's own hue at another lightness, for grounds. */
const hush = (s: Swatch, L: number, C = 0.05) => toRgb(lch(L, Math.min(s.C, C), s.H));
const biggest = (m: Model, i: number) => m.blobs.find((b) => b.c === i)!;
const patches = (m: Model, i: number) => m.blobs.filter((b) => b.c === i && b.n >= 3).length || 1;
const many = (n: number, one: string, more = one + "s") => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const keptFirst = (m: Model, o: { look?: { keep: { i: number }[] } }) => new Set((o.look?.keep ?? []).map((k) => k.i));

export const signs: Study = {
  id: "signs", name: "Signs in the rain", group: "Themes", theme: "city", ...CARD,
  says: "Each loud patch is a neon sign bent into its own outline. It glows as hard as it pulls the eye, and the wet road mixes neighbors.",
  draw(c, m, o) {
    const { w, h, r } = o, u = w / 1080, L = o.look!, P = pulls(m), N = m.map.length, K = keptFirst(m, o), dusk = L.time === "dusk" || L.time === "day", road = clamp(L.horizon ?? 0.74, 0.56, 0.8) * h, wet = L.air !== "haze";
    const dark = [...m.pal].sort((a, b) => a.L - b.L), sky = dark[0], calm = [...m.pal].filter((s) => !K.has(s.i)).sort((a, b) => P[a.i] / a.share - P[b.i] / b.share);
    const up = canvas(w, road), q = ctxOf(up), G = q.createLinearGradient(0, 0, 0, road), [l0, l1] = dusk ? [0.3, 0.52] : [0.12, 0.23];
    G.addColorStop(0, css(hush(sky, l0, 0.06))); G.addColorStop(1, css(hush(dusk ? [...m.pal].sort((a, b) => b.C - a.C)[0] : sky, l1, dusk ? 0.1 : 0.07))); q.fillStyle = G; q.fillRect(0, 0, w, road);
    // The quiet colors are the street.
    const blocks = calm.slice(0, 7).sort((a, b) => b.share - a.share), base = dusk ? 0.27 : 0.18;
    blocks.forEach((s, i) => { const bw = clamp(s.share ** 0.5 * 0.75, 0.16, 0.44) * w, bh = clamp(lerp(0.92, 0.5, i / 6) - s.y * 0.12, 0.34, 0.9) * road, x = clamp(s.x * w - bw / 2 + ((i % 3) - 1) * w * 0.27, -bw * 0.3, w - bw * 0.7), k = toRgb(lch(base + i * 0.018, Math.min(s.C * 0.6, 0.042), s.H)); q.fillStyle = css(k); q.fillRect(x, road - bh, bw, bh); q.fillStyle = css(shade(k, 0.09)); q.fillRect(x, road - bh, 2 * u, bh); q.fillRect(x, road - bh, bw, 2 * u);
      const nx = Math.max(3, Math.round(bw / (38 * u))), gx = bw / nx, ny = Math.floor(bh / (54 * u)); for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) { if (r() > 0.62) continue; q.fillStyle = css(shade(k, r() < 0.12 ? 0.2 : 0.045)); q.fillRect(x + (a + 0.28) * gx, road - bh + (b + 0.4) * 54 * u, gx * 0.44, 24 * u); } });
    // Signs: the patches with the most pull for their size, and everything the brief keeps.
    const ratio = (b: Blob) => P[b.c] / m.pal[b.c].share, top = Math.max(...m.pal.map((s) => P[s.i] / s.share)), cand = m.blobs.filter((b) => b.n >= Math.max(5, N * 0.0003) && b.n < N * 0.22), kept = cand.filter((b) => K.has(b.c)).slice(0, 5), per = new Map<number, number>();
    const rest = cand.filter((b) => !K.has(b.c) && (m.pal[b.c].L > 0.34 || ratio(b) > 1.5)).sort((a, b) => ratio(b) * b.n ** 0.3 - ratio(a) * a.n ** 0.3).filter((b) => { const k = per.get(b.c) ?? 0; per.set(b.c, k + 1); return k < 3; }), S = [...kept, ...rest].slice(0, Math.max(kept.length, [4, 6, 8, 10, 12][L.busy - 1]));
    if (!S.length) S.push(...m.blobs.slice(0, 2));
    const k = (w / m.w) * 1.5, list = S.map((b) => { const p = outline(m, b), ext = Math.max(b.x1 - b.x0 + 1, (b.y1 - b.y0 + 1) * (w / road) * 0.8) * k, min = (K.has(b.c) ? 0.1 : 0.055) * w, z = k * clamp(1, min / ext, (w * (K.has(b.c) ? 0.42 : 0.34)) / ext), cx = (b.x0 + b.x1 + 1) / 2, cy = (b.y0 + b.y1 + 1) / 2, rx = ((b.x1 - b.x0 + 1) * z) / 2, ry = ((b.y1 - b.y0 + 1) * z) / 2; return { b, p: p.map(([x, y]): Pt => [(x - cx) * z, (y - cy) * z]), rx, ry, X: clamp((cx / m.w) * w, rx + 30 * u, w - rx - 30 * u), Y: clamp((cy / m.h) * road, ry + 34 * u, road - ry - 46 * u) }; });
    for (let t = 0; t < 400; t++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], ox = a.rx + b.rx + 22 * u - Math.abs(a.X - b.X), oy = a.ry + b.ry + 22 * u - Math.abs(a.Y - b.Y); if (ox <= 0 || oy <= 0) continue; const e = 0.12; if (ox * 0.8 < oy) { const d = (a.X < b.X ? -1 : 1) * ox * e; a.X += d; b.X -= d; } else { const d = (a.Y < b.Y ? -1 : 1) * oy * e; a.Y += d; b.Y -= d; } for (const s of [a, b]) { s.X = clamp(s.X, s.rx + 20 * u, w - s.rx - 20 * u); s.Y = clamp(s.Y, s.ry + 20 * u, road - s.ry - 30 * u); } }
    for (const s of list) { q.strokeStyle = css(hush(sky, 0.33, 0.03)); q.lineWidth = 2.5 * u; for (const d of [-0.5, 0.5]) { q.beginPath(); q.moveTo(s.X + s.rx * d, s.Y - s.ry * 0.6); q.lineTo(s.X + s.rx * d, s.Y - s.ry - 60 * u); q.stroke(); } }
    q.lineJoin = q.lineCap = "round";
    for (const s of list) {
      const col = m.pal[s.b.c], lum: RGB = col.L < 0.42 ? shade(col.rgb, 0.2) : col.rgb, f = clamp(ratio(s.b) / (top || 1), 0.16, 1), T = clamp(Math.min(s.rx, s.ry) / (34 * u), 0.5, 1.25); q.save(); q.translate(s.X, s.Y);
      q.globalCompositeOperation = "lighter"; const R = Math.max(s.rx, s.ry) + 190 * u, g = q.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, css(lum, 0.3 * f)); g.addColorStop(0.45, css(lum, 0.11 * f)); g.addColorStop(1, css(lum, 0)); q.fillStyle = g; q.fillRect(-R, -R, R * 2, R * 2);
      soft(q, s.p); q.fillStyle = css(lum, 0.1 * f); q.fill(); for (const [wd, a] of [[46, 0.05], [30, 0.09], [19, 0.17]]) { q.lineWidth = wd * u * T; q.strokeStyle = css(lum, a * (0.35 + f)); q.stroke(); }
      q.globalCompositeOperation = "source-over"; q.lineWidth = 9 * u * T; q.strokeStyle = css(lum); q.stroke(); q.lineWidth = 3.4 * u * T; q.strokeStyle = css(toRgb(mixLab(toLab(...lum), [0.98, 0, 0], 0.35 + 0.42 * f))); q.stroke(); q.restore();
    }
    // The road: the street upside down, pulled long and shaken.
    fill(c, hush(sky, dusk ? 0.2 : 0.1, 0.03), w, h); c.drawImage(up as CanvasImageSource, 0, 0); const D = h - road, st = Math.max(1, Math.round(3 * u)), str = wet ? 0.62 : 0.35;
    for (let y = 0; y < D; y += st) { const d = y / D, sy = road - 1 - (y / D) * road * 0.86, sh = Math.sin(y * 0.09 / u + Math.sin(y * 0.031 / u) * 2.4) * (2 + 20 * d) * u; for (const [dx, a] of [[-14, 0.25], [0, 0.42], [14, 0.25]]) { c.globalAlpha = a * str * (1 - d * 0.35) * 1.25; c.drawImage(up as CanvasImageSource, 0, clamp(sy - st, 0, road - st), w, st, sh + dx * u * (0.4 + d), road + y, w, st); } }
    c.globalAlpha = 1; c.fillStyle = css(hush(sky, 0.36, 0.03)); c.fillRect(0, road - 2 * u, w, 3 * u);
    if (L.air === "rain") { c.lineCap = "round"; for (let i = 0; i < 420; i++) { const x = r() * w * 1.1, y = r() * h, l = between(r, 16, 52) * u; c.strokeStyle = `rgba(215,228,255,${between(r, 0.05, 0.22)})`; c.lineWidth = between(r, 0.8, 1.9) * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * 0.16, y + l); c.stroke(); } }
    if (L.air === "snow") for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${between(r, 0.3, 0.9)})`; c.beginPath(); c.arc(r() * w, r() * h, between(r, 1.2, 4.4) * u, 0, 7); c.fill(); }
    if (L.air === "haze") { const g = c.createLinearGradient(0, road * 0.3, 0, road); g.addColorStop(0, css(hush(sky, l1, 0.03), 0)); g.addColorStop(1, css(hush(sky, l1 + 0.12, 0.03), 0.55)); c.fillStyle = g; c.fillRect(0, 0, w, road); }
    const br = [...new Set(S.map((b) => b.c))].map((i) => m.pal[i]).sort((a, b) => P[b.i] / b.share - P[a.i] / a.share)[0], x = P[br.i] / br.share, line = x < 1.25 ? "No color here shouts, so every sign is turned down low." : `${cap(nm(br))} shines ${x < 10 ? x.toFixed(1).replace(".0", "") : Math.round(x)} times harder than its size.`;
    const sh = c.createLinearGradient(0, h - 190 * u, 0, h), bg = hush(sky, 0.08, 0.03); sh.addColorStop(0, css(bg, 0)); sh.addColorStop(0.65, css(bg, 0.82)); sh.addColorStop(1, css(bg, 0.95)); c.fillStyle = sh; c.fillRect(0, h - 190 * u, w, 190 * u); foot(c, o, "Signs in the rain", line, bg); return line;
  },
};

type Node = { s: Swatch; kids: Node[]; v: number };
/** The strongest borders that join every color without a loop, grown from the largest. */
function tree(m: Model): Node {
  const nodes = m.pal.map((s): Node => ({ s, kids: [], v: 0 })), inn = new Set([0]);
  while (inn.size < nodes.length) { let b: [number, number, number] | undefined; for (const i of inn) nodes.forEach((_, j) => { if (inn.has(j)) return; const v = m.adj[i][j] / Math.sqrt(m.pal[j].share + 0.001); if (!b || v > b[2]) b = [i, j, v]; }); const [i, j] = b!; nodes[j].v = m.adj[i][j]; nodes[i].kids.push(nodes[j]); inn.add(j); }
  return nodes[0];
}
export const oneplant: Study = {
  id: "oneplant", name: "One plant", group: "Themes", theme: "garden", ...CARD,
  says: "The whole picture as one plant. Each color grows from the color it touches most, with one leaf for each patch.",
  draw(c, m, o) {
    const { w, h, r } = o, u = w / 1080, L = o.look!, P = pulls(m), K = L.keep, night = L.time === "night", g = night ? hush([...m.pal].sort((a, b) => a.L - b.L)[0], 0.2, 0.04) : L.time === "dusk" ? hush([...m.pal].sort((a, b) => b.C - a.C)[0], 0.86, 0.06) : ground(m, 0.955, 0.016), soil = h - 250 * u, T = tree(m), lean = L.air === "wind" ? 0.17 : 0;
    fill(c, g, w, h); const dk = [...m.pal].sort((a, b) => a.L - b.L)[0];
    const fl = m.pal[K[0]?.i ?? m.pal.filter((s) => s.share > 0.008 && s.i > 0).sort((a, b) => P[b.i] / b.share - P[a.i] / a.share)[0]?.i ?? m.pal.at(-1)!.i];
    // Lay the stems out first, then ease the tips apart.
    type B = { n: Node; up?: B; t: number; p: Pt; q: Pt; k: Pt; d: number; end: boolean }; const bs: B[] = []; const along = (b: B, t: number): Pt => { const a = 1 - t; return [a * a * b.p[0] + 2 * a * t * b.k[0] + t * t * b.q[0], a * a * b.p[1] + 2 * a * t * b.k[1] + t * t * b.q[1]]; };
    const grow = (n: Node, up: B | undefined, t: number, ang: number, d: number, end: boolean, side: number) => {
      const p: Pt = up ? along(up, t) : [w * 0.5, soil], far = up ? dist(n.s.lab, up.n.s.lab) : 0, len = up ? (0.13 + 0.36 * Math.min(1, far * 1.5)) * w * (end ? 1.05 : 1) * 0.86 ** (d - 1) : (n.kids.length > 1 ? 0.56 : 0.3) * h, q: Pt = [p[0] + Math.sin(ang) * len, p[1] - Math.cos(ang) * len], b: B = { n, up, t, p, q, k: [lerp(p[0], q[0], 0.5) - Math.cos(ang) * len * 0.16 * side, lerp(p[1], q[1], 0.5) - Math.sin(ang) * len * 0.16 * side + len * 0.04], d, end }; bs.push(b);
      const kids = [...n.kids].sort((a, z) => z.v - a.v), last = kids.length ? kids.at(-1)! : undefined; let s2 = kids[0] && kids[0].s.x < n.s.x ? -1 : 1;
      kids.forEach((q, i) => { const tip = q === last, at = tip ? 1 : lerp(0.3, 0.88, kids.length < 3 ? 0.5 : i / (kids.length - 2)); grow(q, b, at, tip ? ang * 0.6 + (q.s.x - 0.5) * 0.35 : clamp(ang + s2 * (0.95 - d * 0.12), -1.45, 1.45), d + 1, tip, s2); s2 *= -1; });
    };
    grow(T, undefined, 0, lean * 0.4, 0, true, 1);
    for (let it = 0; it < 90; it++) { for (const a of bs) { if (!a.up) continue; let fx = 0, fy = 0; for (const b of bs) { if (a === b) continue; const [mx, my] = along(b, 0.6); for (const [X, Y, R] of [[...b.q, 210], [mx, my, 120]]) { const dx = a.q[0] - X, dy = a.q[1] - Y, e = Math.hypot(dx, dy) || 1; if (e < R * u) { fx += (dx / e) * (R * u - e) * 0.09; fy += (dy / e) * (R * u - e) * 0.09; } } } a.q = [a.q[0] + fx, Math.min(a.q[1] + fy, soil - 150 * u)]; a.k[0] += fx * 0.45; a.k[1] += fy * 0.45; } for (const b of bs) if (b.up) { const n = along(b.up, b.t), dx = n[0] - b.p[0], dy = n[1] - b.p[1]; b.p = n; b.k[0] += dx * 0.5; b.k[1] += dy * 0.5; } }
    { const pts = bs.flatMap((b) => [b.q, along(b, 0.5)]), x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), M = 200 * u, kx = Math.min(1.25, (w - M * 2) / (x1 - x0 || 1)), ky = Math.min(1.3, (soil - M - 25 * u) / (soil - y0)), mid = (x0 + x1) / 2, sx = kx < 1 || x0 < M || x1 > w - M ? w / 2 - (mid - w / 2) * kx - w / 2 : 0; for (const b of bs) for (const p of [b.p, b.k, b.q]) { p[0] = w / 2 + (p[0] - w / 2) * kx + sx * clamp((soil - p[1]) / (soil - y0)) ; p[1] = soil + (p[1] - soil) * ky; } }
    if (lean) for (const b of bs) for (const p of b.up ? [b.p, b.k, b.q] : [b.k, b.q]) p[0] = clamp(p[0] + ((soil - p[1]) / h) * w * lean, 60 * u, w - 60 * u);
    // Soil
    const sg = toRgb([night ? 0.12 : 0.36, dk.lab[1] * 0.5 + 0.01, dk.lab[2] * 0.5 + 0.02]); c.fillStyle = css(sg); c.beginPath(); c.moveTo(0, h); c.lineTo(0, soil + 14 * u); for (let x = 0; x <= w; x += 12 * u) c.lineTo(x, soil + 14 * u - Math.exp(-(((x - w / 2) / (190 * u)) ** 2)) * 26 * u + (noise(x / (40 * u), 3, 2) - 0.5) * 8 * u); c.lineTo(w, soil + 14 * u); c.lineTo(w, h); c.fill();
    const N = m.map.length, wd = (b: B, t: number) => (b.up ? Math.max(8 * u, wd0(b.up, b.t) * 0.76) : 32 * u) * lerp(1, 0.55, t), wd0 = (b: B, t: number): number => wd(b, t), max = [5, 7, 9, 12, 15][L.busy - 1]; let leaves = 0;
    const leaf = (x: number, y: number, a: number, l: number, f: number, s: Swatch) => { c.save(); c.translate(x, y); c.rotate(a); const W = l * f, v = shade(s.rgb, between(r, -0.025, 0.025)); c.fillStyle = css(v); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * 0.22, -W, l * 0.72, -W * 0.8, l, 0); c.bezierCurveTo(l * 0.72, W * 0.8, l * 0.22, W, 0, 0); c.fill(); c.fillStyle = css(shade(s.rgb, -0.055)); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.5, W * 0.06, l, 0); c.bezierCurveTo(l * 0.72, W * 0.8, l * 0.22, W, 0, 0); c.fill(); c.strokeStyle = css(shade(s.rgb, s.L > 0.5 ? -0.13 : 0.13)); c.lineWidth = Math.max(1, l * 0.011); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.5, W * 0.06, l * 0.94, 0); for (let i = 1; i < 6 && l > 70 * u; i++) { const t = i / 6.5; for (const q of [-1, 1]) { c.moveTo(l * t, W * 0.04); c.lineTo(l * (t + 0.12), q * W * 0.52 * Math.sin(Math.PI * (t * 0.85 + 0.12))); } } c.stroke(); c.restore(); };
    const kf = new Set([fl.i]);
    for (const b of [...bs].reverse()) {
      const s = b.n.s, own = m.blobs.filter((q) => q.c === s.i && q.n >= 3), n = kf.has(s.i) ? Math.min(2, own.length) : Math.min(max, own.length), W0 = wd(b, 0), W1 = wd(b, 1); leaves += own.length;
      const rim = Math.abs(s.L - toLab(...g)[0]) < 0.09; c.lineCap = "round"; for (const pass of rim ? [1, 0] : [0]) { c.strokeStyle = css(pass ? shade(s.rgb, toLab(...g)[0] > 0.5 ? -0.16 : 0.2) : s.rgb); let [x, y] = b.p; for (let i = 1; i <= 26; i++) { const [X, Y] = along(b, i / 26); c.lineWidth = lerp(W0, W1, i / 26) + pass * 4 * u; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); x = X; y = Y; } }
      own.slice(0, n).map((q, i) => ({ q, t: b.up ? lerp(1, 0.3, n === 1 ? 0 : i / (n - 0.4)) : lerp(0.92, 0.2, (i + 0.5) / n), i })).sort((p, q) => p.q.n - q.q.n).forEach(({ q, t, i }) => { const [x, y] = along(b, t), [x2, y2] = along(b, Math.max(0, t - 0.04)), a = Math.atan2(y - y2, x - x2), l = clamp(Math.sqrt(q.n / N) * w * 0.62, 44 * u, 250 * u), as = (q.x1 - q.x0 + 1) / (q.y1 - q.y0 + 1), f = clamp(0.62 / Math.sqrt(Math.max(as, 1 / as)), 0.17, 0.5); leaf(x, y, t > 0.99 && !b.n.kids.length && !kf.has(s.i) ? a : a + (i % 2 ? 1 : -1) * between(r, 0.65, 1.05), l, f, s); });
    }
    // One flower: the kept thing, or the color that pulls hardest for its size.
    const at = bs.find((b) => b.n.s === fl)!, [x, y] = at.q, np = clamp(patches(m, fl.i) + 4, 5, 21), R = clamp(Math.sqrt(fl.share) * w * 0.62, 74 * u, 185 * u), core = (at.up?.n.s ?? m.pal[0]), turn = r() * 6;
    for (const [ring, k] of np > 12 ? [[1, 0], [0.7, 0.5]] : [[1, 0]]) for (let i = 0; i < np; i++) { const a = turn + ((i + k) / np) * 6.2832, wdt = clamp(2.5 / np, 0.16, 0.46) * R * ring * 1.25; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = css(shade(fl.rgb, i % 2 ? 0.03 : -0.02 - k * 0.05)); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(R * ring * 0.4, -wdt, R * ring, -wdt * 1.1, R * ring, 0); c.bezierCurveTo(R * ring, wdt * 1.1, R * ring * 0.4, wdt, 0, 0); c.fill(); c.restore(); }
    c.fillStyle = css(core.rgb); c.beginPath(); c.arc(x, y, R * 0.26, 0, 7); c.fill(); c.fillStyle = css(shade(core.rgb, core.L > 0.5 ? -0.14 : 0.16)); for (let i = 0; i < 34; i++) { const d = Math.sqrt(i / 34) * R * 0.22, a = i * 2.4; c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, R * 0.016, 0, 7); c.fill(); }
    const forks = bs.filter((b) => b.n.kids.length > 1).length, par = at.up?.n.s, line = m.pal.length < 2 ? `One color, one stem, ${many(leaves, "leaf", "leaves")}.` : forks ? `${cap(nm(fl))} is the flower${par ? `, and it grows from ${nm(par)}` : ""}.` : `One stem and no fork: each of these ${m.pal.length} colors touches only the next.`;
    foot(c, o, "One plant", line, sg); return line;
  },
};

export const reefwall: Study = {
  id: "reefwall", name: "Reef wall", group: "Themes", theme: "underwater", ...STRIP,
  says: "Each color is one coral. Corals grow into each other only where the colors touch in the picture; the rest leave open sand.",
  strips: () => 5,
  draw(c, m, o) {
    const { w, h, r } = o, u = h / 2048, L = o.look!, cool = [...m.pal].filter((s) => s.lab[2] < 0.02).sort((a, b) => b.share - a.share)[0], a0 = lerp(cool?.lab[1] ?? 0, -0.045, 0.55), b0 = lerp(cool?.lab[2] ?? 0, -0.085, 0.6), [t0, t1] = L.time === "night" ? [0.34, 0.09] : L.time === "dusk" ? [0.68, 0.18] : [0.88, 0.3], G = c.createLinearGradient(0, 0, 0, h);
    for (let i = 0; i <= 6; i++) G.addColorStop(i / 6, css(toRgb([lerp(t0, t1, (i / 6) ** 0.85), a0, b0]))); c.fillStyle = G; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 16; i++) { const x = r() * w * 1.1, l = between(r, 0.45, 0.95) * h, q = c.createLinearGradient(0, 0, 0, l); q.addColorStop(0, "rgba(255,255,255,.055)"); q.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = q; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + between(r, 90, 260) * u, 0); c.lineTo(x + between(r, 160, 460) * u - l * 0.12, l); c.lineTo(x - 80 * u - l * 0.12, l); c.fill(); } c.globalCompositeOperation = "source-over";
    const near = c.createLinearGradient(0, h * 0.4, 0, h * 0.86), far: Lab = [lerp(t0, t1, 0.72) + 0.03, a0, b0]; near.addColorStop(0, css(toRgb(far), 0)); near.addColorStop(1, css(toRgb([far[0] - 0.09, a0, b0]), 0.75));
    c.fillStyle = near; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 16 * u) c.lineTo(x, h * 0.62 - fbm(x / (420 * u), 2, m.seed % 97, 4) * h * 0.3 + h * 0.12); c.lineTo(w, h * 0.6); c.lineTo(w, h); c.fill();
    const S = chain(m), top = touching(m)[0]?.v || 1, join = S.map((s, i) => (i ? m.adj[s.i][S[i - 1].i] : 0)), gaps = join.filter((v, i) => i && v < 0.004).length, pad = 40 * u, gw = 78 * u, sum = S.reduce((t, s) => t + s.share ** 0.55, 0), W = w - pad * 2 - gaps * gw, foot0 = h - 170 * u, sandL = L.time === "night" ? 0.3 : 0.72, sand = toRgb([sandL, 0.004, 0.022]);
    // Form follows the largest region: solid ones are brains, long ones tubes, flat ones fans, broken ones branch.
    const full = (s: Swatch) => { const b = biggest(m, s.i); return b.n / ((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1)); }, rank = [...S].sort((a, b) => full(b) - full(a)).map((s) => s.i), kinds = rank.map((_, i) => ["brain", "tube", "fan", "branch"][Math.min(3, Math.floor((i / rank.length) * 4))]);
    let x = pad; const C = S.map((s, i) => { if (i && join[i] < 0.004) x += gw; const cw = (s.share ** 0.55 / sum) * W, b = biggest(m, s.i), hi = m.blobs.filter((q) => q.c === s.i && q.n > 6).reduce((t, q) => Math.min(t, q.y0), b.y0) / m.h, o = { s, x, cw, H: Math.min(clamp(lerp(0.76, 0.2, hi), 0.2, 0.74) * h, cw * 2 + 420 * u), kind: ["", ...kinds][rank.indexOf(s.i) + 1], lap: (join[i] / top) * 0.34 }; x += cw; return o; });
    const back = [...C].sort((a, b) => b.H - a.H), tone = (s: Swatch, k: number) => css(shade(s.rgb, k));
    c.lineCap = c.lineJoin = "round";
    for (const q of back) {
      const i = C.indexOf(q), l = q.x - q.lap * Math.min(q.cw, C[i - 1]?.cw ?? 0), e = q.x + q.cw + (C[i + 1]?.lap ?? 0) * Math.min(q.cw, C[i + 1]?.cw ?? 0), X = (l + e) / 2, cw = e - l, y = foot0 + between(r, -14, 40) * u, s = q.s;
      if (q.kind === "brain") {
        const R = cw / 2, H = Math.min(q.H, R * 1.75), p: Pt[] = []; for (let k = 0; k <= 40; k++) { const a = Math.PI * (1 + k / 40), z = 1 + (noise(k * 0.4, 3, s.i + 7) - 0.5) * 0.12; p.push([X + Math.cos(a) * R * z, y + Math.sin(a) * H * z]); } p.push([X + R * 0.86, y + 50 * u], [X - R * 0.86, y + 50 * u]); c.save(); soft(c, p); c.fillStyle = css(s.rgb); c.fill(); c.clip();
        const gd = c.createRadialGradient(X - R * 0.3, y - H * 0.8, 0, X, y - H * 0.3, Math.max(R, H) * 1.15); gd.addColorStop(0, tone(s, 0.07)); gd.addColorStop(0.55, css(s.rgb)); gd.addColorStop(1, tone(s, -0.13)); c.fillStyle = gd; c.fillRect(X - R * 1.2, y - H * 1.2, R * 2.4, H * 1.3 + 60 * u);
        c.strokeStyle = tone(s, s.L > 0.3 ? -0.1 : 0.12); const st = clamp(cw * 0.075, 17 * u, 34 * u); c.lineWidth = st * 0.32; for (let k = 1; k * st < R + H; k++) { const rr = k * st; c.beginPath(); for (let a = 0; a <= 70; a++) { const t = Math.PI * (1 + a / 70), n = (noise(Math.cos(t) * rr / (46 * u) + 40, Math.sin(t) * rr / (46 * u) + 40, s.i) - 0.5) * st * 2.6, px = X + Math.cos(t) * (rr + n), py = y + 30 * u + Math.sin(t) * (rr + n) * (H / R) ** 0.6; noise(a * 0.33, k * 1.7, s.i + 3) < 0.24 || !a ? c.moveTo(px, py) : c.lineTo(px, py); } c.stroke(); } c.restore();
      } else if (q.kind === "tube") {
        const n = clamp(Math.round(cw / (88 * u)), 2, 5), tw = cw / n; Array.from({ length: n }, (_, k) => ({ k, z: r() })).sort((a, b) => a.z - b.z).forEach(({ k, z }) => { const cx = l + (k + 0.5) * tw, H = q.H * lerp(0.42, 1, 1 - Math.abs(k + 0.5 - n / 2) / (n / 2)) * between(r, 0.7, 1), T = tw * between(r, 1.05, 1.3), bend = (k + 0.5 - n / 2) * tw * 0.42; const g = c.createLinearGradient(cx - T / 2, 0, cx + T / 2, 0); g.addColorStop(0, tone(s, 0.05 - z * 0.03)); g.addColorStop(0.35, css(s.rgb)); g.addColorStop(1, tone(s, -0.13)); c.fillStyle = g; c.beginPath(); c.moveTo(cx - T * 0.24, y + 50 * u); c.bezierCurveTo(cx - T * 0.44, y - H * 0.4, cx - T * 0.3 + bend * 0.5, y - H * 0.7, cx - T / 2 + bend, y - H); c.lineTo(cx + T / 2 + bend, y - H); c.bezierCurveTo(cx + T * 0.34 + bend * 0.5, y - H * 0.7, cx + T * 0.46, y - H * 0.4, cx + T * 0.24, y + 50 * u); c.fill(); c.fillStyle = tone(s, 0.09); c.beginPath(); c.ellipse(cx + bend, y - H, T / 2, T * 0.2, 0, 0, 7); c.fill(); c.fillStyle = tone(s, s.L > 0.32 ? -0.2 : -0.09); c.beginPath(); c.ellipse(cx + bend, y - H + T * 0.02, T * 0.36, T * 0.125, 0, 0, 7); c.fill(); });
      } else if (q.kind === "fan") {
        // A flat fan with a net of veins, on a short stalk.
        const R = clamp(q.H * 0.44, Math.min(cw * 0.5, 400 * u), Math.min(cw * 0.72, cw * 0.5 + 36 * u)), cy = y - R * 1.22; c.strokeStyle = tone(s, -0.06); c.lineWidth = clamp(R * 0.13, 9 * u, 26 * u); c.beginPath(); c.moveTo(X, y + 50 * u); c.quadraticCurveTo(X + R * 0.08, y - R * 0.1, X, cy + R * 0.7); c.stroke();
        const p: Pt[] = Array.from({ length: 64 }, (_, k) => { const a = (k / 64) * 6.2832, dn = Math.max(0, Math.sin(a)), z = 1 + (noise(k * 0.55, 5, s.i + 2) - 0.5) * 0.16 - dn ** 6 * 0.12; return [X + Math.cos(a) * R * z, cy + Math.sin(a) * R * z]; }); soft(c, p); c.fillStyle = css(s.rgb, 0.94); c.fill(); c.save(); c.clip(); c.strokeStyle = tone(s, s.L > 0.3 ? -0.1 : 0.12);
        const by = cy + R * 0.98; for (let k = 0; k <= 16; k++) { const a = lerp(-1.32, 1.32, k / 16); c.lineWidth = lerp(5, 2.5, Math.abs(k - 8) / 8) * u; c.beginPath(); c.moveTo(X, by); c.quadraticCurveTo(X + Math.sin(a) * R * 0.7, by - Math.cos(a) * R * 0.9, X + Math.sin(a * 1.12) * R * 2.1, by - Math.cos(a) * R * 2.1); c.stroke(); } c.lineWidth = 2 * u; for (let k = 2; k * 24 * u < R * 2.1; k++) { c.beginPath(); for (let a = -40; a <= 40; a++) { const t = a / 28, rr = k * 24 * u * (1 + (noise(a * 0.5, k, 3) - 0.5) * 0.12); c.lineTo(X + Math.sin(t) * rr, by - Math.cos(t) * rr); } c.stroke(); } c.restore();
      } else {
        // Branches: grown once at size 1, then fitted to the width and height this color earned.
        const seg: [number, number, number, number, number][] = [], stems = clamp(Math.round(cw / (150 * u)), 1, 4); const go = (x: number, y: number, a: number, ln: number, d: number) => { const X = x + Math.sin(a) * ln, Y = y - Math.cos(a) * ln; seg.push([x, y, X, Y, d]); if (d > 4) return; const sp = between(r, 0.31, 0.56); go(X, Y, a * 0.82 - sp, ln * between(r, 0.7, 0.86), d + 1); go(X, Y, a * 0.82 + sp, ln * between(r, 0.7, 0.86), d + 1); if (d === 2 && r() < 0.5) go(X, Y, a * 0.5, ln * 0.8, d + 1); };
        for (let k = 0; k < stems; k++) go(stems > 1 ? (k / (stems - 1) - 0.5) * 1.6 : 0, 0, stems > 1 ? (k / (stems - 1) - 0.5) * 0.5 : 0, between(r, 0.85, 1.1), 0);
        const xs = seg.flatMap((q) => [q[0], q[2]]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...seg.map((q) => q[3])), T = clamp(cw * 0.12, 15 * u, 50 * u), kx = (cw - T) / (x1 - x0), ky = q.H / -y0, P = ([x, y]: Pt): Pt => [l + T / 2 + (x - x0) * kx, foot0 + 40 * u + y * ky];
        for (const [k, dx] of [[-0.12, 0.2], [0, 0], [0.08, -0.2]]) { c.strokeStyle = tone(s, k); for (const g of seg) { const lw = T * 0.8 ** g[4]; const [a, b] = P([g[0], g[1]]), [d, e] = P([g[2], g[3]]); c.lineWidth = k > 0 ? lw * 0.2 : k ? lw * 1.1 : lw; c.beginPath(); c.moveTo(a + dx * lw, b); c.lineTo(d + dx * lw, e); c.stroke(); } }
        c.fillStyle = tone(s, 0.13); for (const g of seg) if (g[4] > 4) { const [a, b] = P([g[2], g[3]]); c.beginPath(); c.arc(a, b, T * 0.17, 0, 7); c.fill(); }
      }
    }
    c.fillStyle = css(sand); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 12 * u) c.lineTo(x, foot0 + 14 * u + (fbm(x / (240 * u), 5, 3, 3) - 0.5) * 60 * u); c.lineTo(w, foot0 + 14 * u); c.lineTo(w, h); c.fill();
    for (let i = 0; i < 900; i++) { const x = r() * w, y = foot0 + 40 * u + r() * 130 * u; c.fillStyle = css(shade(sand, between(r, -0.09, 0.07)), 0.7); c.fillRect(x, y, between(r, 1.5, 4) * u, 1.6 * u); }
    for (let i = 0; i < 46; i++) { const X = C[(r() * C.length) | 0], x = X.x + r() * X.cw, y = foot0 - X.H - r() * h * 0.25, R = between(r, 3, 11) * u; if (y < 0) continue; c.strokeStyle = `rgba(255,255,255,${between(r, 0.25, 0.6)})`; c.lineWidth = 1.6 * u; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke(); }
    const ink = inkOn(sand); for (const q of C) if (q.cw > 84 * u) text(c, cap(nm(q.s)), q.x + q.cw / 2, h - 58 * u, 25 * u, ink, { bold: true, align: "center", max: q.cw - 12 * u });
    const deg = m.pal.map((s) => ({ s, n: m.adj[s.i].filter((v) => v >= 0.01).length })).sort((a, b) => b.n - a.n || a.s.share - b.s.share)[0], n = m.pal.length - 1;
    return n < 1 ? "One color, one coral." : `${cap(nm(deg.s))} touches ${deg.n === n ? (n === 1 ? "the only other color" : `all ${n} other colors`) : `${deg.n} of the ${n} other colors`}.`;
  },
};

export const orbits: Study = {
  id: "orbits", name: "Orbits", group: "Themes", theme: "space", ...SQUARE,
  says: "The largest color is the sun. A planet's distance is how different its color is, and its moons are its other patches.",
  draw(c, m, o) {
    const { w, h, r } = o, u = w / 1080, L = o.look!, sun = m.pal[0], dk = [...m.pal].sort((a, b) => a.L - b.L)[0], g = L.time === "day" && L.light === "flat" ? ground(m, 0.95) : hush(dk, 0.17, 0.035), light = toLab(...g)[0] > 0.5, ink = inkOn(g), cx = w / 2, cy = h / 2 - 34 * u; fill(c, g, w, h);
    for (let i = 0; i < [40, 70, 110, 160, 220][L.busy - 1]; i++) { c.fillStyle = css(ink, between(r, 0.08, 0.4)); c.beginPath(); c.arc(r() * w, r() * h, between(r, 0.6, 1.5) * u, 0, 7); c.fill(); }
    const Rs = clamp(Math.sqrt(sun.share) * 0.25 * w, 60 * u, 200 * u), ps = m.pal.slice(1).map((s) => ({ s, d: dist(s.lab, sun.lab), R: clamp(Math.sqrt(s.share) * 0.17 * w, 9 * u, 74 * u), a: 0, o: 0, x: 0, y: 0, n: patches(m, s.i) })).sort((a, b) => a.d - b.d), dmax = ps.at(-1)?.d || 1, far = Math.min(cx, cy) - 46 * u;
    ps.forEach((p) => { p.o = Math.min(far - p.R * 0.4, Rs + p.R + 26 * u + (p.d / dmax) * (far - Rs - p.R - 40 * u)); p.a = Math.atan2(p.s.y - sun.y, p.s.x - sun.x); });
    // Orbits closer than a hair apart are eased out; planets that collide slide along their own.
    for (let i = 1; i < ps.length; i++) if (ps[i].o - ps[i - 1].o < 13 * u) ps[i].o = Math.min(far, ps[i - 1].o + 13 * u);
    const put = (p: (typeof ps)[0]) => { p.x = cx + Math.cos(p.a) * p.o; p.y = cy + Math.sin(p.a) * p.o; }; ps.forEach(put);
    for (let t = 0; t < 300; t++) for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { const a = ps[i], b = ps[j], need = a.R + b.R + 40 * u; if (Math.hypot(a.x - b.x, a.y - b.y) >= need) continue; const dir = Math.sin(a.a - b.a) >= 0 ? 1 : -1, k = a.R / (a.R + b.R); a.a += dir * 0.02 * (1 - k); b.a -= dir * 0.02 * k; put(a); put(b); }
    c.lineWidth = 1.3 * u; for (const p of ps) { c.strokeStyle = css(ink, 0.2); c.beginPath(); c.arc(cx, cy, p.o, 0, 7); c.stroke(); }
    const at = new Map(ps.map((p) => [p.s.i, p]));
    touching(m).filter((t) => at.has(t.a.i) && at.has(t.b.i)).slice(0, 6).forEach((t, i, l) => { const a = at.get(t.a.i)!, b = at.get(t.b.i)!, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, k = 0.22; c.strokeStyle = css(ink, 0.62); c.lineWidth = lerp(1.4, 5, t.v / l[0].v) * u; c.setLineDash([2 * u, 9 * u]); c.lineCap = "round"; c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx + (mx - cx) * k, my + (my - cy) * k, b.x, b.y); c.stroke(); c.setLineDash([]); });
    if (!light) { const G = c.createRadialGradient(cx, cy, Rs * 0.7, cx, cy, Rs * 2.5), gl = shade(sun.rgb, 0.12); G.addColorStop(0, css(gl, 0.42)); G.addColorStop(0.35, css(gl, 0.13)); G.addColorStop(1, css(gl, 0)); c.fillStyle = G; c.fillRect(0, 0, w, h); }
    const ball = (x: number, y: number, R: number, s: Swatch, shadeIt: boolean) => { c.save(); c.beginPath(); c.arc(x, y, R, 0, 7); c.fillStyle = css(s.rgb); c.fill(); c.clip(); if (shadeIt) { const a = Math.atan2(y - cy, x - cx); c.fillStyle = css(light ? shade(s.rgb, -0.12) : [lerp(s.rgb[0], g[0] * 0.5, 0.6), lerp(s.rgb[1], g[1] * 0.5, 0.6), lerp(s.rgb[2], g[2] * 0.6, 0.6)]); c.fillRect(x - R, y - R, R * 2, R * 2); c.fillStyle = css(s.rgb); c.beginPath(); c.arc(x - Math.cos(a) * R * 0.62, y - Math.sin(a) * R * 0.62, R * 1.12, 0, 7); c.fill(); } c.restore(); const near = Math.abs(s.L - toLab(...g)[0]) < 0.17; if (near) { c.strokeStyle = css(shade(s.rgb, light ? -0.2 : 0.25)); c.lineWidth = 2 * u; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke(); } };
    ball(cx, cy, Rs, sun, false);
    const boxes: number[][] = [[cx - Rs, cy - Rs, cx + Rs, cy + Rs], ...ps.map((p) => [p.x - p.R, p.y - p.R, p.x + p.R, p.y + p.R])], K = new Set(L.keep.map((k) => k.i));
    for (const p of ps) { ball(p.x, p.y, p.R, p.s, true); const mo = Math.min(12, p.n - 1); for (let i = 0; i < mo; i++) { const ring = i < 5 ? 0 : 1, a = (i / (ring ? 7 : 5)) * 6.2832 + p.a + ring, d = p.R + (11 + ring * 10) * u; c.fillStyle = css(shade(p.s.rgb, light ? -0.04 : 0.09)); c.beginPath(); c.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 2.9 * u, 0, 7); c.fill(); } }
    text(c, cap(nm(sun)), cx, cy + 9 * u, clamp(Rs * 0.24, 18 * u, 32 * u), inkOn(sun.rgb), { bold: true, align: "center", max: Rs * 1.7 });
    for (const p of [...ps].sort((a, b) => +K.has(b.s.i) - +K.has(a.s.i) || b.R - a.R)) { const s = cap(nm(p.s)), z = (K.has(p.s.i) ? 25 : 20) * u; c.font = `700 ${z}px sans-serif`; const tw = c.measureText(s).width * 0.98, off = p.R + (p.n > 6 ? 30 : p.n > 1 ? 20 : 9) * u, spots: Pt[] = [[p.x + off, p.y + z * 0.35], [p.x - off - tw, p.y + z * 0.35], [p.x - tw / 2, p.y + off + z], [p.x - tw / 2, p.y - off]]; const ok = spots.find(([x, y]) => x > 8 * u && x + tw < w - 8 * u && y - z > 0 && y < h - 120 * u && !boxes.some((b) => x < b[2] + 4 * u && x + tw > b[0] - 4 * u && y - z < b[3] && y > b[1])); if (!ok) continue; boxes.push([ok[0], ok[1] - z, ok[0] + tw, ok[1]]); text(c, s, ok[0], ok[1], z, ink, { bold: true, a: K.has(p.s.i) ? 1 : 0.8 }); }
    const last = ps.at(-1), first = ps[0], line = !last ? "One color, and nothing in orbit." : ps.length === 1 ? `${cap(nm(last.s))} is alone, far from ${nm(sun)}.` : `${cap(nm(first.s))} stays closest to ${nm(sun)}. ${cap(nm(last.s))} is the farthest out.`;
    foot(c, o, "Orbits", line, g); return line;
  },
};

/** Gap between two convex shapes along the axis that parts them best. Below 0 they overlap. */
function gap(a: Pt[], b: Pt[]) {
  let d = -1e9, nx = 1, ny = 0;
  for (const [p, q, f] of [[a, b, 1], [b, a, -1]] as const) for (let i = 0; i < p.length; i++) { const s = p[i], t = p[(i + 1) % p.length], l = Math.hypot(t[0] - s[0], t[1] - s[1]); if (l < 1e-6) continue; const X = (t[1] - s[1]) / l, Y = -(t[0] - s[0]) / l; let e = 1e9; for (const v of q) e = Math.min(e, (v[0] - s[0]) * X + (v[1] - s[1]) * Y); if (e > d) { d = e; nx = X * f; ny = Y * f; } }
  return { d, nx, ny };
}
const arc = (n: number, a0: number, a1: number, R = 1): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [Math.cos(a) * R, Math.sin(a) * R]; });
export const contact: Study = {
  id: "contact", name: "Touching shapes", group: "Themes", theme: "modern", ...CARD,
  says: "Two shapes touch only where their colors share an edge in the picture. The ground is the largest color, at full strength.",
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, L = o.look!, P = pulls(m), K = new Set(L.keep.map((k) => k.i)), bg = m.pal[0], FH = h - 150 * u; fill(c, bg.rgb, w, h);
    const n = [3, 5, 6, 7, 8][L.busy - 1], rest = m.pal.slice(1), pickd = [...new Set([...rest.filter((s) => K.has(s.i)), ...[...rest].sort((a, b) => P[b.i] / b.share - P[a.i] / a.share).slice(0, 2), ...rest])].slice(0, Math.max(n, K.size)), sum = pickd.reduce((t, s) => t + s.share, 0) || 1, tot = Math.min(0.56, Math.max(0.3, sum * 1.15));
    const S = pickd.map((s) => {
      const b = biggest(m, s.i), bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1, f = b.n / (bw * bh), as = bw / bh, edge = [b.x0 <= 1, b.x1 >= m.w - 2, b.y0 <= 1, b.y1 >= m.h - 2].filter(Boolean).length, A = Math.max((s.share / sum) * tot, 0.0016) * w * FH; let p: Pt[];
      if (f > 0.86) { const a = clamp(as, 0.14, 7); p = [[-a, -1], [a, -1], [a, 1], [-a, 1]]; }
      else if (Math.max(as, 1 / as) > 2.6) { const a = clamp(Math.max(as, 1 / as), 3, 8), t = as > 1 ? -0.14 : Math.PI / 2 - 0.14; p = ([[-a, -1], [a, -1], [a, 1], [-a, 1]] as Pt[]).map(([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]); }
      else if (edge >= 2) { const q = s.x < 0.5 ? (s.y < 0.5 ? 0 : 3) : s.y < 0.5 ? 1 : 2; p = [[0, 0], ...arc(22, (q * Math.PI) / 2, ((q + 1) * Math.PI) / 2)]; }
      else if (f > 0.6) p = arc(39, 0, 6.2832 * (39 / 40));
      else if (s.i % 2) { let hi = 0, lo = 0; m.map.forEach((v, i) => { if (v === s.i) ((i / m.w) | 0) < b.y ? hi++ : lo++; }); p = hi > lo ? arc(26, 0, Math.PI) : arc(26, Math.PI, 2 * Math.PI); }
      else p = [[-1, 0.8], [0.1, -1], [1, 0.8]];
      if (p.length === 4) { const e = Math.sqrt(A / Math.abs(area(p))), xs = p.map((q) => q[0]), wide = (Math.max(...xs) - Math.min(...xs)) * e, lim = w * 0.86; if (wide > lim) { const f = lim / wide; p = p.map(([x, y]) => [x * f, y / f]); } }
      const [mx, my] = middle(p), k = Math.sqrt(A / Math.abs(area(p))); if (area(p) < 0) p.reverse(); p = p.map(([x, y]) => [(x - mx) * k, (y - my) * k]);
      return { s, p, A, x: lerp(0.16, 0.84, s.x) * w, y: lerp(0.14, 0.86, s.y) * FH, hx: s.x * w, hy: s.y * FH, k: K.has(s.i) };
    }), world = (s: (typeof S)[0]) => s.p.map(([x, y]): Pt => [x + s.x, y + s.y]);
    // The strongest borders that make no loop become contacts; everything else keeps its distance.
    const root = S.map((_, i) => i), idx = new Map(S.map((s, i) => [s.s.i, i])), pairs = touching(m).filter((t) => idx.has(t.a.i) && idx.has(t.b.i)).map((t) => [idx.get(t.a.i)!, idx.get(t.b.i)!].sort((a, b) => a - b)).filter(([i, j]) => { const a = root[i], b = root[j]; if (a === b) return false; root.forEach((v, k) => { if (v === b) root[k] = a; }); return true; }), air = 22 * u, M = 40 * u, fits = (s: (typeof S)[0]) => s.p.every(([x, y]) => x + s.x >= M && x + s.x <= w - M && y + s.y >= M && y + s.y <= FH);
    // Placed one at a time, each against the color it touches most, so every contact is real. If one has no room, all shrink and it starts again.
    const lay = (go: number) => {
      const put: number[] = [], left = new Set(S.map((_, i) => i));
      while (left.size) {
        const link = pairs.find(([i, j]) => put.includes(i) !== put.includes(j)), at = link && put.includes(link[0]) ? link[0] : link?.[1], i = link ? (at === link[0] ? link[1] : link[0]) : pairs.find(([i]) => left.has(i))?.[0] ?? [...left][0], a = S[i]; let best: Pt | undefined, bs = 1e9;
        const clear = () => fits(a) && put.every((j) => { const d = gap(world(a), world(S[j])).d; return j === at ? d > -0.6 * u : d > air; }), tryAt = (x: number, y: number) => { a.x = x; a.y = y; if (!clear()) return; const v = Math.hypot(x - a.hx, y - a.hy) * (1 + 0.9 * (go % 16 ? Math.abs(Math.sin((x * 1.7 + y * 2.3 + go * 91.7) / u)) : 0)); if (v < bs) { bs = v; best = [x, y]; } };
        if (at === undefined) for (let q = 0; q < 260; q++) { const t = q * 2.4, R = Math.sqrt(q / 260) * w * 0.8; tryAt(a.hx + Math.cos(t) * R, a.hy + Math.sin(t) * R); }
        else for (let q = 0; q < 72; q++) { const t = (q / 72) * 6.2832, b = S[at]; let lo = 0, hi = w * 1.6; for (let z = 0; z < 16; z++) { const d = (lo + hi) / 2; a.x = b.x + Math.cos(t) * d; a.y = b.y + Math.sin(t) * d; if (gap(world(a), world(b)).d > 0) hi = d; else lo = d; } tryAt(b.x + Math.cos(t) * hi, b.y + Math.sin(t) * hi); }
        if (!best) return false; [a.x, a.y] = best; put.push(i); left.delete(i);
      }
      return true;
    };
    for (let z = 1; z < 340 && !lay(z - 1); z++) if (z % 16 === 0) for (const s of S) { s.p = s.p.map(([x, y]) => [x * 0.94, y * 0.94]); s.A *= 0.8836; }
    { const span = () => { const A = S.flatMap(world); return [A.map((p) => p[0]), A.map((p) => p[1])]; }, [X, Y] = S.length ? span() : [[0, 1], [0, 1]], k = Math.min((w - 2 * M) / (Math.max(...X) - Math.min(...X)), (FH - M) / (Math.max(...Y) - Math.min(...Y)), 1.9); if (S.length > 1 && k > 1) for (const s of S) { s.x *= k; s.y *= k; s.p = s.p.map(([x, y]) => [x * k, y * k]); }
      const [xs, ys] = S.length ? span() : [X, Y], dx = w / 2 - (Math.min(...xs) + Math.max(...xs)) / 2, dy = (FH + M) / 2 - (Math.min(...ys) + Math.max(...ys)) / 2; if (S.length) for (const s of S) { s.x += dx; s.y += dy; } }
    const met = pairs.filter(([i, j]) => { const d = gap(world(S[i]), world(S[j])).d; return d < 3 * u; }).length;
    for (const s of S) { path(c, world(s)); c.fillStyle = css(s.s.rgb); c.fill(); if (dist(s.s.lab, bg.lab) < 0.05) { c.strokeStyle = css(shade(s.s.rgb, bg.L > 0.5 ? -0.12 : 0.14)); c.lineWidth = 2 * u; c.stroke(); } }
    const t = pairs[0], line = !S.length ? "One color, so nothing can touch." : S.length === 1 ? `${cap(nm(S[0].s))} sits alone on ${nm(bg)}.` : !t ? `${cap(nm(bg))} holds every color apart.` : `Of these shapes, ${nm(S[t[0]].s)} and ${nm(S[t[1]].s)} share the longest edge. ${met === pairs.length ? "" : `${met} of ${pairs.length} contacts drawn.`}`.trim();
    foot(c, o, "Touching shapes", line, bg.rgb); return line;
  },
};

export const pair: Study = {
  id: "pair", name: "Only two", group: "Themes", theme: "minimal", ...CARD,
  says: "The two colors that hold the picture together, in their real ratio, and one dot of the loudest other color.",
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, L = o.look!, P = pulls(m), K = new Set(L.keep.map((k) => k.i)), t = touching(m).map((q) => ({ ...q, z: q.v * dist(q.a.lab, q.b.lab) * (K.has(q.a.i) || K.has(q.b.i) ? 1.5 : 1) })).sort((a, b) => b.z - a.z)[0];
    if (!t) { fill(c, m.pal[0].rgb, w, h); const line = "One color is the whole picture."; foot(c, o, "Only two", line, m.pal[0].rgb); return line; }
    const fits = (b: Blob) => (b.n / ((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1))) * b.n ** 0.15, [A, B] = t.a.share >= t.b.share ? [t.a, t.b] : [t.b, t.a], own = m.blobs.filter((b) => b.c === B.i && b.n > biggest(m, B.i).n * 0.4), b = own.sort((a, z) => fits(z) - fits(a))[0], FH = h - 150 * u, part = B.share / (A.share + B.share); fill(c, A.rgb, w, h);
    // Its real outline, smoothed, then scaled so the ratio of the two areas is exact.
    let p = outline(m, b, 72); for (let q = 0; q < 6 - L.busy; q++) p = p.map((v, i) => { const a = p[(i + p.length - 1) % p.length], z = p[(i + 1) % p.length]; return [v[0] * 0.5 + (a[0] + z[0]) / 4, v[1] * 0.5 + (a[1] + z[1]) / 4]; });
    const [mx, my] = middle(p), k = Math.sqrt((part * w * h) / Math.max(1e-6, Math.abs(area(p)))); let X = (b.x / m.w) * w, Y = (b.y / m.h) * FH; p = p.map(([x, y]) => [(x - mx) * k, (y - my) * k]); const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), wide = Math.max(...xs) - Math.min(...xs), tall = Math.max(...ys) - Math.min(...ys);
    // Too long to fit at its true area: squash it, which keeps the area, before letting it run off the frame.
    const sq = clamp(Math.max(wide / (w * 0.94), 1) / Math.max(tall / (FH * 0.96), 1), 0.35, 2.8); p = p.map(([x, y]) => [x / sq, y * sq]); const x0 = Math.min(...p.map((q) => q[0])), x1 = Math.max(...p.map((q) => q[0])), y0 = Math.min(...p.map((q) => q[1])), y1 = Math.max(...p.map((q) => q[1])); X = clamp(X, Math.min(-x0 + 34 * u, w / 2 - (x0 + x1) / 2), Math.max(w - 34 * u - x1, w / 2 - (x0 + x1) / 2)); Y = clamp(Y, Math.min(-y0 + 34 * u, FH / 2 - (y0 + y1) / 2), Math.max(FH - y1, FH / 2 - (y0 + y1) / 2));
    soft(c, p.map(([x, y]) => [x + X, y + Y])); c.fillStyle = css(B.rgb); c.fill();
    const D = m.pal.filter((s) => s !== A && s !== B).sort((a, z) => +K.has(z.i) - +K.has(a.i) || P[z.i] / z.share - P[a.i] / a.share)[0];
    if (D) { const q = biggest(m, D.i), R = clamp(Math.sqrt((D.share * w * h) / Math.PI), (K.has(D.i) ? 22 : 9) * u, w * 0.16); c.fillStyle = css(D.rgb); c.beginPath(); c.arc(clamp((q.x / m.w) * w, R + 34 * u, w - R - 34 * u), clamp((q.y / m.h) * FH, R + 34 * u, FH - R), R, 0, 7); c.fill(); }
    const all = A.share + B.share, line = m.pal.length === 2 ? `These two are the whole picture: ${pct(A.share)} ${nm(A)}, ${pct(B.share)} ${nm(B)}.` : `${cap(nm(A))} and ${nm(B)} are ${pct(all)} of the picture. The dot is ${nm(D!)}, ${pct(D!.share)}.`; foot(c, o, "Only two", line, A.rgb); return line;
  },
};
