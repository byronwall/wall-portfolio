import { lanes, tracks, type Pt, type Stop } from "../transit.ts";
import { chroma, clamp, css, dist, inkOn, lerp, mixLab, pigment, shade, toLab, toRgb, type Lab, type RGB } from "../color.ts";
import type { Model, Swatch } from "../analyze.ts";
import { between, noise, shuffle, smooth } from "../kit.ts";
import { Paint, vary } from "../paint.ts";
import { at, canvas, cap, CARD, ctxOf, fill, ground, inside, label, lead, nm, pct, picture, pixels, chose, STRIP, SQUARE, text, uv, type Pick5, type Study } from "../study.ts";
import type { Ctx } from "../paint.ts";

/** Reversed color at flattened light: what the eye tires against. */
export const reversed = (m: Model) => {
  const mean = m.pal.reduce((t, s) => t + s.C * s.share, 0), k = clamp(0.13 / (mean + 0.01), 1.6, 2.6), W = m.px?.w ?? m.w, H = m.px?.h ?? m.h, q = Math.max(1, Math.round(W / 220)), gw = Math.ceil(W / q), gh = Math.ceil(H / q), small = canvas(gw, gh);
  pixels(ctxOf(small), gw, gh, (x, y) => { const l = toLab(...at(m, (x + 0.5) * q, (y + 0.5) * q)); return toRgb([0.66 + 0.22 * (l[0] - 0.6), -k * l[1], -k * l[2]]); });
  return { cv: small, k };
};
export const stare: Study = {
  id: "stare", still: true, name: "Stare, then look", ...CARD,
  says: "Your eye tires of one color and adds its opposite. The lower picture has no color in it at all.",
  draw(c, m, { w, h }) {
    const u = w / 1080, g: RGB = [128, 128, 128]; fill(c, g, w, h);
    const box = inside(m, 40 * u, 0, w - 80 * u, (h - 230 * u) / 2), { cv } = reversed(m), y1 = 40 * u, y2 = y1 + box.h + 74 * u, W = m.px?.w ?? m.w, H = m.px?.h ?? m.h;
    c.imageSmoothingEnabled = true; c.drawImage(cv as CanvasImageSource, box.x, y1, box.w, box.h);
    pixels(c, box.w, box.h, (x, y) => { const v = toRgb([toLab(...at(m, (x / box.w) * W, (y / box.h) * H))[0], 0, 0]); return v; }, box.x, y2);
    for (const y of [y1, y2]) { c.fillStyle = "#fff"; c.beginPath(); c.arc(box.x + box.w / 2, y + box.h / 2, 11 * u, 0, 7); c.fill(); c.fillStyle = "#000"; c.beginPath(); c.arc(box.x + box.w / 2, y + box.h / 2, 6 * u, 0, 7); c.fill(); }
    text(c, "1. Stare at the top dot for 20 seconds.   2. Look at the lower dot.", w / 2, y1 + box.h + 47 * u, 27 * u, "#fff", { bold: true, align: "center", max: w - 80 * u });
    text(c, "The lower picture is gray. Your eye adds the color.", w / 2, h - 50 * u, 27 * u, "#fff", { align: "center" });
    return "Stare at the top dot for 20 seconds, then look at the lower one. The lower picture is gray.";
  },
};

export const blur: Study = {
  id: "blur", dark: true, still: true, name: "Color is a blur", ...CARD,
  says: "Sharp gray plus a rough smear of color makes a picture that looks perfect. The eye reads detail from light.",
  draw(c, m, { w, h }) {
    const u = w / 1080, g = ground(m, 0.13, 0.012); fill(c, g, w, h);
    const W = m.px?.w ?? m.w, H = m.px?.h ?? m.h, N = 40, nh = Math.max(4, Math.round((N * H) / W)), sm: Lab[] = Array.from({ length: N * nh }, (_, i) => { const s: Lab = [0, 0, 0]; for (let q = 0; q < 16; q++) { const l = toLab(...at(m, ((i % N) + ((q % 4) + 0.5) / 4) / N * W, (((i / N) | 0) + ((q >> 2) + 0.5) / 4) / nh * H)); s[0] += l[0] / 16; s[1] += l[1] / 16; s[2] += l[2] / 16; } return s; });
    const samp = (x: number, y: number): Lab => { const X = clamp(x * N - 0.5, 0, N - 1.001), Y = clamp(y * nh - 0.5, 0, nh - 1.001), i = X | 0, j = Y | 0; return mixLab(mixLab(sm[j * N + i], sm[j * N + i + 1], X - i), mixLab(sm[(j + 1) * N + i], sm[(j + 1) * N + i + 1], X - i), Y - j); };
    const pad = 40 * u, gap = 24 * u, sw = (w - 2 * pad - gap) / 2, sh = Math.min(sw * (H / W), h * 0.32), big = inside(m, pad, pad + sh + 84 * u, w - 2 * pad, h - sh - 270 * u);
    pixels(c, sw, sh, (x, y) => toRgb([toLab(...at(m, (x / sw) * W, (y / sh) * H))[0], 0, 0]), pad, pad);
    pixels(c, sw, sh, (x, y) => { const l = sm[Math.min(nh - 1, ((y / sh) * nh) | 0) * N + Math.min(N - 1, ((x / sw) * N) | 0)]; return toRgb([0.72, l[1], l[2]]); }, pad + sw + gap, pad);
    pixels(c, big.w, big.h, (x, y) => { const l = toLab(...at(m, (x / big.w) * W, (y / big.h) * H)), q = samp(x / big.w, y / big.h); return toRgb([l[0], q[1], q[2]]); }, big.x, big.y);
    const wt: RGB = [246, 245, 241]; text(c, "Light, sharp", pad, pad + sh + 34 * u, 24 * u, wt, { a: 0.8 }); text(c, `+  color, ${N} blocks across`, pad + sw + gap, pad + sh + 34 * u, 24 * u, wt, { a: 0.8 });
    const line = `This picture carries ${pct((N * nh) / (W * H))} of its color, and you still read it as whole.`; return line;
  },
};

type Mix = { parts: [number, number][]; rgb: RGB; d: number };
/** The fewest paints that reach every color, and a recipe in parts for each. With `size`, exactly that many, or as many as there are colors for. */
export function tubes(m: Model, size = 0) {
  const pal = m.pal.filter((s) => s.share > 0.002), kit: { rgb: RGB; name: string; found: boolean }[] = [{ rgb: [248, 247, 242], name: "white", found: false }], mix = pal.map((): Mix => ({ parts: [], rgb: [0, 0, 0], d: 9 })), T: [number, number, number][] = [[1, 1, 1], [2, 1, 1], [1, 2, 1], [1, 1, 2], [3, 1, 1], [1, 3, 1], [1, 1, 3], [4, 1, 2], [4, 2, 1], [2, 3, 1], [2, 1, 3], [5, 1, 1]];
  const go = (parts: [number, number][]) => { const rgb = parts.length > 1 ? pigment(parts.map(([i, n]) => [kit[i].rgb, n])) : kit[parts[0][0]].rgb, l = toLab(...rgb), n = parts.reduce((s, q) => s + q[1], 0) * 0.0006; pal.forEach((s, i) => { const d = dist(l, s.lab) + n; if (d < mix[i].d) mix[i] = { parts, rgb, d }; }); };
  // A new tube brings only the mixes it is part of.
  const add = (s?: Swatch) => { if (s) kit.push({ rgb: s.rgb, name: nm(s), found: true }); const k = kit.length - 1; go([[k, 1]]); for (let i = 0; i < k; i++) { for (let a = 1; a < 8; a++) for (let q = 1; a + q <= 8; q++) go([[i, a], [k, q]]); for (let j = i + 1; j < k; j++) for (const [a, q, z] of T) go([[i, a], [j, q], [k, z]]); } };
  add(); add([...pal].sort((a, b) => b.C - a.C)[0]);
  while (kit.length < (size || 6)) { let w = -1, wd = size ? 0.002 : 0.05; mix.forEach((x, i) => { if (x.d > wd && !kit.some((k) => k.rgb === pal[i].rgb)) { wd = x.d; w = i; } }); if (w < 0) break; add(pal[w]); }
  return { kit, pal, mix };
}
/** A paint tube, cap down: folded foot, printed label, shoulder and thread. */
function tube(c: Ctx, x: number, y: number, z: number, H: number, rgb: RGB, u: number) {
  const metal = (a: number) => { const G = c.createLinearGradient(x - a, 0, x + a, 0); for (const [t, v] of [[0, 128], [0.12, 196], [0.3, 252], [0.42, 226], [0.72, 190], [0.9, 146], [1, 116]]) G.addColorStop(t, `rgb(${v},${v},${v + 3})`); return G; };
  const body = (dx = 0, dy = 0) => { c.beginPath(); c.moveTo(x - z + dx, y + dy); c.lineTo(x + z + dx, y + dy); c.bezierCurveTo(x + z * 0.98 + dx, y + H * 0.4 + dy, x + z * 0.86 + dx, y + H * 0.6 + dy, x + z * 0.84 + dx, y + H * 0.8 + dy); c.quadraticCurveTo(x + z * 0.8 + dx, y + H * 0.88 + dy, x + z * 0.3 + dx, y + H * 0.92 + dy); c.lineTo(x - z * 0.3 + dx, y + H * 0.92 + dy); c.quadraticCurveTo(x - z * 0.8 + dx, y + H * 0.88 + dy, x - z * 0.84 + dx, y + H * 0.8 + dy); c.bezierCurveTo(x - z * 0.86 + dx, y + H * 0.6 + dy, x - z * 0.98 + dx, y + H * 0.4 + dy, x - z + dx, y + dy); c.closePath(); };
  c.save(); c.shadowColor = "rgba(20,20,30,.35)"; c.shadowBlur = 12 * u; c.shadowOffsetX = 5 * u; c.shadowOffsetY = 6 * u; body(); c.fillStyle = metal(z); c.fill(); c.restore();
  c.save(); body(); c.clip(); c.fillStyle = "#f6f3ea"; c.fillRect(x - z, y + H * 0.2, z * 2, H * 0.55); c.fillStyle = css(rgb); c.fillRect(x - z, y + H * 0.3, z * 2, H * 0.35);
  const S = c.createLinearGradient(x - z, 0, x + z, 0); for (const [t, k, a] of [[0, 0, 0.34], [0.16, 0, 0], [0.24, 255, 0.4], [0.36, 255, 0], [0.66, 0, 0], [1, 0, 0.36]]) S.addColorStop(t, `rgba(${k},${k},${k},${a})`); c.fillStyle = S; c.fillRect(x - z, y + H * 0.2, z * 2, H * 0.55); c.restore();
  c.fillStyle = metal(z * 1.03); c.fillRect(x - z * 1.03, y - 5 * u, z * 2.06, H * 0.1); c.fillStyle = "rgba(0,0,0,.22)"; for (let i = 1; i < 14; i++) c.fillRect(x - z + (i * z) / 7, y - 3 * u, 1.4 * u, H * 0.1 - 4 * u); c.fillRect(x - z * 1.03, y + H * 0.1 - 5 * u, z * 2.06, 1.6 * u);
  c.fillStyle = metal(z * 0.3); c.fillRect(x - z * 0.3, y + H * 0.91, z * 0.6, H * 0.13); c.fillStyle = "rgba(0,0,0,.28)"; for (let i = 0; i < 3; i++) c.fillRect(x - z * 0.3, y + H * (0.94 + i * 0.03), z * 0.6, 1.6 * u);
}
export const recipe: Study = {
  id: "tubes", dark: true, name: "Fewest tubes", ...CARD,
  says: "A small set of paints, and the recipe in dabs for every color they can mix. A color they miss is listed last, beside the closest they get.",
  opts: [{ id: "n", name: "Tubes, with white", items: [["auto", "Fewest"], ...["3", "4", "5", "6", "8", "10"].map((n): [string, string] => [n, n])] }, { id: "see", name: "Show", items: [["tubes", "Tubes"], ["dabs", "Dabs only"]] }],
  draw(c, m, { w, h, r, ...o }) {
    const u = w / 1080, T = tubes(m, +chose(o, "n", "0") || 0), show = chose(o, "see", "tubes") === "tubes", g = ground(m, 0.955), p = new Paint(w, h), all = T.mix.map((x, i) => ({ x, s: T.pal[i] })).filter((q) => !T.kit.some((k) => k.rgb === q.s.rgb)), good = all.filter((q) => q.x.d < 0.045), miss = all.filter((q) => q.x.d >= 0.045), up = show ? 0 : 132 * u, y0 = 390 * u - up, gap = miss.length ? 62 * u : 0, rh = Math.min(all.length < 5 ? 170 * u : 118 * u, (h - y0 - 150 * u - gap) / Math.max(all.length, 1)), tw = (w - 96 * u) / T.kit.length;
    const rows = [...good, ...miss].map((q, i) => ({ ...q, y: y0 + i * rh + (i >= good.length ? gap - (good.length ? 0 : 34 * u) : 0) }));
    T.kit.forEach((k, i) => { const x = 48 * u + tw * (i + 0.5), z = Math.min(tw * 0.28, 52 * u) * (show ? 1 : 1.25); p.mound(x, 250 * u - up, z, k.rgb, r, 3); if (show) p.stroke({ x, y: 218 * u, len: 60 * u, wid: z * 0.5, ang: 1.57, rgb: k.rgb, dry: 0, thick: 1.4 }, r); });
    rows.forEach(({ x, y }) => { let X = 48 * u; const n = x.parts.reduce((t, q) => t + q[1], 0), z = Math.min(rh * 0.3, 24 * u, (470 * u - x.parts.length * 16 * u) / n / 2 - 4 * u); for (const [k, q] of x.parts) { for (let j = 0; j < q; j++) { p.mound(X + z, y + rh / 2 + between(r, -2, 2) * u, z, vary(T.kit[k].rgb, r, 0.015), r, 1.6); X += z * 2 + 8 * u; } X += 16 * u; } });
    p.render(c, (x, y) => { const k = (noise(x * 0.9, y * 0.9, 3) - 0.5) * 5; return [g[0] + k, g[1] + k, g[2] + k]; }, 0.4);
    const ink = inkOn(g);
    T.kit.forEach((k, i) => { const x = 48 * u + tw * (i + 0.5); if (show) tube(c, x, 44 * u, Math.min(tw * 0.3, 54 * u), 158 * u, k.rgb, u); text(c, cap(k.name), x, 330 * u - up, 23 * u, ink, { bold: true, align: "center", max: tw - 10 * u }); });
    // The mix and its target share an edge, so a miss would show.
    if (good.length) { text(c, "Mixed", 560 * u, y0 - 8 * u, 21 * u, ink, { a: 0.65 }); text(c, "In the picture", 700 * u, y0 - 8 * u, 21 * u, ink, { a: 0.65 }); }
    if (miss.length) { const y = rows[good.length].y; text(c, "Missing colors", 48 * u, y - 10 * u, 25 * u, ink, { bold: true }); text(c, "Closest mix", 560 * u, y - 10 * u, 21 * u, ink, { a: 0.65 }); text(c, "In the picture", 700 * u, y - 10 * u, 21 * u, ink, { a: 0.65 }); }
    rows.forEach(({ x, s, y }) => { c.fillStyle = css(x.rgb); c.fillRect(560 * u, y + 5 * u, 140 * u, rh - 10 * u); c.fillStyle = css(s.rgb); c.fillRect(700 * u, y + 5 * u, 140 * u, rh - 10 * u); text(c, cap(s.name), 862 * u, y + rh / 2 + 8 * u, 24 * u, ink, { bold: true, max: 178 * u }); });
    if (!rows.length) { let X = 48 * u; for (const s of T.pal) { const q = (s.share / T.pal.reduce((t, z) => t + z.share, 0)) * (w - 96 * u); c.fillStyle = css(s.rgb); c.fillRect(X, y0, q, h - y0 - 160 * u); if (q > 120 * u) text(c, cap(s.name), X + 22 * u, y0 + 46 * u, 28 * u, inkOn(s.rgb), { bold: true, max: q - 36 * u }); X += q; } }
    const line = rows.length ? `${T.kit.length} tubes with white mix ${good.length} more color${good.length === 1 ? "" : "s"}.${miss.length ? ` ${miss.length} ${miss.length === 1 ? "is" : "are"} missing.` : " Nothing is missing."}` : "Nothing here can be mixed from the rest. Every color is its own tube."; return line;
  },
};

export const zoom: Study = {
  id: "zoom", name: "All the way in", ...STRIP,
  says: "Read down and the picture zooms, until the last rows are the red, green and blue lamps of a single pixel.",
  strips: (m) => clamp(m.pal.length, 2, 8),
  draw(c, m, { w, h, r }) {
    const list = shuffle(r, m.pal.slice().sort((a, b) => b.C - a.C).slice(0, 8)).sort((a, b) => a.x - b.x), n = Math.max(2, list.length), sw = w / n, u = h / 2048, W = m.px?.w ?? m.w, H = m.px?.h ?? m.h, L = (v: number) => (v / 255) ** 2.2, G = (v: number) => 255 * clamp(v) ** (1 / 2.2);
    let last = "";
    Array.from({ length: n }, (_, k) => list[k % list.length]).forEach((s, k) => {
      const x0 = Math.round(k * sw), sx = Math.round((k + 1) * sw) - x0, ph = h - 150 * u; let tx = s.x * W, ty = s.y * H, bd = 9;
      for (let i = 0; i < 700; i++) { const a = r(), b = r(); if (label(m, a, b) !== s.i) continue; const d = dist(toLab(...uv(m, a, b)), s.lab); if (d < bd) { bd = d; tx = Math.floor(a * W) + 0.5; ty = Math.floor(b * H) + 0.5; } }
      const v0 = 0.34, z0 = Math.min(5, Math.max(sx / W, (v0 * ph) / Math.max(ty, 1), ph * 0.36 / H)), z1 = sx / 2.2;
      pixels(c, sx, ph, (x, y) => {
        const v = y / ph, t = clamp((v - v0) / (0.93 - v0)), z = Math.exp(lerp(Math.log(z0), Math.log(z1), t * t * (3 - 2 * t) * 0.55 + t * 0.45));
        const half = sx / 2 / z, X = (half * 2 < W ? clamp(tx, half, W - half) : W / 2) + (x - sx / 2) / z, Y = t > 0 ? ty : Math.abs(ty - ((v0 - v) * ph) / z0), p = at(m, X, clamp(Y, 0, H - 1));
        const lamp = smooth(Math.log(10), Math.log(46), Math.log(z)); if (lamp <= 0) return p;
        const f = (((X % 1) + 1) % 1) * 3, q = Math.min(2, f | 0), e = f - q, on = smooth(0.06, 0.16, e) * smooth(0.94, 0.84, e) * (0.72 + 0.28 * Math.sin(Math.PI * e)), o: RGB = [0, 0, 0]; o[q] = G(L(p[q]) * on); return [lerp(p[0], o[0], lamp), lerp(p[1], o[1], lamp), lerp(p[2], o[2], lamp)];
      }, x0, 0);
      const px = at(m, tx, ty); last = `red ${px[0] | 0}, green ${px[1] | 0}, blue ${px[2] | 0}`; c.fillStyle = css(px); c.fillRect(x0, ph, sx, h - ph); const ik = inkOn(px); text(c, cap(nm(s)), x0 + 24 * u, h - 84 * u, 34 * u, ik, { bold: true, max: sw - 44 * u }); text(c, `R ${px[0] | 0}  G ${px[1] | 0}  B ${px[2] | 0}`, x0 + 24 * u, h - 44 * u, 24 * u, ik, { a: 0.8, max: sw - 44 * u });
      if (k) { c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(x0 - 1, 0, 2, h); }
    });
    return `${cap(nm(list.at(-1)!))} is only ${last}. There is no other color in a screen.`;
  },
};

/** The gentlest route between two places: the largest single step counts most. */
export function route(m: Model, a: [number, number], b: [number, number]) {
  const G = 130, gh = Math.max(8, Math.round((G * m.h) / m.w)), lab: Lab[] = Array.from({ length: G * gh }, (_, i) => { const s: Lab = [0, 0, 0]; for (let q = 0; q < 9; q++) { const l = toLab(...uv(m, ((i % G) + ((q % 3) + 0.5) / 3) / G, (((i / G) | 0) + (((q / 3) | 0) + 0.5) / 3) / gh)); s[0] += l[0] / 9; s[1] += l[1] / 9; s[2] += l[2] / 9; } return s; });
  const ix = ([x, y]: [number, number]) => clamp((y * gh) | 0, 0, gh - 1) * G + clamp((x * G) | 0, 0, G - 1), S = ix(a), E = ix(b), D = new Float64Array(G * gh).fill(1e9), P = new Int32Array(G * gh).fill(-1), done = new Uint8Array(G * gh), bk: number[][] = [[S]]; D[S] = 0;
  const Q = 0.0004; for (let k = 0; k < bk.length; k++) for (const i of bk[k] ?? []) { if (done[i]) continue; done[i] = 1; if (i === E) { k = bk.length; break; } const x = i % G, y = (i / G) | 0; for (let j = -1; j <= 1; j++) for (let q = -1; q <= 1; q++) { const X = x + q, Y = y + j; if ((!q && !j) || X < 0 || Y < 0 || X >= G || Y >= gh) continue; const t = Y * G + X, d = dist(lab[i], lab[t]), c = D[i] + (d * d * 12 + 0.0006) * Math.hypot(q, j); if (c < D[t]) { D[t] = c; P[t] = i; const z = Math.max(k, Math.floor(c / Q)); (bk[z] ??= []).push(t); } } }
  const path: { x: number; y: number; lab: Lab }[] = []; for (let i = E; i >= 0; i = P[i]) path.unshift({ x: ((i % G) + 0.5) / G, y: (((i / G) | 0) + 0.5) / gh, lab: lab[i] }); let jump = 0, ji = 0; for (let i = 1; i < path.length; i++) { const d = dist(path[i].lab, path[i - 1].lab); if (d > jump) { jump = d; ji = i; } } return { path, jump, ji };
}
export const farPair = (m: Model): [Swatch, Swatch] => { let b: [Swatch, Swatch] = [m.pal[0], m.pal[1] ?? m.pal[0]], v = 0; for (const p of m.pal) for (const q of m.pal) if (p.i < q.i && p.share > 0.006 && q.share > 0.006) { const d = dist(p.lab, q.lab); if (d > v) { v = d; b = [p, q]; } } return b; };
const seat = (m: Model, s: Swatch): [number, number] => { const b = m.blobs.find((q) => q.c === s.i)!; let o: [number, number] = [b.x / m.w, b.y / m.h], d = 9; for (let i = 0; i < 4000; i++) { const x = (i * 0.618034) % 1, y = (i * 0.7548777) % 1; if (label(m, x, y) === s.i) { const q = Math.hypot(x - b.x / m.w, y - b.y / m.h); if (q < d) { d = q; o = [x, y]; } } } return o; };
export const across: Study = {
  id: "across", shows: true, dark: true, still: true, name: "Smoothest way across", ...CARD,
  says: "The gentlest route between the two most unlike colors, pulled straight below. The ring marks the jump no route avoids.",
  draw(c, m, { w, h }) {
    const u = w / 1080, g = ground(m, 0.13, 0.014), [A, B] = farPair(m), R = route(m, seat(m, A), seat(m, B)), b = inside(m, 0, 0, w, h * 0.66); b.y = 0; fill(c, g, w, h); c.drawImage(picture(m) as CanvasImageSource, b.x, b.y, b.w, b.h);
    const pt = (q: { x: number; y: number }) => [b.x + q.x * b.w, b.y + q.y * b.h] as const; c.lineJoin = c.lineCap = "round";
    for (const [lw, col] of [[13, "rgba(0,0,0,.45)"], [7, "#fff"]] as const) { c.lineWidth = lw * u; c.strokeStyle = col; c.beginPath(); R.path.forEach((q, i) => { const a = R.path[Math.max(0, i - 2)], z = R.path[Math.min(R.path.length - 1, i + 2)], [x, y] = pt({ x: (a.x + q.x + z.x) / 3, y: (a.y + q.y + z.y) / 3 }); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); }
    for (const [q, s] of [[R.path[0], A], [R.path.at(-1)!, B]] as const) { const [x, y] = pt(q); c.fillStyle = css(s.rgb); c.strokeStyle = "#fff"; c.lineWidth = 6 * u; c.beginPath(); c.arc(x, y, 21 * u, 0, 7); c.fill(); c.stroke(); }
    const [jx, jy] = pt(R.path[R.ji]); c.strokeStyle = "#fff"; c.lineWidth = 4 * u; c.beginPath(); c.arc(jx, jy, 30 * u, 0, 7); c.stroke();
    const y0 = b.h + 44 * u, rh = h - y0 - 170 * u, x0 = 48 * u, rw = w - 96 * u, n = R.path.length; pixels(c, rw, rh, (x, y) => { const f = (x / rw) * (n - 1), i = f | 0, p = R.path[i], q = R.path[Math.min(n - 1, i + 1)], t = f - i, dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1, o = (y / rh - 0.5) * 0.022; return uv(m, lerp(p.x, q.x, t) - (dy / L) * o, lerp(p.y, q.y, t) + (dx / L) * o * (m.w / m.h)); }, x0, y0);
    const X = x0 + (R.ji / Math.max(1, n - 1)) * rw; c.beginPath(); c.moveTo(X, y0 - 22 * u); c.lineTo(X - 12 * u, y0 - 38 * u); c.lineTo(X + 12 * u, y0 - 38 * u); c.fillStyle = "#fff"; c.fill();
    const line = R.jump < 0.045 ? `You can walk from ${nm(A)} to ${nm(B)} without a visible jump.` : `From ${nm(A)} to ${nm(B)}, one jump cannot be avoided${R.jump > 0.2 ? ", and it is a big one" : ""}.`; return line;
  },
};

// Machado et al. 2009, full strength, linear RGB
const CVD: [string, number[]][] = [["Red-weak eye", [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998]], ["Green-weak eye", [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881]], ["Blue-weak eye", [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039]]];
const see = (c: RGB, k: number): RGB => { const l = c.map((v) => (v / 255) ** 2.2), M = CVD[k][1]; return [0, 1, 2].map((i) => 255 * clamp(M[i * 3] * l[0] + M[i * 3 + 1] * l[1] + M[i * 3 + 2] * l[2]) ** (1 / 2.2)) as RGB; };
export const plate: Study = {
  id: "plate", dark: true, name: "Who can't tell", ...CARD,
  says: "Two colors from your picture that some eyes cannot separate. The shape is there, then it is gone.",
  draw(c, m, { w, h, r }) {
    const u = w / 1080, g = ground(m, 0.955), hue1 = (l: Lab, q: Lab) => Math.hypot(l[1] - q[1], l[2] - q[2]); fill(c, g, w, h); let best = { a: m.pal[0], b: m.pal[1] ?? m.pal[0], k: 1, s: -9 };
    for (const a of m.pal) for (const b of m.pal) if (a.i < b.i) for (const k of [0, 1]) { const n = hue1(a.lab, b.lab), v = hue1(toLab(...see(a.rgb, k)), toLab(...see(b.rgb, k))), s = n - v * 2.2 + (m.adj[a.i][b.i] > 0.003 ? 0.03 : 0) + Math.min(a.share, 0.02) * 2; if (n > 0.07 && s > best.s) best = { a, b, k, s }; }
    const L = (best.a.L + best.b.L) / 2, A: Lab = [L, best.a.lab[1], best.a.lab[2]], B: Lab = [L, best.b.lab[1], best.b.lab[2]], small = best.a.share < best.b.share ? best.a : best.b, bl = m.blobs.find((q) => q.c === small.i)!, S = Math.max(bl.x1 - bl.x0, bl.y1 - bl.y0) + 1;
    const dots: { x: number; y: number; q: number; inn: boolean; j: number }[] = []; for (let i = 0; i < 26000 && dots.length < 1500; i++) { const a = r() * 6.283, d = Math.sqrt(r()), x = Math.cos(a) * d, y = Math.sin(a) * d, q = (i < 5000 ? between(r, 0.02, 0.034) : between(r, 0.009, 0.02)); if (d + q > 1 || dots.some((e) => Math.hypot(e.x - x, e.y - y) < e.q + q + 0.004)) continue; const X = bl.x0 + (bl.x1 - bl.x0) / 2 + x * S * 0.72, Y = bl.y0 + (bl.y1 - bl.y0) / 2 + y * S * 0.72, inn = X >= bl.x0 && X <= bl.x1 && Y >= bl.y0 && Y <= bl.y1 && m.map[(Y | 0) * m.w + (X | 0)] === small.i; dots.push({ x, y, q, inn, j: between(r, -0.075, 0.075) }); }
    const draw = (cx: number, cy: number, R: number, k: number) => { c.fillStyle = css(shade(g, 0.025)); c.beginPath(); c.arc(cx, cy, R * 1.03, 0, 7); c.fill(); for (const d of dots) { const l = d.inn === (small === best.a) ? A : B, p = toRgb([clamp(L + d.j), l[1], l[2]]); c.fillStyle = css(k < 0 ? p : see(p, k)); c.beginPath(); c.arc(cx + d.x * R, cy + d.y * R, d.q * R, 0, 7); c.fill(); } };
    draw(w / 2, 445 * u, 405 * u, -1); const ink = inkOn(g); CVD.forEach(([s], k) => { const x = (190 + k * 350) * u; draw(x, 1030 * u, 136 * u, k); text(c, s, x, 1204 * u, 23 * u, ink, { align: "center", a: 0.75 }); });
    const n = hue1(A, B), v = hue1(toLab(...see(toRgb(A), best.k)), toLab(...see(toRgb(B), best.k))), line = n < 0.07 || v > n * 0.62 ? "This picture holds up for every eye. No pair disappears." : `${cap(nm(best.a))} and ${nm(best.b)} fall together for a ${CVD[best.k][0].toLowerCase()}. Not a vision test.`; return line;
  },
};

/** How a color is laid down in this image: fine contrast, and one-way direction. */
function touch(m: Model, s: Swatch, r: () => number) {
  const W = m.px?.w ?? m.w, H = m.px?.h ?? m.h; let v = 0, xx = 0, yy = 0, xy = 0, n = 0; for (let i = 0; i < 9000 && n < 500; i++) { const a = r(), b = r(); if (label(m, a, b) !== s.i) continue; const x = a * W, y = b * H, l = (p: number, q: number) => { const c = at(m, x + p, y + q); return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255; }, gx = l(2, 0) - l(-2, 0), gy = l(0, 2) - l(0, -2); v += Math.min(0.3, Math.hypot(gx, gy)); xx += gx * gx; yy += gy * gy; xy += gx * gy; n++; }
  const t = xx + yy || 1; return { rough: n ? v / n : 0, one: Math.sqrt((xx - yy) ** 2 + 4 * xy * xy) / t, ang: 0.5 * Math.atan2(2 * xy, xx - yy) + 1.5708 };
}
/** The largest square of the picture that is nearly all one color. */
function patch(m: Model, k: number) {
  const W = m.w + 1, S = new Int32Array(W * (m.h + 1)); for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) S[(y + 1) * W + x + 1] = +(m.map[y * m.w + x] === k) + S[y * W + x + 1] + S[(y + 1) * W + x] - S[y * W + x];
  const short = Math.min(m.w, m.h), least = Math.max(4, Math.round(short * 0.07)); let best = { x: 0, y: 0, z: least, f: -1 };
  for (let z = Math.round(short * 0.5); ; z = Math.max(least, Math.floor(z * 0.88))) { for (let y = 0; y + z <= m.h; y++) for (let x = 0; x + z <= m.w; x++) { const f = (S[(y + z) * W + x + z] - S[y * W + x + z] - S[(y + z) * W + x] + S[y * W + x]) / (z * z); if (f > best.f) best = { x, y, z, f }; } if (best.f > 0.86 || z === least) return best; best.f = -1; }
}
/** How many parts fit in a row, and how large each is. */
const tiles = (m: Model, o: Pick5) => { const n = m.pal.length, cols = Math.min(n, { S: 4, M: 3, L: 2 }[chose(o, "size", "M") as "M"]), z = (984 - 24 * (cols - 1)) / cols; return { cols, rows: Math.ceil(n / cols), z, zh: z * (cols === 1 ? 1 : 0.86) }; };
export const matter: Study = {
  id: "matter", shows: true, dark: true, name: "Up close", ...CARD, still: true,
  says: "Every color where it is at its purest, all magnified by the same amount. The texture is the picture's own, so a smooth sky and a rough field do not look alike.",
  opts: [{ id: "by", name: "Zoom", items: [["4", "4x"], ["2", "2x"], ["8", "8x"]] }, { id: "size", name: "Parts", items: [["M", "Medium"], ["S", "Small"], ["L", "Large"]] }],
  dims: (m, o) => { const { rows, zh } = tiles(m, o); return { w: 1080, h: Math.round(48 + rows * (zh + 52) + 40) }; },
  draw(c, m, { w, h, r, ...o }) {
    const u = w / 1080, g = ground(m, 0.965, 0.006), ink = inkOn(g), n = m.pal.length, T = tiles(m, o), z = T.z * u, zh = T.zh * u, p = picture(m), kx = p.width / m.w, ky = p.height / m.h, by_ = +chose(o, "by", "4"); fill(c, g, w, h);
    const list = m.pal.map((s) => ({ s, q: patch(m, s.i), t: touch(m, s, r).rough })), sw = Math.min(m.w, (z / w) * m.w / by_), sh = Math.min(m.h, (sw * zh) / z);
    list.forEach(({ s, q }, i) => { const x = 48 * u + (i % T.cols) * (z + 24 * u), y = 48 * u + ((i / T.cols) | 0) * (zh + 52 * u), X = clamp(q.x + (q.z - sw) / 2, 0, m.w - sw), Y = clamp(q.y + (q.z - sh) / 2, 0, m.h - sh); c.save(); c.beginPath(); c.roundRect(x, y, z, zh, 10 * u); c.clip(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(p as CanvasImageSource, X * kx, Y * ky, sw * kx, sh * ky, x, y, z, zh); c.restore(); text(c, cap(nm(s)), x, y + zh + 28 * u, 22 * u, ink, { bold: true, max: z }); });
    const by = [...list].sort((a, b) => a.t - b.t), a = by[0], b = by.at(-1)!, line = !m.px ? `${n} colors, each where there is most of it.` : b.t < 0.02 ? "Every color here is flat, however close you look." : n < 2 ? "One color, up close." : `${cap(nm(a.s))} is the smoothest color here and ${nm(b.s)} the roughest.`;
    return line;
  },
};

type Halt = { hub: boolean; on: { s: Swatch; wd: number; p: Pt }[] };
/** A stop is a ring in the color of its line. Where lines meet, the widest one makes the ring and the others sit inside it. */
function stations(c: Ctx, u: number, list: Halt[], g: RGB, edge: number) {
  const dot = (p: Pt, r: number, col: RGB) => { c.fillStyle = css(col); c.beginPath(); c.arc(...p, r, 0, 7); c.fill(); };
  for (const { hub, on } of list) {
    if (!on.length) continue; const [top, ...rest] = [...on].sort((a, b) => b.wd - a.wd);
    const pale = dist(top.s.lab, toLab(...g)) < 0.14 ? shade(top.s.rgb, edge) : g;
    if (!hub) { if (pale !== g) dot(top.p, top.wd / 2 + 8.5 * u, pale); dot(top.p, top.wd / 2 + 5 * u, top.s.rgb); dot(top.p, top.wd / 2 - 0.5 * u, g); continue; }
    // Long enough to cover every lane, and to hold a dot for each of the other lines.
    let A = top.p, B = top.p, far = 0; for (const p of on) for (const q of on) { const d = Math.hypot(p.p[0] - q.p[0], p.p[1] - q.p[1]); if (d > far) { far = d; A = p.p; B = q.p; } }
    const long = Math.max(far, (rest.length - 1) * 17 * u), [vx, vy] = far ? [(B[0] - A[0]) / far, (B[1] - A[1]) / far] : [1, 0], x = (A[0] + B[0]) / 2, y = (A[1] + B[1]) / 2, along = (t: number): Pt => [x + vx * long * t, y + vy * long * t];
    for (const [r, col] of [[pale === g ? 24 : 23.5, pale], [20, top.s.rgb], [11.5, g]] as const) { c.strokeStyle = css(col); c.lineWidth = r * 2 * u; c.beginPath(); c.moveTo(...along(-0.5)); c.lineTo(along(0.5)[0] + 0.01, along(0.5)[1]); c.stroke(); }
    rest.sort((a, b) => (a.p[0] - b.p[0]) * vx + (a.p[1] - b.p[1]) * vy).forEach(({ s }, i) => dot(along(rest.length > 1 ? i / (rest.length - 1) - 0.5 : 0), 7 * u, s.rgb));
  }
}
type Cell = { x: number; y: number; w: number }; type Bit = Cell & { cx: number; cy: number; f: number };
/** Where each color is solid and where two colors meet, on a coarse grid. Specks count for little, so white flowers in a field do not make the sky touch the grass. */
function places(m: Model) {
  const R = Math.max(1, Math.max(m.w, m.h) / 20), cw = Math.ceil(m.w / R), ch = Math.ceil(m.h / R), n = m.pal.length, cell = (x: number, y: number) => ((y / R) | 0) * cw + ((x / R) | 0), sum = new Float64Array(cw * ch * n * 3), all = new Float64Array(cw * ch);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const c = cell(x, y), k = (c * n + m.map[y * m.w + x]) * 3; all[c]++; sum[k]++; sum[k + 1] += x / m.w; sum[k + 2] += y / m.h; }
  const part = (c: number, i: number) => sum[(c * n + i) * 3] / (all[c] || 1), solid: Bit[][] = m.pal.map((_, i) => { const o: Bit[] = []; for (let c = 0; c < cw * ch; c++) { const k = (c * n + i) * 3, q = sum[k]; if (q) o.push({ x: sum[k + 1] / q, y: sum[k + 2] / q, w: q * part(c, i), cx: c % cw, cy: (c / cw) | 0, f: part(c, i) }); } return o; });
  // A thin outline between two colors does not keep them apart, so this looks a few cells away.
  const G = Math.max(1, Math.round(Math.max(m.w, m.h) / 80)), near = new Map<number, number>(), meet = new Map<number, Map<number, Cell>>(); for (let y = G; y < m.h; y++) for (let x = G; x < m.w; x++) { const p = m.map[y * m.w + x]; for (const q of [m.map[y * m.w + x - G], m.map[(y - G) * m.w + x]]) if (p !== q) { const c = cell(x, y), k = Math.min(p, q) * n + Math.max(p, q); near.set(k, (near.get(k) ?? 0) + 1); const w = Math.max(0, Math.min(part(c, p), part(c, q)) - 0.12); if (!w) continue; const g = meet.get(k) ?? new Map<number, Cell>(), v = g.get(c) ?? { x: 0, y: 0, w: 0 }; v.x += (x / m.w) * w; v.y += (y / m.h) * w; v.w += w; g.set(c, v); meet.set(k, g); } }
  // Two colors meet where most of their border is, not at the average of a border in several places.
  const joins = [...meet].map(([k, g]) => { let top = { x: 0, y: 0, w: 0 }, v = 0; for (const [c, q] of g) { v += q.w; const t = { x: 0, y: 0, w: 0 }; for (const j of [-1, 0, 1]) for (const i of [-1, 0, 1]) { const z = (c % cw) + i < 0 || (c % cw) + i >= cw ? undefined : g.get(c + j * cw + i); if (z) { t.x += z.x; t.y += z.y; t.w += z.w; } } if (t.w > top.w) top = t; } return { a: Math.min((k / n) | 0, k % n), b: k % n, v, x: top.x / (top.w || 1), y: top.y / (top.w || 1) }; }).filter((q) => q.v > 0).sort((p, q) => q.v - p.v);
  return { solid, joins, touch: (a: number, b: number) => (near.get(Math.min(a, b) * n + Math.max(a, b)) ?? 0) > (m.w + m.h) / 80 };
}
/** Stops that stand for where a color is, largest part first. Each shape it makes gets one, or one at each end when it is long. A color with no solid shape gets up to `loose` in its thickest places. */
function parts(P: Bit[], loose: number): (Cell & { of?: number })[] {
  if (!P.length) return []; const d2 = (p: Cell, q: Cell) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2, sum = (l: Cell[]) => l.reduce((t, p) => t + p.w, 0), all = sum(P);
  const mids = (l: Bit[], n: number) => { let mid: Cell[] = [l.reduce((a, b) => (b.w > a.w ? b : a))]; while (mid.length < n) { let far = 0, at = l[0]; for (const p of l) { const d = p.w * Math.min(...mid.map((q) => d2(p, q))); if (d > far) { far = d; at = p; } } if (!far) break; mid.push(at); }
    for (let t = 0; t < 8; t++) { const s = mid.map(() => ({ x: 0, y: 0, w: 0 })); for (const p of l) { let b = 0; mid.forEach((q, k) => { if (d2(p, q) < d2(p, mid[b])) b = k; }); s[b].x += p.x * p.w; s[b].y += p.y * p.w; s[b].w += p.w; } mid = s.filter((q) => q.w).map((q) => ({ x: q.x / q.w, y: q.y / q.w, w: q.w })); } return mid; };
  // An average can fall where the color is not, so a stop moves to the nearest place that has it.
  const on = (l: Bit[], q: Cell): Cell => { const top = Math.max(...l.map((p) => p.w)); const p = l.reduce((a, b) => (b.w > top * 0.15 && (a.w <= top * 0.15 || d2(b, q) < d2(a, q)) ? b : a)); return { x: p.x, y: p.y, w: q.w }; };
  const left = new Set(P.filter((p) => p.f > 0.35)), shapes: Bit[][] = []; for (const p of left) { const l = [p]; left.delete(p); for (const q of l) for (const z of left) if (Math.abs(z.cx - q.cx) + Math.abs(z.cy - q.cy) === 1) { left.delete(z); l.push(z); } shapes.push(l); }
  const main = shapes.filter((l) => sum(l) > all * 0.15).sort((a, b) => sum(b) - sum(a)).slice(0, 3); if (!main.length) return mids(P, loose).filter((q) => q.w > all * 0.2).map((q) => on(P, q)).sort((a, b) => b.w - a.w);
  return main.flatMap((l, of) => { const w = sum(l), [q] = mids(l, 1); let xx = 0, yy = 0, xy = 0; for (const p of l) { const dx = p.x - q.x, dy = p.y - q.y; xx += dx * dx * p.w; yy += dy * dy * p.w; xy += dx * dy * p.w; }
    const t = (xx + yy) / 2 / w, e = Math.hypot((xx - yy) / 2, xy) / w, long = Math.sqrt(t + e), a = Math.atan2(2 * xy, xx - yy) / 2; if (long > 0.17 && long > Math.sqrt(Math.max(0, t - e)) * 1.7) { const X = Math.cos(a) * long * 1.6, Y = Math.sin(a) * long * 1.6; return [on(l, { x: q.x - X, y: q.y - Y, w }), on(l, { x: q.x + X, y: q.y + Y, w })].map((z) => ({ ...z, of })); }
    return mids(l, long > 0.17 && main.length < 3 ? 2 : 1).map((z) => on(l, z)); });
}
/** Where every line of the train map runs: stations from the picture, then tracks between them. */
export function plan(m: Model, all: Swatch[], u: number) {
  const on = new Set(all.map((s) => s.i)), GX = 16, GY = 18;
  type St = Stop; const sts: St[] = [], ends = new Map<St, string[]>(), { solid, joins, touch } = places(m);
  // The longest borders, and for a color with none of those, its own longest. So every line meets another.
  const home = new Map(all.map(({ i }) => [i, parts(solid[i], all.length > 9 ? 1 : 2)])), far = (q: Cell, i: number) => Math.min(...(home.get(i) ?? []).map((p) => Math.hypot(p.x - q.x, p.y - q.y)));
  const links = joins.filter((q) => on.has(q.a) && on.has(q.b)).map((q) => { const p = { x: q.x, y: q.y, w: 0 }; return { ...q, v: q.v / (1 + ((far(p, q.a) + far(p, q.b)) / 0.12) ** 2) }; }).sort((p, q) => q.v - p.v), total = links.reduce((t, q) => t + q.v, 0), met = links.slice(0, 8).filter((q) => q.v > total * 0.02);
  // Groups of lines that do not meet yet join where their colors touch most, so it is one network.
  const team = new Map(all.map((s) => [s.i, s.i])), top = (i: number): number => (team.get(i) === i ? i : top(team.get(i)!)); for (const q of met) team.set(top(q.a), top(q.b)); for (const q of links) if (top(q.a) !== top(q.b)) { team.set(top(q.a), top(q.b)); met.push(q); }
  // Then a stop in each part of the picture that a color fills.
  const raw = [...met.map((q) => ({ x: q.x, y: q.y, l: [q.a, q.b], of: "" })), ...all.flatMap(({ i }) => home.get(i)!.map((q) => ({ x: q.x, y: q.y, l: [i], of: q.of === undefined ? "" : `${i} ${q.of}` })))];
  // The map stretches to fill the page, more where it is crowded. Two stations never share a place: one that has no room joins a neighbour on its own line.
  const lim = (f: (r: { x: number; y: number }) => number) => { const v = raw.map(f), a = Math.min(...v), b = Math.max(...v); return (z: number) => (b - a < 0.01 ? 0.5 : (0.9 * (z - a)) / (b - a) + (0.1 * v.filter((q) => q < z).length) / (v.length - 1)); }, fx = lim((q) => q.x), fy = lim((q) => q.y);
  type Spot = { x: number; y: number; hx: number; hy: number; ls: Set<number>; of: string[] }; const list: Spot[] = [];
  for (const q of raw) {
    const hx = fx(q.x) * GX, hy = fy(q.y) * GY, one = q.l.length === 1, d = (s: Spot) => Math.hypot(s.x - hx, s.y - hy), has = one ? list.filter((s) => s.ls.has(q.l[0])) : [];
    const same = one && has.length > 1 ? has.filter((s) => d(s) < 2.8 && !(q.of && s.of.includes(q.of))).sort((a, b) => d(a) - d(b))[0] : undefined; if (same) { same.of.push(q.of); continue; }
    const by = one ? undefined : list.filter((s) => d(s) < 2.2 && s.ls.size < 3 && q.l.some((l) => s.ls.has(l)) && q.l.every((l) => [...s.ls].every((z) => z === l || touch(l, z)))).sort((a, b) => d(a) - d(b))[0]; if (by) { q.l.forEach((l) => by.ls.add(l)); continue; }
    list.push({ x: hx, y: hy, hx, hy, ls: new Set(q.l), of: [q.of] });
  }
  // Crowded stations push each other apart, and each one is pulled back to where its color is. So neighbours keep their places around each other.
  const room = 2.8; for (let t = 0; t < 80; t++) { list.forEach((p, i) => { for (let j = i + 1; j < list.length; j++) { const q = list[j], dx = q.x - p.x || 0.01 * (i % 2 ? 1 : -1), dy = q.y - p.y || 0.01, d = Math.hypot(dx, dy), k = d < room ? ((room - d) / d) * 0.3 : 0; p.x -= dx * k; p.y -= dy * k; q.x += dx * k; q.y += dy * k; } }); for (const p of list) { p.x = clamp(lerp(p.x, p.hx, 0.06), 0, GX); p.y = clamp(lerp(p.y, p.hy, 0.06), 0, GY); } }
  for (const q of list) { let best: Pt | undefined, bd = 1e9; for (let y = 0; y <= GY; y++) for (let x = 0; x <= GX; x++) { const z = Math.hypot(x - q.x, y - q.y); if (z < bd && !sts.some((s) => Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) < 2)) { bd = z; best = [x, y]; } } if (best) { const s: St = { x: best[0], y: best[1], ls: q.ls }; sts.push(s); ends.set(s, q.of); } }
  // Each line takes its shortest way through all its stations, but runs along a long shape before it goes to the next one.
  const runs = new Map<string, St[]>(); for (const [s, l] of ends) for (const o of l) if (o) runs.set(o, [...(runs.get(o) ?? []), s]);
  const beside = (p: St, [a, b]: St[]) => { const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) < 3; };
  const len = (a: St, b: St, i: number) => Math.hypot(a.x - b.x, a.y - b.y) * ([...runs].some(([o, l]) => l.length === 2 && o.startsWith(`${i} `) && beside(a, l) && beside(b, l)) ? 0.45 : 1), short = (q: St[], i: number): St[] => { let best = q, bl = 1e9; const go = (p: St[], left: St[], l: number) => { if (l >= bl) return; if (!left.length) { bl = l; best = p; return; } for (const s of left) go([...p, s], left.filter((z) => z !== s), p.length ? l + len(p.at(-1)!, s, i) : 0); }; if (q.length < 9) go([], q, 0); return best; };
  const cell = 53.75 * u, x0 = 110 * u, y0 = 121 * u, X = (x: number) => x0 + x * cell, Y = (y: number) => y0 + y * cell;
  const paths = all.map((s) => ({ s, q: short(sts.filter((t) => t.ls.has(s.i)).slice(0, 8), s.i), wd: lerp(11, 21, Math.sqrt(s.share / m.pal[0].share)) * u })).filter((p) => p.q.length), at = (t: { x: number; y: number }) => t.y * (GX + 1) + t.x;
  const ways = tracks(GX, GY, sts, paths.map(({ s, q }) => ({ id: s.i, q })), touch), first = lanes(GX, ways, paths.map((p) => p.wd), 5 * u, cell, new Set(sts.map(at)));
  // Where two lines still have to cross and their colors touch in the picture, they get a station too.
  for (const { n, a, b } of first.cross) { const A = paths[a].s.i, B = paths[b].s.i; if (!touch(A, B)) continue; const t = sts.find((t) => at(t) === n); if (t) t.ls.add(A).add(B); else sts.push({ x: n % (GX + 1), y: (n / (GX + 1)) | 0, ls: new Set([A, B]) }); }
  return { sts, paths, ways, first, X, Y, x0, y0, at };
}
export const metro: Study = {
  id: "metro", dark: true, still: true, name: "Train map", ...CARD,
  says: "Every color is a line, thicker when there is more of it. Where lines meet at a station, their colors touch in the picture.",
  draw(c, m, o) {
    const { w, h } = o, u = w / 1080, g = ground(m, 0.975, 0.008), edge = toLab(...g)[0] < 0.5 ? 0.22 : -0.25, all = lead(m, 12); fill(c, g, w, h);
    const { sts, paths, first, X, Y, x0, y0, at } = plan(m, all, u); type St = Stop;
    let busy = { s: m.pal[0], n: 0 }; for (const { s } of paths) { const n = sts.filter((t) => t.ls.size > 1 && t.ls.has(s.i)).length; if (n > busy.n) busy = { s, n }; }
    const seg: [number, number, number][] = [], run = first.lanes.map((l) => l.pts.map(([x, y]): Pt => [x0 + x, y0 + y])); c.lineCap = c.lineJoin = "round";
    const hubs = new Set(sts.filter((t) => t.ls.size > 1).map(at));
    paths.forEach(({ s, wd }, k) => { const P = run[k], { pts, at: spot } = first.lanes[k];
      // A round corner cuts inside its corner point. A stop there moves onto the curve; under a station the corner stays sharp, so the line runs through the middle.
      const round = P.map((p, i) => { const e = P[i + 1], b = P[i - 1]; if (!e || !b) return 0; const l1 = Math.hypot(p[0] - b[0], p[1] - b[1]), l2 = Math.hypot(e[0] - p[0], e[1] - p[1]), ax = (b[0] - p[0]) / (l1 || 1), ay = (b[1] - p[1]) / (l1 || 1), bx = (e[0] - p[0]) / (l2 || 1), by = (e[1] - p[1]) / (l2 || 1), turn = Math.acos(clamp(-ax * bx - ay * by, -1, 1)), half = Math.tan(turn / 2), n = [...spot].find(([, v]) => v === pts[i])?.[0];
        if (n !== undefined && hubs.has(n)) return 0; const rad = Math.min((half > 0.6 ? 26 : 78) * u, (0.48 * Math.min(l1, l2)) / (half || 1)), l = Math.hypot(ax + bx, ay + by); if (n !== undefined && l > 0.01) { const d = rad * (1 / Math.cos(turn / 2) - 1); spot.set(n, [pts[i][0] + ((ax + bx) / l) * d, pts[i][1] + ((ay + by) / l) * d]); } return rad; });
      for (const [lw, col] of [[wd + 7 * u, dist(s.lab, toLab(...g)) < 0.14 ? css(shade(s.rgb, edge)) : css(g)], [wd, css(s.rgb)]] as const) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); P.forEach((p, i) => { if (!i) c.moveTo(...p); else if (!round[i]) c.lineTo(...p); else c.arcTo(...p, ...P[i + 1], round[i]); }); c.stroke(); }
      P.forEach((p, i) => { const e = P[i + 1]; if (!e) return; const N = Math.ceil(Math.hypot(e[0] - p[0], e[1] - p[1]) / (18 * u)); for (let q = 0; q <= N; q++) seg.push([lerp(p[0], e[0], q / N), lerp(p[1], e[1], q / N), k]); }); });
    stations(c, u, sts.map((t) => ({ hub: t.ls.size > 1, on: paths.flatMap(({ s, wd }, k) => { const p = first.lanes[k].at.get(at(t)); return p && t.ls.has(s.i) ? [{ s, wd, p: [x0 + p[0], y0 + p[1]] as Pt }] : []; }) })), g, edge);
    // One name for each line, as plain type in its own color, at whichever end has room.
    const box: number[][] = []; for (const [k, { s, q }] of paths.entries()) { const t = cap(nm(s)), z = 23 * u, dark = toLab(...g)[0] < 0.5, [sl, sa, sb] = s.lab; c.font = `500 ${z}px 'Schibsted Grotesk'`; const tw = c.measureText(t).width + 8 * u, th = 30 * u; let best = [0, 0], bs = 1e9; const near = (L: number, R: number, T: number, B: number, own: boolean) => { let d = 1e9; for (const v of seg) if ((v[2] === k) === own) d = Math.min(d, Math.hypot(Math.max(L - v[0], v[0] - R, 0), Math.max(T - v[1], v[1] - B, 0))); return d; };
      // A name closer to another line than to its own reads as that line's.
      for (const [e, cost] of [[q[0], 0], [q.at(-1)!, 0], ...q.slice(1, -1).map((v) => [v, 12] as const)] as [St, number][]) for (const [ax, ay] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]]) for (const far of [32, 56]) { const x = X(e.x) + ax * (far * u + tw / 2) - (ay && ax ? ax * 14 * u : 0), y = Y(e.y) + ay * (far * u + th / 2 - (ax ? 10 * u : 0)), L = x - tw / 2, R = x + tw / 2, T = y - th / 2, B = y + th / 2, over = (L < 16 * u || R > w - 16 * u || T < 16 * u || B > h - 172 * u ? 60 : 0) + box.filter((b) => b[0] < R + 8 * u && b[1] > L - 8 * u && b[2] < B + 26 * u && b[3] > T - 26 * u).length * 40 + box.filter((b) => b[0] < R && b[1] > L && b[2] < B && b[3] > T).length * 400 + sts.filter((v) => X(v.x) > L - 24 * u && X(v.x) < R + 24 * u && Y(v.y) > T - 24 * u && Y(v.y) < B + 24 * u).length * 25 + seg.filter((v) => v[0] > L - 10 * u && v[0] < R + 10 * u && v[1] > T - 10 * u && v[1] < B + 10 * u).length * 12 + seg.filter((v) => v[2] !== k && v[0] > L - 34 * u && v[0] < R + 34 * u && v[1] > T - 30 * u && v[1] < B + 30 * u).length * 0.8 + cost + far / 40 + (near(L, R, T, B, true) > near(L, R, T, B, false) ? 14 : 0); if (over < bs) { bs = over; best = [x, y]; } } const [x, y] = best; box.push([x - tw / 2, x + tw / 2, y - th / 2, y + th / 2]); text(c, t, x, y + 8 * u, z, toRgb([dark ? Math.max(sl, 0.78) : Math.min(sl, 0.52), sa, sb]), { align: "center" }); }
    const line = busy.n ? `${cap(nm(busy.s))} is the busiest line, with ${busy.n} place${busy.n === 1 ? "" : "s"} to change.` : "One color, one line. Nowhere to change."; return line;
  },
};

/** Five colors worth remembering, far enough apart to ask about. */
export function targets(m: Model): Swatch[] {
  const o: Swatch[] = []; for (const s of [...m.pal].sort((a, b) => b.share ** 0.5 * (1 + 4 * b.C) - a.share ** 0.5 * (1 + 4 * a.C))) if (o.length < 5 && o.every((q) => dist(q.lab, s.lab) > 0.09)) o.push(s); return o;
}
export const memory: Study = {
  id: "memory", dark: true, still: true, name: "From memory", ...CARD,
  says: "Look for eight seconds, then set the colors from memory. Most people remember them brighter than they were.",
  draw(c, m, { w, h, guess }) {
    const u = w / 1080, T = targets(m), g = ground(m, 0.955), ink = inkOn(g); fill(c, g, w, h);
    const b = inside(m, 48 * u, 48 * u, w - 96 * u, 480 * u), y0 = 590 * u, rh = (h - y0 - 150 * u) / T.length;
    if (guess) c.drawImage(picture(m) as CanvasImageSource, b.x, b.y, b.w, b.h); else { const q = canvas(9, 7), k = ctxOf(q); k.imageSmoothingEnabled = true; k.drawImage(picture(m) as CanvasImageSource, 0, 0, 9, 7); c.imageSmoothingEnabled = true; c.drawImage(q as CanvasImageSource, b.x, b.y, b.w, b.h); }
    T.forEach((s, i) => { const y = y0 + i * rh; c.fillStyle = css(s.rgb); c.fillRect(330 * u, y, 350 * u, rh - 8 * u); c.fillStyle = guess ? css(toRgb(guess[i])) : css(shade(g, -0.07)); c.fillRect(680 * u, y, 352 * u, rh - 8 * u); text(c, cap(nm(s)), 48 * u, y + rh / 2 + 6 * u, 28 * u, ink, { bold: true, max: 260 * u }); if (!guess) text(c, "?", 856 * u, y + rh / 2 + 12 * u, 46 * u, ink, { align: "center", a: 0.4 }); });
    text(c, "Was", 330 * u, y0 - 16 * u, 24 * u, ink, { a: 0.65 }); text(c, "Remembered", 680 * u, y0 - 16 * u, 24 * u, ink, { a: 0.65 });
    let line = `${T.length} colors, eight seconds. How close can you get?`;
    if (guess) { const dl = T.reduce((t, s, i) => t + guess[i][0] - s.L, 0) / T.length, dc = T.reduce((t, s, i) => t + chroma(guess[i]) - s.C, 0) / T.length, d = T.map((s, i) => dist(s.lab, guess[i])), k = d.indexOf(Math.min(...d)); line = `You remembered it ${dc > 0.012 ? "more vivid" : dc < -0.012 ? "duller" : "about as vivid"} and ${dl > 0.02 ? "lighter" : dl < -0.02 ? "darker" : "about as light"}. Closest: ${nm(T[k])}.`; }
    return line;
  },
};
void SQUARE;
