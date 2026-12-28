import { chroma, clamp, css, dist, hue, inkOn, lerp, mixLab, pigment, shade, toLab, toRgb, type Lab, type RGB } from "../color.ts";
import type { Blob, Model, Swatch } from "../analyze.ts";
import { between, fbm, noise, pick, rng, shuffle, smooth } from "../kit.ts";
import type { Ctx } from "../paint.ts";
import { at, canvas, cap, CARD, chain, ctxOf, darker, fill, foot, ground, label, nm, pct, pixels, STRIP, SQUARE, text, touching, uv, type Study } from "../study.ts";

const mul = (a: RGB, b: RGB, t: number): RGB => [a[0] * lerp(1, b[0] / 255, t), a[1] * lerp(1, b[1] / 255, t), a[2] * lerp(1, b[2] / 255, t)];
const paper = (x: number, y: number, s = 0) => (noise(x * 0.8, y * 0.8, s) - 0.5) * 5 + (fbm(x * 0.05, y * 0.05, s + 2, 2) - 0.5) * 6;

/** One color's biggest region as a soft mask, sampled -1..1 around its own center. */
function shape(m: Model, b: Blob) {
  const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1, S = 44, k = Math.max(bw, bh) / S, g = new Float32Array((S + 12) ** 2), N = S + 12;
  const seen = new Set<number>(), st = [[...m.map.keys()].find((i) => m.map[i] === b.c && i % m.w >= b.x0 && i % m.w <= b.x1 && ((i / m.w) | 0) >= b.y0 && ((i / m.w) | 0) <= b.y1 && Math.hypot((i % m.w) - b.x, ((i / m.w) | 0) - b.y) < Math.max(bw, bh)) ?? 0];
  // Everything of this color inside the box; close enough to the region, and cheaper than a second flood
  void seen; void st;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = b.x0 + bw / 2 + (x - N / 2) * k, Y = b.y0 + bh / 2 + (y - N / 2) * k; if (X >= b.x0 && X <= b.x1 && Y >= b.y0 && Y <= b.y1 && m.map[(clamp(Y, 0, m.h - 1) | 0) * m.w + (clamp(X, 0, m.w - 1) | 0)] === b.c) g[y * N + x] = 1; }
  let a = g;
  for (let p = 0; p < 3; p++) { const o = new Float32Array(N * N); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += a[(y + j) * N + x + i]; o[y * N + x] = s / 9; } a = o; }
  let area = 0; for (const v of a) if (v > 0.42) area++;
  return { at: (u: number, v: number) => { const x = clamp((u * 0.5 + 0.5) * N, 0, N - 1.01), y = clamp((v * 0.5 + 0.5) * N, 0, N - 1.01), i = x | 0, j = y | 0, s = x - i, t = y - j, z = Math.min(N - 1, j + 1), q = Math.min(N - 1, i + 1); return lerp(lerp(a[j * N + i], a[j * N + q], s), lerp(a[z * N + i], a[z * N + q], s), t); }, fill: area / (N * N) };
}

export const islands: Study = {
  id: "islands", name: "Island chart", group: "Places", ...CARD,
  says: "Each color is an island with the outline of its real shape in the image. Ferries run only between colors that touch.",
  draw(c, m, { w, h, r }) {
    const u = w / 1080, base = ground(m, 0.965, 0.008), n = Math.min(11, m.pal.length), H = h - 130 * u;
    const is = m.pal.slice(0, n).map((s) => { const b = m.blobs.find((q) => q.c === s.i)!, f = shape(m, b); return { s, f, R: (Math.sqrt((s.share + 0.008) / Math.max(0.12, f.fill)) * 0.36 + 0.035) * w, x: lerp(0.16, 0.84, s.x) * w + between(r, -30, 30) * u, y: lerp(0.12, 0.88, s.y) * H + between(r, -30, 30) * u }; });
    for (let t = 0; t < 420; t++) for (const a of is) {
      for (const b of is) if (a !== b) { const dx = b.x - a.x || 1, dy = b.y - a.y, d = Math.hypot(dx, dy), want = (a.R + b.R) * 0.68 + 22 * u; if (d < want) { const k = ((want - d) / d) * 0.24; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } }
      const e = a.R * 0.62 + 24 * u; a.x = clamp(a.x, Math.min(e, w / 2), Math.max(w - e, w / 2)); a.y = clamp(a.y, Math.min(e, H / 2), Math.max(H - e, H / 2));
    }
    const sea = toRgb([0.9, m.pal[0].lab[1] * 0.15, -0.018]);
    // Pigment: soft coast, dark dried edge, grains in the paper, and bleeding where two islands come close
    const CW = Math.ceil(w / 4), CH = Math.ceil(h / 4), own = new Int8Array(CW * CH).fill(-1);
    pixels(c, w, h, (x, y) => {
      const X = x / u, Y = y / u, pg = paper(X, Y, 3);
      let p: RGB = [base[0] + pg, base[1] + pg, base[2] + pg], near = 0, two = 0, who = -1;
      const wx = (fbm(X * 0.012, Y * 0.012, 5, 4) - 0.5) * 0.5, wy = (fbm(X * 0.012, Y * 0.012, 9, 4) - 0.5) * 0.5, gr = noise(X * 0.55, Y * 0.55, 6), pool = fbm(X * 0.007, Y * 0.007, 12, 3);
      is.forEach((q, i) => {
        const a = (x - q.x) / q.R, b = (y - q.y) / q.R; if (Math.abs(a) > 1.35 || Math.abs(b) > 1.35) return;
        const v = q.f.at(a + wx * 0.45, b + wy * 0.45); if (v > near) { two = near; near = v; who = i; } else two = Math.max(two, v);
      });
      // One color to a place: where two islands meet, a channel stays open between them.
      if (who >= 0) { const e = near + (noise(X * 0.09, Y * 0.09, 2) - 0.5) * 0.09, cov = smooth(0.24, 0.34, e) * (two > 0.12 ? smooth(0.05, 0.14, near - two) : 1); if (cov > 0) { const rim = Math.exp(-(((e - 0.35) / 0.055) ** 2)); p = mul(p, is[who].s.rgb, cov * clamp(0.62 + pool * 0.38 + rim * 0.3 + (gr - 0.5) * 0.2 + near * 0.12, 0, 1.08)); if (cov > 0.6 && !(x % 4) && !(y % 4)) own[(y / 4) * CW + x / 4] = who; } }
      const shore = smooth(0.0, 0.2, near) * (1 - smooth(0.24, 0.32, near));
      if (near < 0.33) p = mul(p, sea, clamp((0.28 + shore * 0.95) * (0.7 + pool * 0.6)));
      return p;
    });
    // The point of each island farthest from its coast holds its name and its port.
    const D = Float32Array.from(own, (v) => (v < 0 ? 0 : 999)), dt = (i: number, j: number, d: number) => { D[i] = Math.min(D[i], (own[j] === own[i] ? D[j] : 0) + d); };
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const i = y * CW + x; if (own[i] < 0) continue; if (!x || !y || x === CW - 1 || y === CH - 1) { D[i] = 1; continue; } dt(i, i - 1, 1); dt(i, i - CW, 1); dt(i, i - CW - 1, 1.4); dt(i, i - CW + 1, 1.4); }
    for (let y = CH - 2; y > 0; y--) for (let x = CW - 2; x > 0; x--) { const i = y * CW + x; if (own[i] < 0) continue; dt(i, i + 1, 1); dt(i, i + CW, 1); dt(i, i + CW + 1, 1.4); dt(i, i + CW - 1, 1.4); }
    const spot = is.map((q) => ({ x: q.x, y: q.y, d: 0 })); D.forEach((d, i) => { const o = own[i]; if (o >= 0 && d > spot[o].d) spot[o] = { x: (i % CW) * 4, y: ((i / CW) | 0) * 4, d }; });
    const by = new Map(is.map((q, i) => [q.s.i, spot[i]])), ink: RGB = [44, 48, 58], fer = touching(m).filter((t) => by.has(t.a.i) && by.has(t.b.i)).slice(0, 7), vm = fer[0]?.v ?? 1;
    // Ferries sail on water only, with bigger dots for a longer shared border.
    fer.forEach((t, i) => { const a = by.get(t.a.i)!, b = by.get(t.b.i)!, dx = b.x - a.x, dy = b.y - a.y, k = i % 2 ? 0.16 : -0.16, mx = (a.x + b.x) / 2 - dy * k, my = (a.y + b.y) / 2 + dx * k, z = (2 + 3 * (t.v / vm)) * u, N = Math.max(2, Math.round(Math.hypot(dx, dy) / (z * 3.6))); c.fillStyle = css(ink, 0.72); for (let q = 0; q <= N; q++) { const f = q / N, x = (1 - f) ** 2 * a.x + 2 * f * (1 - f) * mx + f * f * b.x, y = (1 - f) ** 2 * a.y + 2 * f * (1 - f) * my + f * f * b.y; if (own[clamp((y / 4) | 0, 0, CH - 1) * CW + clamp((x / 4) | 0, 0, CW - 1)] >= 0) continue; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill(); } });
    is.forEach((q, i) => { const s = cap(q.s.name), z = 25 * u; c.font = `700 ${z}px 'Schibsted Grotesk'`; const tw = c.measureText(s).width, on = spot[i].d * 8 > tw * 0.9, x = clamp(spot[i].x, tw / 2 + 14 * u, w - tw / 2 - 14 * u), y = on ? spot[i].y + 9 * u : Math.min(H - 6 * u, spot[i].y + spot[i].d * 4 + 34 * u); if (!spot[i].d) return; if (!on) { c.strokeStyle = css(base, 0.85); c.lineWidth = 7 * u; c.lineJoin = "round"; c.textAlign = "center"; c.strokeText(s, x, y); } text(c, s, x, y, z, on ? inkOn(q.s.rgb) : ink, { bold: true, align: "center" }); });
    const busy = is.map((q) => ({ q, n: fer.filter((f) => f.a.i === q.s.i || f.b.i === q.s.i).length })).sort((a, b) => b.n - a.n)[0];
    const line = fer.length < 2 ? `${cap(nm(busy.q.s))} sails to only one place.` : `${cap(nm(busy.q.s))} is the main port: ${busy.n} of the ${fer.length} longest borders are its own.`;
    { const f = c.createLinearGradient(0, h - 190 * u, 0, h - 110 * u); f.addColorStop(0, css(ground(m, 0.955), 0)); f.addColorStop(1, css(ground(m, 0.955), 0.9)); c.fillStyle = f; c.fillRect(0, h - 190 * u, w, 190 * u); } foot(c, { w, h } as never, "Island chart", line, base);
    return line;
  },
};

export const pots: Study = {
  id: "pots", name: "Thrown pots", group: "Made things", ...CARD,
  says: "Every pot is as tall as the picture, and as wide as the amount of its color at each height. Sky colors are wide at the top, ground colors at the foot.",
  draw(c, m, { w, h, r }) {
    const u = w / 1080, g = ground(m, 0.88, 0.018), list = chain(m).filter((s) => s.share > 0.004).slice(0, 9), per = list.length > 4 ? 3 : 2, rows = Math.ceil(list.length / per);
    fill(c, g, w, h);
    const rh = (h - 150 * u) / rows, R = 64;
    let odd = { s: list[0], v: 0, top: true };
    list.forEach((s, k) => {
      const row = (k / per) | 0, inRow = Math.min(per, list.length - row * per), cw = w / inRow, cx = ((k % per) + 0.5) * cw, floor = (row + 1) * rh - 14 * u;
      if (k % per === 0) { const G = c.createLinearGradient(0, floor - 14 * u, 0, floor + 26 * u); G.addColorStop(0, css(shade(g, -0.05))); G.addColorStop(1, css(shade(g, -0.16))); c.fillStyle = G; c.fillRect(0, floor - 12 * u, w, 30 * u); c.fillStyle = css(shade(g, 0.04)); c.fillRect(0, floor - 13 * u, w, 3 * u); }
      const cnt = new Float32Array(R), sm = new Float32Array(R);
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.map[y * m.w + x] === s.i) cnt[Math.min(R - 1, ((y / m.h) * R) | 0)]++;
      for (let i = 0; i < R; i++) { let q = 0, n = 0; for (let j = -4; j <= 4; j++) if (i + j >= 0 && i + j < R) { const t = Math.exp(-j * j / 7); q += cnt[i + j] * t; n += t; } sm[i] = q / n; }
      const mx = Math.max(...sm), big = 0.62 + 0.38 * Math.sqrt(s.share / list.reduce((t, q) => Math.max(t, q.share), 0));
      const PH = rh * 0.8, PW = Math.min(cw * 0.42, rh * 0.42) * big;
      const prof = (t: number) => { const f = t * (R - 1), i = Math.floor(f), v = lerp(sm[i], sm[Math.min(R - 1, i + 1)], f - i) / mx; return PW * (0.34 + 0.66 * v ** 0.7) * (t < 0.03 ? 1 + (0.03 - t) * 2 : 1); };
      const over = m.pal.filter((q) => q !== s).map((q) => ({ q, v: m.adj[s.i][q.i] * (q.y < s.y ? 1.6 : 1) })).sort((a, b) => b.v - a.v)[0]?.q ?? s;
      const y0 = floor - PH, W2 = Math.ceil(PW * 1.15), cv = canvas(W2 * 2, PH + PW * 0.3), sd = (r() * 999) | 0, x2 = ctxOf(cv), im = x2.createImageData(cv.width, cv.height), d = im.data;
      const drip = (x: number) => 0.05 + (fbm(x * 0.02 / u + 9, 1, sd, 2) - 0.5) * 0.02;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
        const dx = x - W2; let t = y / PH, hit = -1;
        // The body, plus the curve of the base
        const rr = prof(clamp(t)), q = dx / rr;
        if (Math.abs(q) <= 1) { const sag = Math.sqrt(1 - q * q) * rr * 0.13; t = (y - sag) / PH; if (t >= 0 && t <= 1) hit = t; }
        if (hit < 0) continue;
        const rad = prof(hit), a = clamp(dx / rad, -1, 1), sl = (prof(clamp(hit + 0.02)) - prof(clamp(hit - 0.02))) / (0.04 * PH), gl = drip(dx) - hit, col = gl > 0 ? over.rgb : s.rgb;
        const lx = a * 0.9 + 0.34, f = 0.62 + 0.42 * Math.sqrt(Math.max(0, 1 - Math.min(1, lx * lx))) - sl * 0.1 + (fbm(dx * 0.05 / u, hit * 60, sd, 2) - 0.5) * 0.08 + (gl > 0 && gl < 0.012 ? 0.1 : 0);
        const sp = Math.exp(-(((a + 0.42) / 0.09) ** 2)) * 26 * (0.35 + 0.65 * noise(3, hit * 9, sd)) * (hit > 0.05 ? 1 : 0), i = (y * cv.width + x) * 4, edge = smooth(1, 0.96, Math.abs(dx) / rad);
        d[i] = clamp(col[0] * f + sp, 0, 255); d[i + 1] = clamp(col[1] * f + sp, 0, 255); d[i + 2] = clamp(col[2] * f + sp, 0, 255); d[i + 3] = 255 * edge;
      }
      const G = c.createRadialGradient(cx + PW * 0.2, floor - 4 * u, 0, cx + PW * 0.2, floor - 4 * u, PW * 1.15); G.addColorStop(0, "rgba(0,0,0,.42)"); G.addColorStop(1, "rgba(0,0,0,0)"); c.save(); c.translate(0, floor * 0.88); c.scale(1, 0.12); c.fillStyle = G; c.translate(0, -floor * 0.0); c.beginPath(); c.restore();
      c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.ellipse(cx + 10 * u, floor + 2 * u, prof(1) * 1.2, 9 * u, 0, 0, 7); c.fill();
      x2.putImageData(im, 0, 0); c.drawImage(cv as CanvasImageSource, cx - W2, y0 - prof(1) * 0.1);
      const rim = prof(0); c.fillStyle = css(shade(over.rgb, -0.2)); c.beginPath(); c.ellipse(cx, y0 - prof(1) * 0.1 + 3 * u, rim * 0.97, rim * 0.14, 0, 0, 7); c.fill(); c.strokeStyle = css(shade(over.rgb, 0.06)); c.lineWidth = 5 * u; c.stroke();
      const off = Math.abs(s.y - 0.5); if (off > odd.v) odd = { s, v: off, top: s.y < 0.5 };
    });
    const line = `${cap(nm(odd.s))} lives near the ${odd.top ? "top" : "bottom"}, so its pot is ${odd.top ? "wide at the shoulder" : "heavy at the foot"}.`;
    foot(c, { w, h } as never, "Thrown pots", line, g);
    return line;
  },
};

export const weave: Study = {
  id: "weave", name: "One color per thread", group: "Made things", ...SQUARE,
  says: "Every thread is a single color from end to end. The picture only appears where threads cross.",
  draw(c, m, { w, h }) {
    const u = w / 1080, nx = 180, ny = 180, tgt: Lab[] = [], P = m.pal.map((s) => s.lab), k = P.length, asp = m.w / m.h;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const U = asp > 1 ? 0.5 + ((x + 0.5) / nx - 0.5) / asp : (x + 0.5) / nx, V = asp > 1 ? (y + 0.5) / ny : 0.5 + ((y + 0.5) / ny - 0.5) * asp; tgt.push(P[label(m, U, V)]); }
    const E = P.map((p) => Float32Array.from(tgt, (t) => dist(p, t))), warp = new Uint8Array(nx), weft = new Uint8Array(ny), idx = (f: (j: number) => number, n: number) => { let b = 0, bv = 1e9; for (let q = 0; q < k; q++) { let s = 0; for (let j = 0; j < n; j++) s += E[q][f(j)]; if (s < bv) { bv = s; b = q; } } return [b, bv]; };
    for (let x = 0; x < nx; x++) warp[x] = idx((j) => j * nx + x, ny)[0];
    for (let y = 0; y < ny; y++) weft[y] = idx((j) => y * nx + j, nx)[0];
    for (let it = 0; it < 9; it++) {
      for (let x = 0; x < nx; x++) { let b = warp[x], bv = 1e9; for (let q = 0; q < k; q++) { let s = 0; for (let y = 0; y < ny; y++) { const i = y * nx + x; s += Math.min(E[q][i], E[weft[y]][i]) + E[q][i] * 0.06; } if (s < bv) { bv = s; b = q; } } warp[x] = b; }
      for (let y = 0; y < ny; y++) { let b = weft[y], bv = 1e9; for (let q = 0; q < k; q++) { let s = 0; for (let x = 0; x < nx; x++) { const i = y * nx + x; s += Math.min(E[q][i], E[warp[x]][i]) + E[q][i] * 0.06; } if (s < bv) { bv = s; b = q; } } weft[y] = b; }
    }
    const up = new Uint8Array(nx * ny); let err = 0;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = y * nx + x, a = E[warp[x]][i], b = E[weft[y]][i]; up[i] = Math.abs(a - b) < 0.015 ? (x + y) & 1 : a < b ? 1 : 0; if (y > 5 && [1, 2, 3, 4, 5, 6].every((q) => up[i - q * nx] === up[i])) up[i] ^= 1; err += E[up[i] ? warp[x] : weft[y]][i]; }
    const flat = Math.min(...E.map((e) => e.reduce((s, v) => s + v, 0))), kept = clamp(1 - err / (flat || 1));
    const cw = w / nx, wv = warp.map((v) => v), W = (x: number) => m.pal[wv[x]].rgb;
    pixels(c, w, h, (px, py) => {
      const X = px / cw, Y = py / cw, x = Math.min(nx - 1, X | 0), y = Math.min(ny - 1, Y | 0), o = up[y * nx + x], a = (o ? X - x : Y - y) * 2 - 1, b = (o ? Y - y : X - x) * 2 - 1, p = o ? W(x) : m.pal[weft[y]].rgb;
      const f = (1.1 - 0.42 * a * a) * (1 - 0.24 * b * b) + (noise(px * 0.9 / u, py * 0.9 / u, 3) - 0.5) * 0.16 + (o ? 0.02 : 0);
      return [clamp(p[0] * f, 0, 255), clamp(p[1] * f, 0, 255), clamp(p[2] * f, 0, 255)];
    });
    return `${nx + ny} threads, one color each, keep ${pct(kept)} of this picture.`;
  },
};

export const flags: Study = {
  id: "flags", name: "Flags for how they meet", group: "Made things", ...CARD,
  says: "A disc means one color sits inside the other. Bands mean one lies above. Teeth mean they interlock.",
  draw(c, m, { w, h }) {
    const u = w / 1080, g = ground(m, 0.965), t = touching(m).filter((p) => dist(p.a.lab, p.b.lab) > 0.11).slice(0, 12), n = Math.max(1, t.length), cols = n > 6 ? 3 : n > 1 ? 2 : 1, rows = Math.ceil(n / cols), pad = 48 * u, gp = 34 * u;
    fill(c, g, w, h);
    const fw = (w - pad * 2 - gp * (cols - 1)) / cols, ch = (h - 190 * u - pad) / rows, fh = Math.min(fw * 0.66, ch - 58 * u), ink = inkOn(g);
    let inside = 0;
    t.forEach(({ a, b }, k) => {
      const [A, B] = a.share > b.share ? [b, a] : [a, b], tot = m.adj[A.i].reduce((s, v) => s + v, 0), enc = m.adj[A.i][B.i] / (tot || 1), teeth = Math.round(clamp((m.adj[A.i][B.i] / Math.sqrt(A.share)) * 26, 0, 13)), dx = B.x - A.x, dy = (B.y - A.y) * (m.h / m.w), ang = Math.atan2(dy, dx), third = [...m.pal].filter((q) => q !== A && q !== B).sort((p, q) => m.adj[A.i][q.i] * m.adj[B.i][q.i] - m.adj[A.i][p.i] * m.adj[B.i][p.i]).at(-1);
      const x = pad + (k % cols) * (fw + gp), y = pad + ((k / cols) | 0) * ch, cv = canvas(fw, fh), f = ctxOf(cv), share = clamp(A.share / (A.share + B.share), 0.24, 0.5);
      f.fillStyle = css(B.rgb); f.fillRect(0, 0, fw, fh);
      let how = "";
      if (enc > 0.6) { how = "inside"; inside++; f.fillStyle = css(A.rgb); const cx = fw * lerp(0.28, 0.72, A.x), rad = fh * clamp(0.17 + share * 0.45, 0.2, 0.4); f.beginPath(); if (A.soft > 0.6) { f.moveTo(cx, fh / 2 - rad); f.lineTo(cx + rad * 1.3, fh / 2); f.lineTo(cx, fh / 2 + rad); f.lineTo(cx - rad * 1.3, fh / 2); } else f.arc(cx, fh / 2, rad, 0, 7); f.fill(); }
      else {
        const deg = Math.abs(Math.sin(ang)), vert = deg < 0.5, diag = deg > 0.42 && deg < 0.8;
        f.save();
        const flip = vert ? dx < 0 : dy < 0, z = teeth >= 5, stripe = third && m.adj[A.i][third.i] > 0.004;
        const edge = (o: number) => { f.beginPath(); if (diag) { const q = fw * (share + 0.32) + o; if (dx * dy > 0) { f.moveTo(0, 0); f.lineTo(q, 0); f.lineTo(0, fh * (q / fw) * 1.25); } else { f.moveTo(0, fh); f.lineTo(q, fh); f.lineTo(0, fh - fh * (q / fw) * 1.25); } f.closePath(); } else { const L = vert ? fw : fh, S = vert ? fh : fw, q = L * share + o, N = z ? teeth : 1, am = z ? S / N * 0.55 : 0, P = (s: number, l: number) => { const v = flip ? L - l : l; vert ? f.lineTo(v, s) : f.lineTo(s, v); }; P(0, 0); for (let i = 0; i <= N; i++) { P((i / N) * S, q); if (i < N && z) P(((i + 0.5) / N) * S, q + am); } P(S, 0); f.closePath(); } };
        if (stripe) { edge(fh * 0.075); f.fillStyle = css(third!.rgb); f.fill(); }
        edge(0); f.fillStyle = css(A.rgb); f.fill(); f.restore();
        how = z ? "interlocked" : diag ? "on a slant" : vert ? "side by side" : dy > 0 ? "above" : "below";
      }
      // Cloth: a slow wave moves and shades every column
      for (let i = 0; i < fw; i++) { const s = Math.sin((i / fw) * 7.5 + k) * (i / fw), off = s * 6 * u; c.drawImage(cv as CanvasImageSource, i, 0, 1, fh, x + i, y + off, 1.3, fh); const l = Math.cos((i / fw) * 7.5 + k) * (0.35 + (i / fw) * 0.65); c.fillStyle = l > 0 ? `rgba(255,255,255,${l * 0.2})` : `rgba(0,0,0,${-l * 0.2})`; c.fillRect(x + i, y + off, 1.3, fh); }
      c.fillStyle = css(ink, 0.8); c.fillRect(x - 5 * u, y - 9 * u, 4 * u, fh + 18 * u);
      text(c, `${cap(nm(A))}, ${how}${how === "inside" || how === "above" || how === "below" ? " " : " with "}${nm(B)}`, x, y + fh + 34 * u, 20 * u, ink, { a: 0.8, max: fw });
    });
    const line = t.length ? `${t.length} pairs meet here. ${inside ? `In ${inside}, one color is held inside the other.` : "None is held inside another."}` : "Its colors are too alike to fly a flag.";
    foot(c, { w, h } as never, "Flags for how they meet", line, g);
    return line;
  },
};

export const front: Study = {
  id: "front", name: "Warm front", group: "Places", ...CARD,
  says: "The line where warm color meets cool color, drawn as weather. The more vivid side is pushing.",
  draw(c, m, { w, h, r }) {
    const u = w / 1080, G = 60, gh = Math.max(8, Math.round((G * m.h) / m.w)), g = ground(m, 0.965), mapH = Math.min(h - 170 * u, (w * gh) / G * 1.35);
    fill(c, g, w, h);
    const grid = (f: (l: Lab) => number) => { let a = Float32Array.from({ length: G * gh }, (_, i) => { let s = 0; for (let q = 0; q < 4; q++) s += f(m.pal[label(m, ((i % G) + 0.25 + (q % 2) * 0.5) / G, ((i / G | 0) + 0.25 + (q >> 1) * 0.5) / gh)].lab); return s / 4; }); for (let p = 0; p < 7; p++) a = a.map((_, i) => { const x = i % G, y = (i / G) | 0; let s = 0, n = 0; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const X = x + k, Y = y + j; if (X >= 0 && Y >= 0 && X < G && Y < gh) { s += a[Y * G + X]; n++; } } return s / n; }); return a; };
    const warm = grid((l) => chroma(l) * Math.cos(((hue(l) - 55) * Math.PI) / 180)), viv = grid(chroma), med = [...warm].sort((a, b) => a - b)[warm.length >> 1], sx = w / G, sy = mapH / gh;
    const S = (a: Float32Array, x: number, y: number) => { const X = clamp(x, 0, G - 1.001), Y = clamp(y, 0, gh - 1.001), i = X | 0, j = Y | 0, s = X - i, t = Y - j; return lerp(lerp(a[j * G + i], a[j * G + i + 1], s), lerp(a[Math.min(gh - 1, j + 1) * G + i], a[Math.min(gh - 1, j + 1) * G + i + 1], s), t); };
    pixels(c, w, mapH, (x, y) => { const p = m.pal[label(m, x / w, y / mapH)].rgb, k = paper(x / u, y / u); return [lerp(g[0], p[0], 0.5) + k, lerp(g[1], p[1], 0.5) + k, lerp(g[2], p[2], 0.5) + k]; });
    const iso = (a: Float32Array, v: number) => {
      const seg: [number, number, number, number][] = [];
      for (let y = 0; y < gh - 1; y++) for (let x = 0; x < G - 1; x++) { const q = [a[y * G + x], a[y * G + x + 1], a[(y + 1) * G + x + 1], a[(y + 1) * G + x]], P: [number, number][] = []; const E = [[0, 1, x, y, 1, 0], [1, 2, x + 1, y, 0, 1], [3, 2, x, y + 1, 1, 0], [0, 3, x, y, 0, 1]]; for (const [i, j, X, Y, dx, dy] of E) if (q[i] > v !== q[j] > v) { const t = (v - q[i]) / (q[j] - q[i]); P.push([X + dx * t, Y + dy * t]); } for (let i = 0; i + 1 < P.length; i += 2) seg.push([...P[i], ...P[i + 1]]); }
      const paths: [number, number][][] = [], left = new Set(seg), key = (x: number, y: number) => Math.round(x * 500) + "," + Math.round(y * 500), ends = new Map<string, (typeof seg)[0][]>();
      for (const s of seg) for (const k of [key(s[0], s[1]), key(s[2], s[3])]) (ends.get(k) ?? ends.set(k, []).get(k)!).push(s);
      while (left.size) { const s = left.values().next().value!; left.delete(s); const p: [number, number][] = [[s[0], s[1]], [s[2], s[3]]]; for (const side of [1, 0]) for (;;) { const e = side ? p.at(-1)! : p[0], n = ends.get(key(...e))?.find((q) => left.has(q)); if (!n) break; left.delete(n); const o: [number, number] = key(n[0], n[1]) === key(...e) ? [n[2], n[3]] : [n[0], n[1]]; side ? p.push(o) : p.unshift(o); } paths.push(p); }
      return paths.sort((a, b) => b.length - a.length);
    };
    const line = (p: [number, number][]) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo((x + 0.5) * sx, (y + 0.5) * sy) : c.moveTo((x + 0.5) * sx, (y + 0.5) * sy))); c.stroke(); };
    c.save(); c.beginPath(); c.rect(0, 0, w, mapH); c.clip(); c.lineJoin = "round";
    const lo = Math.min(...viv), hi = Math.max(...viv); c.strokeStyle = "rgba(30,34,48,.36)"; c.lineWidth = 1.6 * u;
    for (let i = 1; i < 6; i++) iso(viv, lo + ((hi - lo) * i) / 6).forEach((p) => p.length > 6 && line(p));
    const range = Math.max(...warm) - Math.min(...warm), fr = range > 0.02 ? iso(warm, med).filter((p) => p.length > 9).slice(0, 5) : [], hot = "#c8202f", cold = "#1f4fc4"; let push = 0;
    for (const p of fr) {
      let d = 0; const nor = (i: number) => { const a = p[Math.max(0, i - 2)], b = p[Math.min(p.length - 1, i + 2)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let n: [number, number] = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; if (S(warm, p[i][0] + n[0] * 2, p[i][1] + n[1] * 2) < med) n = [-n[0], -n[1]]; return n; };
      p.forEach((q, i) => { const n = nor(i); d += S(viv, q[0] + n[0] * 3, q[1] + n[1] * 3) - S(viv, q[0] - n[0] * 3, q[1] - n[1] * 3); });
      const W = d > 0; push += d; c.strokeStyle = c.fillStyle = W ? hot : cold; c.lineWidth = 6 * u; line(p);
      let run = 0;
      for (let i = 1; i < p.length - 1; i++) { run += Math.hypot((p[i][0] - p[i - 1][0]) * sx, (p[i][1] - p[i - 1][1]) * sy); if (run < 74 * u) continue; run = 0; const n = nor(i), k = W ? -1 : 1, a = Math.atan2(n[1] * k * sy, n[0] * k * sx), X = (p[i][0] + 0.5) * sx, Y = (p[i][1] + 0.5) * sy; c.beginPath(); if (W) c.arc(X, Y, 17 * u, a - 1.57, a + 1.57); else { c.moveTo(X - Math.sin(a) * 18 * u, Y + Math.cos(a) * 18 * u); c.lineTo(X + Math.cos(a) * 27 * u, Y + Math.sin(a) * 27 * u); c.lineTo(X + Math.sin(a) * 18 * u, Y - Math.cos(a) * 18 * u); } c.fill(); }
    }
    const spot = (a: Float32Array, max: boolean) => { let b = 0; a.forEach((v, i) => { const x = i % G, y = (i / G) | 0; if (x > 3 && x < G - 4 && y > 3 && y < gh - 4 && (max ? v > a[b] : v < a[b] || !b)) b = i; }); return b; };
    for (const [i, t, col] of [[spot(viv, true), "H", hot], [spot(viv, false), "L", cold]] as const) { const x = ((i % G) + 0.5) * sx, y = ((i / G | 0) + 0.5) * sy; c.lineWidth = 9 * u; c.strokeStyle = css(g, 0.9); c.font = `700 ${66 * u}px 'Schibsted Grotesk'`; c.textAlign = "center"; c.strokeText(t, x, y + 22 * u); text(c, t, x, y + 22 * u, 66 * u, col, { bold: true, align: "center" }); }
    const wl = Math.min(...warm), T = (v: number) => Math.round(lerp(-20, 35, (v - wl) / (range || 1)));
    for (let i = 0; i < 13; i++) { const x = between(r, 4, G - 5), y = between(r, 3, gh - 3); c.fillStyle = "#1e2230"; c.beginPath(); c.arc((x + 0.5) * sx, (y + 0.5) * sy, 4.5 * u, 0, 7); c.fill(); c.lineWidth = 6 * u; c.strokeStyle = css(g, 0.85); c.font = `700 ${23 * u}px 'Schibsted Grotesk'`; c.textAlign = "left"; const s = T(S(warm, x, y)) + "°"; c.strokeText(s, (x + 0.5) * sx + 11 * u, (y + 0.5) * sy - 8 * u); text(c, s, (x + 0.5) * sx + 11 * u, (y + 0.5) * sy - 8 * u, 23 * u, "#1e2230", { bold: true }); }
    c.restore();
    const hs = m.pal[label(m, (spot(warm, true) % G) / G, ((spot(warm, true) / G) | 0) / gh)], cs = m.pal[label(m, (spot(warm, false) % G) / G, ((spot(warm, false) / G) | 0) / gh)];
    const s = fr.length ? (push > 0 ? `Warm air is winning. ${cap(nm(hs))} pushes into ${nm(cs)}.` : `Turning cooler. ${cap(nm(cs))} pushes into ${nm(hs)}.`) : "No front today. One temperature throughout.";
    foot(c, { w, h } as never, "Warm front", s, g);
    return s;
  },
};

/** Every patch, largest first, with the color it touches most. */
function patches(m: Model) {
  const seen = new Uint8Array(m.map.length), out: { c: number; n: number; near: number }[] = [];
  for (let i0 = 0; i0 < seen.length; i0++) {
    if (seen[i0]) continue; const c = m.map[i0], st = [i0], by = new Array(m.pal.length).fill(0); seen[i0] = 1; let n = 0;
    while (st.length) { const i = st.pop()!, x = i % m.w; n++; for (const j of [x ? i - 1 : -1, x < m.w - 1 ? i + 1 : -1, i - m.w, i + m.w]) { if (j < 0 || j >= seen.length) continue; if (m.map[j] !== c) by[m.map[j]]++; else if (!seen[j]) { seen[j] = 1; st.push(j); } } }
    const b = Math.max(...by); out.push({ c, n, near: b ? by.indexOf(b) : -1 });
  }
  return out.sort((a, b) => b.n - a.n);
}
export const houses: Study = {
  id: "houses", name: "Narrow houses", group: "Places", ...STRIP,
  says: "One house per color. Neighbors on the street are neighbors in the picture, and every window is one patch, in the color that patch touches most.",
  strips: (m) => clamp(m.pal.length, 2, 10),
  draw(c, m, { w, h, r }) {
    const n = clamp(m.pal.length, 2, 10), sw = w / n, u = h / 2048, ord = chain(m).slice(0, n), list = Array.from({ length: n }, (_, i) => ord[i % ord.length]), pt = patches(m).filter((p) => p.n > m.map.length * 0.0002), MAX = 24, ww = 74 * u, wh = 84 * u, rp = 112 * u, G = c.createLinearGradient(0, 0, 0, h), q = h * 0.84;
    for (let i = 0; i < 6; i++) { let L: Lab = [0, 0, 0]; for (let x = 0; x < 20; x++) { const l = toLab(...uv(m, (x + 0.5) / 20, 0.01 + i * 0.05)); L = [L[0] + l[0] / 20, L[1] + l[1] / 20, L[2] + l[2] / 20]; } G.addColorStop(i / 6 * 0.7, css(toRgb([lerp(L[0], 0.9, 0.45), L[1] * 0.75, L[2] * 0.75]))); }
    c.fillStyle = G; c.fillRect(0, 0, w, h);
    const blobs = (s: Swatch) => m.blobs.filter((b) => b.c === s.i && b.n > m.map.length * 0.0002);
    let max = { s: list[0], n: 0 };
    list.forEach((s, k) => {
      const bs = blobs(s), mine = pt.filter((p) => p.c === s.i), cnt = mine.length, wn = Math.min(MAX, cnt), rows = Math.ceil(wn / 3), top = Math.min(...bs.slice(0, 6).map((b) => b.y0 / m.h), 0.9), hw = sw * 0.93, x = k * sw + (sw - hw) / 2, ht = Math.max(lerp(0.42, 0.72, 1 - top) * h * (0.92 + r() * 0.12), 520 * u + rows * rp), y0 = q - ht, lean = (r() - 0.5) * 8 * u, near = m.pal.filter((z) => z !== s).sort((a, b) => m.adj[s.i][b.i] - m.adj[s.i][a.i]), trim = [...near.slice(0, 4)].sort((a, b) => b.L - a.L)[0] ?? s, tr = shade(trim.rgb, trim.L > 0.7 ? 0.05 : 0.2, 0.6), door = near[0] ?? s;
      if (cnt > max.n) max = { s, n: cnt };
      const b0 = bs[0], asp = b0 ? (b0.x1 - b0.x0 + 1) / (b0.y1 - b0.y0 + 1) : 1, kind = asp > 2.4 ? 0 : asp < 0.7 ? 1 : k % 2 ? 2 : 3, gab = 210 * u;
      c.save(); c.transform(1, 0, lean / ht, 1, -lean / ht * q, 0);
      c.beginPath(); c.moveTo(x, q); c.lineTo(x, y0 + gab);
      if (kind === 0) for (let i = 0; i < 5; i++) { c.lineTo(x + (i * hw) / 11, y0 + gab - (i + 1) * gab / 5); c.lineTo(x + ((i + 1) * hw) / 11, y0 + gab - (i + 1) * gab / 5); } else if (kind === 1) c.lineTo(x + hw / 2, y0 - 40 * u); else if (kind === 2) { c.bezierCurveTo(x + hw * 0.3, y0 + gab, x + hw * 0.16, y0 + 20 * u, x + hw * 0.36, y0 + 10 * u); c.quadraticCurveTo(x + hw / 2, y0 - 50 * u, x + hw * 0.64, y0 + 10 * u); c.bezierCurveTo(x + hw * 0.84, y0 + 20 * u, x + hw * 0.7, y0 + gab, x + hw, y0 + gab); } else { c.lineTo(x + hw * 0.24, y0 + gab * 0.45); c.lineTo(x + hw * 0.24, y0); c.lineTo(x + hw * 0.76, y0); c.lineTo(x + hw * 0.76, y0 + gab * 0.45); }
      if (kind === 0) for (let i = 4; i >= 0; i--) { c.lineTo(x + hw - ((i + 1) * hw) / 11, y0 + gab - (i + 1) * gab / 5); c.lineTo(x + hw - (i * hw) / 11, y0 + gab - (i + 1) * gab / 5); }
      c.lineTo(x + hw, y0 + gab); c.lineTo(x + hw, q); c.closePath();
      c.fillStyle = css(s.rgb); c.fill(); c.strokeStyle = css(tr); c.lineWidth = 11 * u; c.stroke(); c.save(); c.clip();
      for (let y = y0 - 50 * u, j = 0; y < q; y += 15 * u, j++) for (let X = x - (j % 2) * 21 * u; X < x + hw; X += 42 * u) { c.fillStyle = css(shade(s.rgb, (r() - 0.5) * 0.022)); c.fillRect(X + 1, y + 1, 40 * u, 13 * u); }
      c.restore();
      for (let i = 0; i < wn; i++) {
        const inRow = Math.min(3, wn - ((i / 3) | 0) * 3), cx = x + hw / 2 + ((i % 3) - (inRow - 1) / 2) * hw * 0.29, wy = y0 + gab + 40 * u + ((i / 3) | 0) * rp, k2 = mine[i].near;
        c.fillStyle = css(tr); c.fillRect(cx - ww / 2 - 8 * u, wy - 8 * u, ww + 16 * u, wh + 16 * u); c.fillStyle = css(k2 < 0 ? s.rgb : m.pal[k2].rgb); c.fillRect(cx - ww / 2, wy, ww, wh);
        c.fillStyle = css(tr); c.fillRect(cx - ww / 2, wy + wh * 0.4, ww, 4 * u); c.fillRect(cx - 2 * u, wy, 4 * u, wh); c.fillRect(cx - ww / 2 - 14 * u, wy + wh + 6 * u, ww + 28 * u, 8 * u);
      }
      const dw = 92 * u, dh = 200 * u, dx = x + hw * (k % 2 ? 0.28 : 0.72) - dw / 2; c.fillStyle = css(tr); c.fillRect(dx - 9 * u, q - dh - 9 * u, dw + 18 * u, dh + 9 * u); c.fillStyle = css(door.rgb); c.fillRect(dx, q - dh, dw, dh); c.strokeStyle = css(darker(door.rgb)); c.lineWidth = 3 * u; c.strokeRect(dx + 14 * u, q - dh + 18 * u, dw - 28 * u, 70 * u); c.strokeRect(dx + 14 * u, q - dh + 102 * u, dw - 28 * u, 80 * u); c.fillStyle = "#f3d58a"; c.beginPath(); c.arc(dx + dw - 14 * u, q - dh * 0.46, 5 * u, 0, 7); c.fill();
      c.restore();
    });
    // The canal: the street upside down, broken into rows
    const cv = canvas(w, h - q); ctxOf(cv).drawImage(c.canvas as CanvasImageSource, 0, q - (h - q) * 1.9, w, (h - q) * 1.9, 0, 0, w, h - q);
    const deep = shade(ground(m, 0.35, 0.03), 0);
    c.fillStyle = css(deep); c.fillRect(0, q, w, h - q);
    for (let y = 0; y < h - q; y += 3 * u) { const t = y / (h - q), o = Math.sin(y * 0.09 / u + noise(y * 0.05 / u, 1) * 6) * (3 + t * 22) * u; c.globalAlpha = 0.72 - t * 0.35; c.drawImage(cv as CanvasImageSource, 0, clamp(h - q - y - 3 * u, 0, h - q - 1), w, Math.max(1, 3 * u), o, q + y, w, 3 * u + 1); }
    c.globalAlpha = 1; c.fillStyle = css(shade(deep, 0.32, 0.4)); c.fillRect(0, q - 4 * u, w, 22 * u); c.fillStyle = css(shade(deep, 0.12, 0.4)); c.fillRect(0, q + 18 * u, w, 14 * u);
    list.forEach((s, k) => { const t = cap(nm(s)); const N = pt.filter((p) => p.c === s.i).length; text(c, t, k * sw + 24 * u, h - 66 * u, 32 * u, [250, 250, 246], { bold: true, max: sw - 40 * u }); text(c, N > MAX ? `${MAX} of ${N} patches` : `${N} patch${N === 1 ? "" : "es"}`, k * sw + 24 * u, h - 30 * u, 25 * u, [250, 250, 246], { a: 0.8, max: sw - 40 * u }); });
    return `${cap(nm(max.s))} is the most scattered: it turns up in ${max.n} separate patch${max.n === 1 ? "" : "es"}.`;
  },
};

export const meadow: Study = {
  id: "meadow", name: "Things inside things", group: "Places", ...STRIP,
  says: "Every flower is a real case of one color surrounded by another: the eye is inside, the petals are around it.",
  strips: () => 6,
  draw(c, m, { w, h, r }) {
    const u = h / 2048, G = c.createLinearGradient(0, 0, 0, h), g = ground(m, 0.95, 0.03), dk = [...m.pal].sort((a, b) => a.L - b.L)[0];
    G.addColorStop(0, css(g)); G.addColorStop(0.75, css(toRgb(mixLab(toLab(...g), dk.lab, 0.25)))); G.addColorStop(1, css(toRgb(mixLab(toLab(...g), dk.lab, 0.8)))); c.fillStyle = G; c.fillRect(0, 0, w, h);
    type F = { a: Swatch; b: Swatch; x: number; y: number; n: number; e: number; v: number };
    const fs: F[] = [], { w: W, h: H, map } = m;
    for (const b of m.blobs) {
      if (b.n < 4 || b.n > map.length * 0.2) { if (b.n < 4) break; continue; }
      const cnt = m.pal.map(() => 0); let t = 0;
      const step = Math.max(1, Math.floor((b.y1 - b.y0) / 30));
      for (let y = b.y0; y <= b.y1; y += step) for (let x = b.x0; x <= b.x1; x++) { const i = y * W + x; if (map[i] !== b.c) continue; for (const j of [x ? i - 1 : i, x < W - 1 ? i + 1 : i, y ? i - W : i, y < H - 1 ? i + W : i]) if (map[j] !== b.c) { cnt[map[j]]++; t++; } }
      const k = cnt.indexOf(Math.max(...cnt)), v = t ? cnt[k] / t : 0;
      if (v > 0.55 && dist(m.pal[k].lab, m.pal[b.c].lab) > 0.1) fs.push({ a: m.pal[b.c], b: m.pal[k], x: b.x / W, y: b.y / H, n: b.n, e: (b.x1 - b.x0 + 1) / (b.y1 - b.y0 + 1), v });
      if (fs.length > 400) break;
    }
    // Spread them out, bigger cases first, but give every pair a chance
    const seen = new Map<string, number>(), keep = fs.map((f) => { const k = f.a.i + "," + f.b.i, q = seen.get(k) ?? 0; seen.set(k, q + 1); return { f, s: Math.log(f.n + 1) - q * 0.55 }; }).sort((a, b) => b.s - a.s).slice(0, 46).map((z) => z.f);
    const items = keep.map((f) => ({ f, x: clamp(f.x + between(r, -0.02, 0.02), 0.02, 0.98) * w, y: lerp(0.07, 0.8, f.y) * h, R: (11 + 6.5 * Math.log2(f.n + 1)) * u }));
    for (let t = 0; t < 60; t++) for (const a of items) for (const b of items) if (a !== b) { const dx = b.x - a.x || 1, dy = b.y - a.y, d = Math.hypot(dx, dy), q = (a.R + b.R) * 2.5; if (d < q) { const k = ((q - d) / d) * 0.12; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } }
    for (const a of items) { a.x = clamp(a.x, a.R, w - a.R); a.y = clamp(a.y, a.R * 3, h * 0.88); }
    for (let i = 0; i < 520; i++) { const x = r() * w, L = between(r, 90, 420) * u, s = pick(r, m.pal); c.strokeStyle = css(toRgb(mixLab(s.lab, dk.lab, 0.55)), 0.55); c.lineWidth = between(r, 2, 6) * u; c.beginPath(); c.moveTo(x, h + 10); c.quadraticCurveTo(x + between(r, -20, 20) * u, h - L * 0.6, x + between(r, -90, 90) * u, h - L); c.stroke(); }
    items.sort((a, b) => a.R - b.R).forEach(({ f, x, y, R }) => {
      const leaf = m.pal.filter((q) => q !== f.a && q !== f.b).sort((p, q) => m.adj[f.b.i][q.i] - m.adj[f.b.i][p.i])[0] ?? f.b, stem = toRgb(mixLab(leaf.lab, dk.lab, 0.4)), bx = x + between(r, -70, 70) * u, cx = x + between(r, -60, 60) * u;
      c.strokeStyle = css(stem); c.lineWidth = (3 + R * 0.09); c.beginPath(); c.moveTo(bx, h + 10); c.bezierCurveTo(bx, lerp(h, y, 0.4), cx, lerp(h, y, 0.6), x, y); c.stroke();
      for (let i = 0; i < 2; i++) { const t = between(r, 0.25, 0.7), lx = lerp(bx, cx, t), ly = lerp(h, y, t), a = i ? 0.6 : 2.5, L = R * 2.4; c.fillStyle = css(shade(leaf.rgb, -0.04)); c.beginPath(); c.moveTo(lx, ly); c.quadraticCurveTo(lx + Math.cos(a) * L * 0.4 , ly - Math.sin(a) * L * 0.9, lx + Math.cos(a) * L, ly - Math.sin(a) * L * 0.6); c.quadraticCurveTo(lx + Math.cos(a) * L * 0.6, ly - 0.1 * L, lx, ly); c.fill(); }
      const n = clamp(5 + Math.round(2.2 * Math.log2((f.b.share * map.length) / f.n + 1)), 5, 21), pl = R * (1.7 + clamp(Math.abs(Math.log2(f.e)), 0, 2) * 0.45), pw = clamp((6.283 / n) * R * 1.35, 5 * u, R * 1.1), tw = r() * 6;
      for (const ring of [1, 0.74]) for (let i = 0; i < n; i++) { const a = tw + ((i + (ring < 1 ? 0.5 : 0)) / n) * 6.283; c.save(); c.translate(x, y); c.rotate(a); c.scale(ring, ring); c.fillStyle = css(shade(f.b.rgb, (r() - 0.5) * 0.08 + (ring < 1 ? 0.05 : -0.02))); c.beginPath(); c.moveTo(R * 0.5, 0); c.bezierCurveTo(R * 0.9, -pw, R + pl * 0.9, -pw * 0.9, R + pl, 0); c.bezierCurveTo(R + pl * 0.9, pw * 0.9, R * 0.9, pw, R * 0.5, 0); c.fill(); c.strokeStyle = css(darker(f.b.rgb), 0.5); c.lineWidth = 1.4 * u; c.beginPath(); c.moveTo(R, 0); c.lineTo(R + pl * 0.75, 0); c.stroke(); c.restore(); }
      c.fillStyle = css(f.a.rgb); c.beginPath(); c.arc(x, y, R * 0.92, 0, 7); c.fill();
      for (let i = 0; i < 34; i++) { const a = i * 2.4, d = Math.sqrt(i / 34) * R * 0.8; c.fillStyle = css(shade(f.a.rgb, i % 2 ? 0.09 : -0.09)); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, R * 0.075, 0, 7); c.fill(); }
    });
    const top = [...seen].sort((a, b) => b[1] - a[1])[0];
    if (!top) return "Nothing sits inside anything here, so the field is only grass.";
    const [a, b] = top[0].split(",").map((i) => m.pal[+i]);
    return `Most common: ${nm(a)} inside ${nm(b)}, ${top[1]} times.`;
  },
};

export const sea: Study = {
  id: "sea", name: "One sea", group: "Places", ...STRIP,
  says: "Each patch of color is an animal of that size. The same 5% can be one whale or 300 small fish.",
  strips: () => 6,
  draw(c, m, { w, h, r }) {
    const u = h / 2048, big = m.blobs[0], wat = m.pal[big.c], cool: Lab = [0, lerp(wat.lab[1], -0.04, 0.5), lerp(wat.lab[2], -0.09, 0.55)], G = c.createLinearGradient(0, 0, 0, h);
    for (let i = 0; i <= 6; i++) G.addColorStop(i / 6, css(toRgb([lerp(0.86, 0.17, (i / 6) ** 0.75), cool[1], cool[2]]))); c.fillStyle = G; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 9; i++) { const x = r() * w, L = between(r, 0.4, 0.8) * h, q = c.createLinearGradient(0, 0, 0, L); q.addColorStop(0, "rgba(255,255,255,.13)"); q.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = q; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + between(r, 40, 130) * u, 0); c.lineTo(x + between(r, 200, 420) * u, L); c.lineTo(x - 60 * u, L); c.fill(); }
    c.globalCompositeOperation = "source-over";
    const N = m.map.length, all = m.blobs.slice(1).filter((b) => b.n >= 2), count = new Map<number, number>(), used = all.filter((b) => { const k = count.get(b.c) ?? 0; count.set(b.c, k + 1); return k < 70; }), wh = all.filter((b) => b.n > N * 0.02).length;
    const Ls = m.pal.map((s) => s.L), lo = Math.min(...Ls), hi = Math.max(...Ls);
    for (const b of [...used].sort((p, q) => q.n - p.n)) {
      const s = m.pal[b.c], bel = m.pal.filter((q) => q !== s).sort((p, q) => m.adj[s.i][q.i] - m.adj[s.i][p.i])[0] ?? s, L = clamp(Math.sqrt(b.n / N) * h * 0.72, 15 * u, h * 0.42), asp = (b.x1 - b.x0 + 1) / (b.y1 - b.y0 + 1), f = b.n / ((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1));
      const x = clamp((b.x / m.w) * w + between(r, -60, 60) * u, 0, w), y = clamp(lerp(0.93, 0.07, (s.L - lo) / (hi - lo || 1)) * h + between(r, -170, 170) * u, L * 0.3 + 30 * u, h - L * 0.25 - 40 * u), dir = b.x / m.w > 0.5 ? -1 : 1;
      c.save(); c.translate(x, y); c.scale(dir, 1); c.rotate(between(r, -0.14, 0.14)); const col = css(s.rgb), dk = css(shade(s.rgb, -0.1)), lt = css(shade(bel.rgb, 0.05));
      const eye = (ex: number, ey: number, k: number) => { c.fillStyle = "#fbfbf6"; c.beginPath(); c.arc(ex, ey, k, 0, 7); c.fill(); c.fillStyle = "#10131c"; c.beginPath(); c.arc(ex + k * 0.2, ey, k * 0.58, 0, 7); c.fill(); };
      if (L > 230 * u) { // whale
        c.fillStyle = col; c.beginPath(); c.moveTo(L * 0.5, 0); c.bezierCurveTo(L * 0.48, -L * 0.2, L * 0.1, -L * 0.21, -L * 0.18, -L * 0.07); c.quadraticCurveTo(-L * 0.36, -L * 0.02, -L * 0.43, -L * 0.13); c.quadraticCurveTo(-L * 0.52, -L * 0.17, -L * 0.57, -L * 0.13); c.quadraticCurveTo(-L * 0.5, -L * 0.05, -L * 0.45, 0); c.quadraticCurveTo(-L * 0.52, L * 0.05, -L * 0.54, L * 0.12); c.quadraticCurveTo(-L * 0.44, L * 0.12, -L * 0.38, L * 0.045); c.bezierCurveTo(-L * 0.1, L * 0.12, L * 0.36, L * 0.16, L * 0.5, 0); c.fill();
        c.fillStyle = lt; c.beginPath(); c.moveTo(L * 0.49, L * 0.02); c.bezierCurveTo(L * 0.3, L * 0.05, L * 0.05, L * 0.05, -L * 0.2, L * 0.065); c.bezierCurveTo(L * 0.05, L * 0.12, L * 0.36, L * 0.14, L * 0.49, L * 0.02); c.fill(); c.strokeStyle = dk; c.lineWidth = L * 0.004; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(L * (0.44 - i * 0.02), L * (0.04 + i * 0.012)); c.quadraticCurveTo(L * 0.2, L * (0.055 + i * 0.012), -L * 0.02, L * (0.06 + i * 0.01)); c.stroke(); }
        c.fillStyle = dk; c.beginPath(); c.moveTo(L * 0.18, L * 0.05); c.quadraticCurveTo(L * 0.1, L * 0.22, -L * 0.03, L * 0.2); c.quadraticCurveTo(L * 0.02, L * 0.1, L * 0.08, L * 0.05); c.fill(); eye(L * 0.34, -L * 0.005, L * 0.014);
      } else if (asp > 3.2 && L > 50 * u) { // eel
        const E = L * 1.5; c.strokeStyle = col; c.lineCap = "round"; for (let i = 0; i < 40; i++) { const t = i / 40; c.lineWidth = L * 0.13 * Math.sin(Math.PI * (0.12 + t * 0.86)) + 2 * u; c.beginPath(); c.moveTo(E * (0.5 - t), Math.sin(t * 9) * L * 0.09); c.lineTo(E * (0.475 - t), Math.sin((t + 0.025) * 9) * L * 0.09); c.stroke(); } eye(E * 0.47, -L * 0.02, L * 0.022 + 1.5 * u);
      } else if (f < 0.42 && L > 55 * u) { // jelly: a ragged region
        c.fillStyle = css(s.rgb, 0.9); c.beginPath(); c.arc(0, 0, L * 0.3, Math.PI, 0); c.quadraticCurveTo(L * 0.15, L * 0.08, 0, 0); c.quadraticCurveTo(-L * 0.15, L * 0.08, -L * 0.3, 0); c.fill(); c.strokeStyle = css(bel.rgb, 0.85); c.lineWidth = L * 0.022; for (let i = 0; i < 7; i++) { const X = (i / 6 - 0.5) * L * 0.5; c.beginPath(); c.moveTo(X, 0); c.bezierCurveTo(X + L * 0.1, L * 0.25, X - L * 0.1, L * 0.4, X + L * 0.04, L * between(r, 0.5, 0.8)); c.stroke(); }
      } else { // fish
        const H = L * clamp(0.5 / Math.sqrt(asp), 0.22, 0.52) * 0.5; c.fillStyle = dk; c.beginPath(); c.moveTo(-L * 0.28, 0); c.lineTo(-L * 0.52, -H * 0.9); c.quadraticCurveTo(-L * 0.42, 0, -L * 0.52, H * 0.9); c.fill(); if (L > 40 * u) { c.beginPath(); c.moveTo(L * 0.12, -H * 0.8); c.quadraticCurveTo(-L * 0.08, -H * 1.75, -L * 0.2, -H * 0.5); c.fill(); }
        c.fillStyle = col; c.beginPath(); c.moveTo(L * 0.5, 0); c.quadraticCurveTo(L * 0.12, -H * 2, -L * 0.33, 0); c.quadraticCurveTo(L * 0.12, H * 2, L * 0.5, 0); c.fill(); if (L > 34 * u) { c.fillStyle = lt; c.beginPath(); c.moveTo(L * 0.46, H * 0.12); c.quadraticCurveTo(L * 0.1, H * 0.7, -L * 0.3, H * 0.08); c.quadraticCurveTo(L * 0.12, H * 2, L * 0.46, H * 0.12); c.fill(); } eye(L * 0.33, -H * 0.2, Math.max(1.6 * u, L * 0.032));
      }
      c.restore();
    }
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${between(r, 0.08, 0.35)})`; c.beginPath(); c.arc(r() * w, r() * h, between(r, 1, 3.4) * u, 0, 7); c.fill(); }
    const small = all.length - wh;
    return `This picture has ${wh} whale${wh === 1 ? "" : "s"} and ${small.toLocaleString("en-US")} small fish, in a sea of ${nm(wat)}.`;
  },
};

/** Split one color's own pixels into the shades hiding inside it. */
function within(m: Model, s: Swatch, r: () => number) {
  const L: Lab[] = [];
  for (let i = 0; i < 9000 && L.length < 900; i++) { const u = r(), v = r(); if (label(m, u, v) === s.i) L.push(toLab(...uv(m, u, v))); }
  if (!L.length) return [{ lab: s.lab, n: 1, d: 0 }];
  let cen = shuffle(rng(3), L).slice(0, 6);
  for (let t = 0; t < 8; t++) { const a = cen.map(() => [0, 0, 0, 0]); for (const l of L) { let b = 0; cen.forEach((q, i) => { if (dist(q, l) < dist(cen[b], l)) b = i; }); a[b][0] += l[0]; a[b][1] += l[1]; a[b][2] += l[2]; a[b][3]++; } cen = cen.map((q, i) => (a[i][3] ? [a[i][0] / a[i][3], a[i][1] / a[i][3], a[i][2] / a[i][3]] : q)); if (t === 7) {
    // Shades too close to tell apart are one shade, so the count means something.
    const o = cen.map((q, i) => ({ lab: q as Lab, n: a[i][3] / L.length })).filter((q) => q.n > 0.02);
    for (;;) { let b = [0, 0], bd = 0.035; o.forEach((p, i) => o.forEach((q, j) => { const d = dist(p.lab, q.lab); if (j > i && d < bd) { bd = d; b = [i, j]; } })); if (!b[1]) break; const [p, q] = [o[b[0]], o[b[1]]], n = p.n + q.n; o[b[0]] = { lab: [0, 1, 2].map((k) => (p.lab[k] * p.n + q.lab[k] * q.n) / n) as Lab, n }; o.splice(b[1], 1); }
    return o.map((q) => ({ ...q, d: dist(q.lab, s.lab) })).sort((p, q) => p.d - q.d);
  } }
  return [];
}
export const blot: Study = {
  id: "blot", name: "Blotting paper", group: "Paint", ...STRIP, wears: ["riso", "aquatint", "wiped", "ikat", "woodblock", "stone", "bloom", "tied", "wax", "dabs", "halftone", "dither", "herringbone", "ribbed", "spray", "felt", "pencil", "crayon"],
  says: "One color climbs the paper and splits into the shades hiding inside it. A gray may be holding violet and rust.",
  strips: (m) => clamp(m.pal.length, 1, 10),
  draw(c, m, { w, h, r }) {
    const list = [...m.pal].slice(0, 10).sort((a, b) => a.H - b.H), n = list.length, sw = w / n, u = h / 2048, base: RGB = [248, 247, 243], all = list.map((s) => within(m, s, r)), most = Math.max(0.03, ...all.map((p) => Math.max(...p.map((q) => q.d)))); let wide = { s: list[0], d: -1 };
    list.forEach((s, k) => {
      const parts = all[k], far = Math.max(...parts.map((p) => p.d)), x0 = Math.round(k * sw), W = Math.round((k + 1) * sw) - x0; if (far > wide.d) wide = { s, d: far };
      const foot0 = 0.86, reach = lerp(0.3, 0.74, far / most), tall = parts.map((p) => Math.max(p.n, 0.09)), sum = tall.reduce((a, b) => a + b, 0), bands = parts.map((p, i) => ({ rgb: toRgb(p.lab), y: foot0 - 0.06 - (reach * tall.slice(0, i + 1).reduce((a, b) => a + b, 0)) / sum, a: clamp(0.6 + p.n * 1.2, 0.6, 0.95), t: Math.min(0.13, ((reach * tall[i]) / sum) * 0.62) }));
      const line = (x: number) => (fbm((x0 + x) * 0.006 / u, 2, 4, 3) - 0.5) * 0.1 + (noise((x0 + x) * 0.07 / u, 5, 6) - 0.5) * 0.02, off = Float32Array.from({ length: W }, (_, x) => line(x)), front = Math.min(...bands.map((b) => b.y)) - 0.035;
      pixels(c, W, h, (x, y) => {
        const X = (x0 + x) / u, Y = y / u, v = y / h + off[x], fib = (noise(X * 0.35, Y * 0.02, 8) - 0.5) * 7 + (noise(X, Y, 9) - 0.5) * 5, side = smooth(0, 0.1, x / W) * smooth(1, 0.9, x / W); let p: RGB = [base[0] + fib, base[1] + fib, base[2] + fib];
        const wet = smooth(front - 0.004, front + 0.006, v) * side; if (wet > 0) { const tide = Math.exp(-(((v - front) / 0.006) ** 2)); p = mul(p, toRgb([0.9, s.lab[1] * 0.4, s.lab[2] * 0.4]), wet * (0.45 + tide * 0.55)); }
        for (const b of bands) { const d = v - b.y, q = d < 0 ? Math.exp(-((d / 0.007) ** 2)) : Math.exp(-((d / b.t) ** 2)) * (1 + 0.35 * Math.exp(-d / 0.01)); if (q > 0.01) p = mul(p, b.rgb, clamp(q * b.a * side * (0.85 + fib * 0.02))); }
        const dx = (x - W / 2) / (W * 0.33), dy = (y / h - foot0) / 0.052, e = Math.hypot(dx, dy) + (noise(X * 0.05, Y * 0.05, k) - 0.5) * 0.22; if (e < 1.05) p = mul(p, s.rgb, smooth(1.04, 0.95, e) * (0.86 + 0.2 * smooth(0.75, 0.98, e)));
        const cut = Math.min(x, W - 1 - x) < 3 * u ? 0.88 : 1; return [clamp(p[0] * cut, 0, 255), clamp(p[1] * cut, 0, 255), clamp(p[2] * cut, 0, 255)];
      }, x0, 0);
      text(c, cap(nm(s)), x0 + 24 * u, h - 86 * u, 34 * u, [32, 32, 34], { bold: true, max: sw - 44 * u }); text(c, parts.length < 2 ? "One shade" : `${parts.length} shades`, x0 + 24 * u, h - 48 * u, 24 * u, [32, 32, 34], { a: 0.62 });
    });
    return wide.d < 0.02 ? "Every color here is pure: one shade each." : `${cap(nm(wide.s))} hides the most: its shades spread furthest from the average.`;
  },
};

export const press: Study = {
  id: "press", name: "Ink rollers", group: "Paint", ...STRIP,
  says: "Rollers touch only where colors touch in the image, and trade ink as they turn. Top is the first turn, bottom the last.",
  strips: () => 5,
  draw(c, m, { w, h, r }) {
    const list = m.pal.slice(0, 7), n = list.length, C = 96, links = touching(m).filter((t) => t.a.i < n && t.b.i < n).sort((p, q) => q.v ** 0.5 * dist(q.a.lab, q.b.lab) - p.v ** 0.5 * dist(p.a.lab, p.b.lab)), grp = list.map((_, i) => i), tree: [number, number][] = [], find = (i: number): number => (grp[i] === i ? i : find(grp[i])); for (const t of links) { const a = find(t.a.i), b = find(t.b.i); if (a !== b) { grp[a] = b; tree.push([t.a.i, t.b.i]); } }
    const strips = 5, sw = w / strips, W = 40, rows = 400, SP = 4, rad = list.map((s) => 0.6 + Math.sqrt(s.share) * 1.5), ink: Lab[][][] = list.map((s) => Array.from({ length: C }, () => Array.from({ length: W }, () => s.lab))), out = canvas(W * strips, rows), o = ctxOf(out), im = o.createImageData(W * strips, rows);
    const lead = [...list].sort((a, b) => b.C * Math.sqrt(b.share) - a.C * Math.sqrt(a.share)).map((s) => s.i);
    // Lab blending stays fast here; each contact pulls both sides toward the pigment mix
    const memo = new Map<number, Lab>(), key = (l: Lab) => (Math.round(l[0] * 25) * 32 + Math.round(l[1] * 40) + 16) * 32 + Math.round(l[2] * 40) + 16, blend = (a: Lab, b: Lab) => { const k = key(a) * 32768 + key(b); let q = memo.get(k); if (!q) memo.set(k, (q = toLab(...pigment([[toRgb(a), 1], [toRgb(b), 1]])))); return q; };
    for (let y = 0; y < rows; y++) {
      for (const [a, b] of tree) { const K = Float32Array.from({ length: W }, (_, x) => 0.04 + 0.95 * Math.max(0, fbm(x * 0.13 + a * 7, y * 0.007, a * 5 + b, 3) - 0.36) ** 1.2); for (let s = 0; s < 5; s++) { const ia = Math.floor(((y + s * 0.2) * SP) / rad[a]) % C, ib = Math.floor(((y + s * 0.2) * SP) / rad[b] + C / 2) % C; for (let x = 0; x < W; x++) { const p = ink[a][ia][x], q = ink[b][ib][x], k = K[x], z = blend(p, q); ink[a][ia][x] = mixLab(p, z, k); ink[b][ib][x] = mixLab(q, z, k); } } }
      for (let s = 0; s < strips; s++) { const a = lead[s % n], i = Math.floor((y * SP) / rad[a]) % C; for (let x = 0; x < W; x++) { const l = ink[a][i][x], p = toRgb(l), j = (y * W * strips + s * W + x) * 4; im.data[j] = p[0]; im.data[j + 1] = p[1]; im.data[j + 2] = p[2]; im.data[j + 3] = 255; } }
    }
    o.putImageData(im, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(out as CanvasImageSource, 0, 0, w, h);
    // Paper shows through the thin ink
    const d = c.getImageData(0, 0, Math.round(w), Math.round(h)), D = d.data; for (let i = 0, p = 0; i < D.length; i += 4, p++) { const x = p % d.width, y = (p / d.width) | 0, k = noise(x * 0.7 / u1(h), y * 0.7 / u1(h), 4) > 0.86 ? 0.35 : 0, l = (noise(x * 0.5, y * 0.008, 7) - 0.5) * 14; D[i] = clamp(lerp(D[i], 246, k) + l, 0, 255); D[i + 1] = clamp(lerp(D[i + 1], 244, k) + l, 0, 255); D[i + 2] = clamp(lerp(D[i + 2], 238, k) + l, 0, 255); } c.putImageData(d, 0, 0);
    const u = h / 2048; for (let s = 0; s < strips; s++) { const q = list[lead[s % n]]; text(c, cap(nm(q)), s * sw + 24 * u, 60 * u, 36 * u, inkOn(q.rgb), { bold: true, max: sw - 44 * u }); c.fillStyle = "rgba(0,0,0,.25)"; if (s) c.fillRect(s * sw - 1, 0, 2, h); }
    const dirt = lead.slice(0, strips).map((a) => ({ a, d: dist(ink[a][0][W >> 1], list[a].lab) })).sort((p, q) => q.d - p.d)[0]; void r;
    return `${cap(nm(list[dirt.a]))} changes most once the rollers start to share ink.`;
  },
};
const u1 = (h: number) => h / 2048;

export const floor: Study = {
  id: "floor", name: "Same rules, no picture", group: "Made things", ...SQUARE,
  says: "The tiles keep the picture's amounts and who sits beside whom. The subject is gone and the mood stays.",
  draw(c, m, { w, h, r }) {
    const u = w / 1080, N = 36, k = m.pal.length, T = new Uint8Array(N * N), side = (dx: number, dy: number) => { const t = new Float32Array(k * k), sx = Math.max(1, Math.round(m.w / N)), sy = Math.max(1, Math.round(m.h / N)); let n = 0; for (let y = 0; y + dy * sy < m.h; y += 2) for (let x = 0; x + dx * sx < m.w; x += 2) { t[m.map[y * m.w + x] * k + m.map[(y + dy * sy) * m.w + x + dx * sx]]++; n++; } return t.map((v) => Math.log((v / n + 2e-5) )); }, R = side(1, 0), D = side(0, 1);
    const deal: number[] = []; for (const s of m.pal) for (let i = 0; i < Math.round(s.share * N * N); i++) deal.push(s.i); while (deal.length < N * N) deal.push(0); shuffle(r, deal).slice(0, N * N).forEach((v, i) => (T[i] = v));
    const sh = m.pal.map((s) => Math.log(s.share + 1e-4)), E = (i: number, v: number) => { const x = i % N, y = (i / N) | 0, a = T[y * N + ((x + 1) % N)], b = T[y * N + ((x + N - 1) % N)], e = T[((y + 1) % N) * N + x], f = T[((y + N - 1) % N) * N + x]; return R[v * k + a] + R[b * k + v] + D[v * k + e] + D[f * k + v] - (sh[a] + sh[b] + sh[e] + sh[f]); };
    for (let t = 0; t < 420000; t++) { const i = (r() * N * N) | 0, j = (r() * N * N) | 0, a = T[i], b = T[j]; if (a === b) continue; const old = E(i, a) + E(j, b); T[i] = b; T[j] = a; const now = E(i, b) + E(j, a), temp = 2.6 * (1 - t / 420000) + 0.35; if (now < old && r() > Math.exp((now - old) / temp)) { T[i] = a; T[j] = b; } }
    const gr = shade(ground(m, 0.8, 0.012), 0), cw = w / N; fill(c, gr, w, h);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = m.pal[T[y * N + x]], v = shade(s.rgb, (r() - 0.5) * 0.055), X = x * cw + 1.6 * u, Y = y * cw + 1.6 * u, q = cw - 3.2 * u, tl = r() * 0.24, G = c.createLinearGradient(X, Y, X + q, Y + q); G.addColorStop(0, css(shade(v, 0.02 + tl * 0.3))); G.addColorStop(1, css(shade(v, -0.035))); c.fillStyle = G; c.beginPath(); c.roundRect(X, Y, q, q, 3 * u); c.fill(); c.fillStyle = `rgba(255,255,255,${tl})`; c.fillRect(X + 3 * u, Y + 2.4 * u, q * 0.62, 1.7 * u); c.fillStyle = "rgba(0,0,0,.14)"; c.fillRect(X + 2 * u, Y + q - 2 * u, q - 4 * u, 2 * u); }
    void h; return `${(N * N).toLocaleString("en-US")} tiles, same amounts, same neighbors, no picture.`;
  },
};

export const rug: Study = {
  id: "rug", name: "Rug from the edge in", group: "Made things", ...CARD,
  says: "The borders follow the picture from its frame to its middle. The center is the middle of the picture, mirrored.",
  draw(c, m, { w, h, r }) {
    const u = w / 1080, X = 108, Y = 135, g = ground(m, 0.9, 0.014), K = new Uint8Array(X * Y), rings = 9, rw = 4; fill(c, g, w, h);
    const ringOf = (U: number, V: number) => Math.min(U, V, 1 - U, 1 - V) * 2, hist = Array.from({ length: rings }, () => m.pal.map(() => 0)); for (let i = 0; i < m.map.length; i++) { const q = ringOf(((i % m.w) + 0.5) / m.w, (((i / m.w) | 0) + 0.5) / m.h); if (q < 0.75) hist[Math.min(rings - 1, ((q / 0.75) * rings) | 0)][m.map[i]]++; }
    const two = hist.map((t, i) => { const o = t.map((v, j) => ({ j, v: v * (1 + m.pal[j].C * 2) })).sort((a, b) => b.v - a.v), a = o[i % 3 === 2 && o[1]?.v ? 1 : 0].j, b = o.find((q) => q.j !== a && q.v > 0 && dist(m.pal[q.j].lab, m.pal[a].lab) > 0.1)?.j ?? (o.find((q) => q.j !== a)?.j ?? a); return [a, b]; });
    const motif = (k: number, s: number, t: number) => { const P = k % 3 ? 12 : 8, z = Math.abs((s % P) - P / 2 + 0.5); return [z + t < P / 2 - 1 && z + t > P / 2 - 4, (z | 0) === t || z + t < 2, z < 2 && t > 0 && t < 3, (s + t) % 4 < 2][(k * 7 + 1) % 4]; };
    const band = rings * rw; for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
      const dx = Math.min(x, X - 1 - x), dy = Math.min(y, Y - 1 - y), e = Math.min(dx, dy);
      if (e < band) { const k = (e / rw) | 0, t = e % rw, s = dx < dy ? Math.abs(y - (Y - 1) / 2) : Math.abs(x - (X - 1) / 2), wide = k % 2 === 1; K[y * X + x] = wide ? two[k][motif(k, Math.floor(s), t) ? 1 : 0] : t === 0 || t === rw - 1 ? two[k][1] : two[k][0]; }
      else { const U = Math.abs((x + 0.5) / X - 0.5) / (0.5 - band / X), V = Math.abs((y + 0.5) / Y - 0.5) / (0.5 - band / Y); K[y * X + x] = label(m, 0.5 + U * 0.24, 0.5 - V * 0.3); }
    }
    const x0 = 70 * u, y0 = 78 * u, kw = (w - 2 * x0) / X, kh = (h - y0 - 206 * u) / Y;
    c.fillStyle = "rgba(0,0,0,.2)"; c.fillRect(x0 + 6 * u, y0 + 9 * u, kw * X, kh * Y);
    for (const top of [true, false]) for (let i = 0; i < 216; i++) { const x = x0 + ((i + 0.5) / 216) * kw * X, y = top ? y0 : y0 + kh * Y, s = top ? -1 : 1; c.strokeStyle = css(shade(ground(m, 0.93, 0.02), (r() - 0.5) * 0.12)); c.lineWidth = 2.6 * u; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + between(r, -5, 5) * u, y + s * 18 * u, x + between(r, -8, 8) * u, y + s * between(r, 26, 38) * u); c.stroke(); }
    for (let y = 0; y < Y; y++) { const ab = (noise(y * 0.13, 3, 5) - 0.5) * 0.06; for (let x = 0; x < X; x++) { const p = shade(m.pal[K[y * X + x]].rgb, (r() - 0.5) * 0.06 + ab), px = x0 + x * kw, py = y0 + y * kh; c.fillStyle = css(p); c.fillRect(px, py, kw + 0.5, kh + 0.5); c.fillStyle = css(shade(p, -0.1), 0.75); c.fillRect(px, py + kh * 0.78, kw + 0.5, kh * 0.24); c.fillStyle = css(shade(p, 0.08), 0.6); c.fillRect(px + kw * 0.2, py + kh * 0.1, kw * 0.22, kh * 0.5); } }
    const line = `${(X * Y).toLocaleString("en-US")} knots. ${cap(nm(m.pal[two[0][0]]))} at the edge, ${nm(m.pal[two[rings - 1][0]])} by the middle.`; foot(c, { w, h } as never, "Rug from the edge in", line, g); return line;
  },
};

const lum = (c: RGB) => { const f = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
export const contrast = (a: RGB, b: RGB) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Which color takes which job in an interface. */
export function roles(m: Model) {
  const edge = m.pal.map(() => 0); for (let x = 0; x < m.w; x++) { edge[m.map[x]]++; edge[m.map[(m.h - 1) * m.w + x]]++; } for (let y = 0; y < m.h; y++) { edge[m.map[y * m.w]]++; edge[m.map[y * m.w + m.w - 1]]++; }
  const tot = 2 * (m.w + m.h), pg = [...m.pal].sort((a, b) => edge[b.i] / tot - b.C * 2.2 + (b.L > 0.8 || b.L < 0.3 ? 0.25 : 0) - (edge[a.i] / tot - a.C * 2.2 + (a.L > 0.8 || a.L < 0.3 ? 0.25 : 0)))[0], dark = pg.L < 0.55, moved: string[] = [], fix = (s: Swatch, L: number, k: number, role: string): RGB => { if (Math.abs(s.L - L) > 0.02) moved.push(role); return toRgb([L, s.lab[1] * k, s.lab[2] * k]); };
  const page = fix(pg, dark ? Math.min(pg.L, 0.24) : Math.max(pg.L, 0.94), 0.5, "page"), panel = shade(page, dark ? 0.055 : 0.03, 0.9), act = [...m.pal].filter((s) => s !== pg).sort((a, b) => b.C * (b.share < 0.1 ? 1.5 : 1) - a.C * (a.share < 0.1 ? 1.5 : 1))[0] ?? pg;
  const tx = [...m.pal].sort((a, b) => contrast(b.rgb, page) - contrast(a.rgb, page))[0]; let text: RGB = tx.rgb, L = tx.L; while (contrast(text, panel) < 7 && L > 0.05 && L < 0.98) { L += dark ? 0.02 : -0.02; text = toRgb([L, tx.lab[1] * 0.8, tx.lab[2] * 0.8]); } if (L !== tx.L) moved.push("text");
  const series: Swatch[] = [act]; while (series.length < 4) { const q = m.pal.filter((s) => !series.includes(s) && s !== pg && Math.abs(s.L - toLab(...page)[0]) > 0.13).sort((a, b) => Math.min(...series.map((z) => dist(z.lab, b.lab))) - Math.min(...series.map((z) => dist(z.lab, a.lab))))[0]; if (!q) break; series.push(q); }
  return { page, panel, text, act, series, dark, moved, line: toRgb(mixLab(toLab(...page), toLab(...text), 0.16)) };
}
export const job: Study = {
  id: "job", name: "Give it a day job", group: "Use", ...CARD,
  says: "The image assigns the roles: page, text, action, chart lines. You see which colors can carry real work.",
  draw(c, m, { w, h, r }) {
    const u = w / 1080, R = roles(m), P = (x: number, y: number, W: number, H: number, f: RGB, q = 18) => { c.fillStyle = css(f); c.beginPath(); c.roundRect(x * u, y * u, W * u, H * u, q * u); c.fill(); }, t = (s: string, x: number, y: number, z: number, col: RGB, o = {}) => text(c, s, x * u, y * u, z * u, col, o); fill(c, R.page, w, h);
    // An app screen
    P(48, 48, 420, 780, R.panel, 34); t("Today", 84, 124, 44, R.text, { bold: true }); t("3 things left", 84, 162, 24, R.text, { a: 0.6 });
    ["Water the tomatoes", "Call the framer", "Pick up the prints", "Book the ferry", "Send the photos"].forEach((s, i) => { const y = 200 + i * 86; c.fillStyle = css(R.line); c.fillRect(84 * u, (y + 72) * u, 348 * u, 1.6 * u); const q = R.series[i % R.series.length]; P(84, y + 14, 34, 34, i > 2 ? R.panel : q.rgb, 17); if (i > 2) { c.strokeStyle = css(R.line); c.lineWidth = 3 * u; c.beginPath(); c.roundRect(85 * u, (y + 15) * u, 32 * u, 32 * u, 16 * u); c.stroke(); } t(s, 138, y + 40, 26, R.text, { a: i > 2 ? 0.5 : 1 }); });
    P(84, 668, 348, 84, R.act.rgb, 20); t("Add a task", 258, 721, 30, inkOn(R.act.rgb), { bold: true, align: "center" });
    // A chart
    P(492, 48, 540, 470, R.panel, 24); t("Visitors by week", 526, 102, 28, R.text, { bold: true }); for (let i = 0; i < 5; i++) { c.fillStyle = css(R.line); c.fillRect(526 * u, (160 + i * 74) * u, 420 * u, 1.5 * u); }
    R.series.forEach((s, k) => { c.strokeStyle = css(s.rgb); c.lineWidth = 6 * u; c.lineJoin = "round"; c.beginPath(); let y = 0; for (let i = 0; i < 13; i++) { y = 440 - k * 62 - i * (5 + k * 1.2) + (noise(i * 0.7, k * 9, 5) - 0.5) * 90; i ? c.lineTo((526 + i * 33) * u, y * u) : c.moveTo(526 * u, y * u); } c.stroke(); c.fillStyle = css(s.rgb); c.beginPath(); c.arc(922 * u, y * u, 9 * u, 0, 7); c.fill(); t(["North", "South", "East", "West"][k], 940, y + 8, 21, R.text); });
    // A ticket
    const s2 = R.series[1] ?? R.act; P(492, 542, 540, 286, s2.rgb, 24); c.fillStyle = css(R.page); for (const y of [542, 828]) { c.beginPath(); c.arc(880 * u, y * u, 20 * u, 0, 7); c.fill(); } const i2 = inkOn(s2.rgb); c.strokeStyle = css(i2, 0.4); c.setLineDash([6 * u, 9 * u]); c.lineWidth = 3 * u; c.beginPath(); c.moveTo(880 * u, 572 * u); c.lineTo(880 * u, 800 * u); c.stroke(); c.setLineDash([]); t("ADMIT ONE", 526, 598, 22, i2, { bold: true, a: 0.75 }); t("Color", 526, 690, 78, i2, { bold: true }); t("Studies", 526, 764, 78, i2, { bold: true }); for (let i = 0, y = 580; y < 790; i++) { const q = 3 + r() * 8; c.fillStyle = css(i2); c.fillRect(926 * u, y * u, 70 * u, Math.min(q, 790 - y) * u); y += q + 3 + r() * 6; }
    // Who got which job
    const js: [string, RGB][] = [["Page", R.page], ["Panel", R.panel], ["Text", R.text], ["Action", R.act.rgb], ...R.series.slice(1).map((s, i): [string, RGB] => ["Chart " + (i + 2), s.rgb])], bw = 984 / js.length; js.forEach(([s, col], i) => { P(48 + i * bw, 866, bw - 12, 210, col, 16); c.strokeStyle = css(R.line); c.lineWidth = 2 * u; c.beginPath(); c.roundRect((48 + i * bw) * u, 866 * u, (bw - 12) * u, 210 * u, 16 * u); c.stroke(); t(s, 48 + i * bw, 1112, 23, R.text, { bold: true, max: (bw - 14) * u }); t(hx(col), 48 + i * bw, 1140, 18, R.text, { a: 0.6 }); });
    const line = `${js.length - R.moved.length} of ${js.length} colors work as they are.${R.moved.length ? ` The ${R.moved.join(" and ")} color had to move in lightness to stay readable.` : ""}`; foot(c, { w, h } as never, "Give it a day job", line, R.page); return line;
  },
};
const hx = (c: RGB) => "#" + c.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
void at; void (0 as unknown as Ctx);
