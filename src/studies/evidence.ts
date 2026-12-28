import { clamp, css, dist, inkOn, lerp, mixLab, pigment, shade, toLab, toRgb, type Lab, type RGB } from "../color.ts";
import { families, type Model } from "../analyze.ts";
import { between, fbm, noise, smooth } from "../kit.ts";
import { Paint, vary } from "../paint.ts";
import { chose, at, canvas, cap, CARD, chain, cover, ctxOf, fill, foot, ground, inside, label, nm, pct, picture, pixels, STRIP, SQUARE, text, touching, uv, type Study } from "../study.ts";
import { hueOrder } from "./apart.ts";
import { thrown } from "./places.ts";

export const palette: Study = {
  id: "palette", dark: true, name: "Mixing palette", group: "Paint", ...CARD,
  says: "Paints are dragged together only where those colors touch in the image. A bigger pile is more of the picture.",
  draw(c, m, { w, h, r }) {
    const u = w / 1080, p = new Paint(w, h), order = chain(m).slice(0, 12), n = order.length, tone = r() * 99;
    const pos = new Map<number, [number, number]>();
    const mixes = touching(m).slice(0, 5), spots: [number, number][] = [];
    order.forEach((s, i) => {
      const a = -2.5 + (i / n) * 6.2832 * 0.94 + between(r, -0.05, 0.05), k = 0.86 + between(r, -0.05, 0.03);
      const e = 3.2, ca = Math.cos(a), sa = Math.sin(a), q = 1 / (Math.abs(ca) ** e + Math.abs(sa) ** e) ** (1 / e);
      pos.set(s.i, [w / 2 + ca * q * k * w * 0.46, h * 0.485 + sa * q * k * h * 0.455]);
    });
    // Each mix sits between its own two piles, pulled in from the rim and clear of the others.
    const inn = (p: [number, number], t: number): [number, number] => [lerp(p[0], w / 2, t), lerp(p[1], h * 0.485, t)]; for (const { a, b } of mixes) { const A = pos.get(a.i) ?? [w / 2, h / 2], B = pos.get(b.i) ?? [w / 2, h / 2]; spots.push(inn([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], 0.42)); }
    for (let t = 0; t < 60; t++) for (let i = 0; i < spots.length; i++) for (let j = 0; j < i; j++) { const [p, q] = [spots[i], spots[j]], dx = p[0] - q[0] || 1, dy = p[1] - q[1], d = Math.hypot(dx, dy), k = Math.max(0, 250 * u - d) / d / 4; p[0] += dx * k; p[1] += dy * k; q[0] -= dx * k; q[1] -= dy * k; }
    // Drags: from each pile toward its neighbor, meeting in the middle
    mixes.forEach(({ a, b, v }, i) => {
      const A = pos.get(a.i), B = pos.get(b.i);
      if (!A || !B) return;
      const [mx, my] = spots[i];
      const rad = (52 + 330 * Math.sqrt(v) * 0.35) * u, half = pigment([[a.rgb, 1], [b.rgb, 1]]);
      for (const [P, s] of [[A, a], [B, b]] as const) {
        const dx = mx - P[0], dy = my - P[1], L = Math.hypot(dx, dy);
        p.stroke({ x: P[0] + dx * 0.55, y: P[1] + dy * 0.55, len: L * 0.95, wid: between(r, 26, 46) * u, ang: Math.atan2(dy, dx), rgb: s.rgb, second: half, dry: 0.85, bend: between(r, -0.08, 0.08), thick: 0.6 }, r);
      }
      const ang = r() * 3.1;
      // The brush goes round and round where two paints meet, then wipes out once
      for (let q = 0; q < 13; q++) {
        const t = clamp(0.5 + Math.cos((q / 13) * 6.28 + ang) * 0.5 + between(r, -0.15, 0.15)), z = (q / 13) * 6.28, d = rad * between(r, 0.45, 0.85);
        p.stroke({ x: mx + Math.cos(z) * d, y: my + Math.sin(z) * d * 0.8, len: rad * between(r, 1.2, 1.9), wid: rad * between(r, 0.4, 0.62), ang: z + 1.57 + between(r, -0.3, 0.3), rgb: pigment([[a.rgb, 1 - t], [b.rgb, t]]), second: r() < 0.5 ? b.rgb : a.rgb, dry: 0.4, bend: between(r, 0.06, 0.16), thick: 0.95 }, r);
      }
      for (let q = 0; q < 3; q++) p.stroke({ x: mx + between(r, -0.3, 0.3) * rad, y: my + between(r, -0.3, 0.3) * rad, len: rad * 1.7, wid: rad * 0.6, ang: ang + q, rgb: half, second: q ? a.rgb : b.rgb, dry: 0.3, bend: 0.12, thick: 1.1 }, r);
      p.stroke({ x: mx + Math.cos(ang) * rad * 1.5, y: my + Math.sin(ang) * rad * 1.5, len: rad * 2.4, wid: rad * 0.42, ang, rgb: half, dry: 1, bend: 0.05, thick: 0.5 }, r);
    });
    order.forEach((s) => {
      const [x, y] = pos.get(s.i)!, rad = (26 + 150 * Math.sqrt(s.share)) * u;
      for (let q = 0; q < 3; q++) p.stroke({ x: x + between(r, -1, 1) * rad * 0.7, y: y + between(r, -1, 1) * rad * 0.7, len: rad * 2, wid: rad * 0.8, ang: r() * 6.2, rgb: vary(s.rgb, r), dry: 0.6, thick: 0.8 }, r);
      p.mound(x, y, rad, s.rgb, r, 3.4);
      p.mound(x + between(r, -0.3, 0.3) * rad, y + between(r, -0.3, 0.3) * rad, rad * 0.6, vary(s.rgb, r), r, 3);
    });
    const g = ground(m, 0.86, 0.01);
    p.render(c, (x, y) => { const k = (fbm((x / u) * 0.004 + tone, (y / u) * 0.004, 3) - 0.5) * 16 + (noise(x * 0.9, y * 0.9, 5) - 0.5) * 5; return [g[0] + k, g[1] + k, g[2] + k]; }, 0.55);
    return mixes.length ? `Most mixed: ${nm(mixes[0].a)} and ${nm(mixes[0].b)}. They share ${pct(mixes[0].v)} of all the borders.` : "One color, so nothing to mix.";
  },
};

export const roots: Study = {
  id: "roots", dark: true, name: "Roots", group: "Evidence", ...CARD, own: true,
  opts: [{ id: "dots", name: "Roots", items: [["few", "Few"], ["some", "Some"], ["many", "Many"]] }],
  says: "Colors grouped by family and sized by share, each tied to the places where it sits.",
  draw(c, m, { w, h, r, ...o }) {
    const u = w / 1080, g = ground(m, 0.15, 0.02), much = { few: 0.34, some: 1, many: 2.2 }[chose(o, "dots", "few") as "few"];
    fill(c, g, w, h);
    const b = inside(m, 0, 0, w, h * 0.6), by = h * 0.79, bh = 104 * u, x0 = 48 * u, bw = w - 96 * u;
    b.y = 0;
    { const k = canvas(m.w, m.h); pixels(ctxOf(k), m.w, m.h, (x, y) => mix3(g, m.pal[m.map[y * m.w + x]].rgb, 0.34)); c.imageSmoothingEnabled = false; c.drawImage(k as CanvasImageSource, b.x, b.y, b.w, b.h); c.imageSmoothingEnabled = true; }
    const fam = families(m).map((f) => ({ ...f, items: [...f.items].sort((p, q) => p.x - q.x), x: f.items.reduce((t, s) => t + s.x * s.share, 0) / f.share })).sort((p, q) => p.x - q.x);
    const pts: number[][] = m.pal.map(() => []);
    for (let i = 0; i < 60000; i++) { const k = (r() * m.map.length) | 0, a = pts[m.map[k]]; if (a.length < 400) a.push(k); }
    let x = x0;
    const gap = 8 * u, room = bw - gap * (fam.length - 1), least = 34 * u, free = room - least * m.pal.length;
    let tight = m.pal[0], ts = 9;
    for (const f of fam) {
      const fx = x;
      for (const s of f.items) {
        // Even steps through the places, left to right, so the lines run side by side.
        const sw = least + s.share * free, at = pts[s.i].sort((p, q) => (p % m.w) - (q % m.w)), n = Math.min(at.length, Math.max(4, Math.round(Math.min(90, 14 + s.share * 260) * much))), ps = Array.from({ length: n }, (_, i) => at[(((i + 0.5) / n) * at.length) | 0]);
        const cx = b.x + s.x * b.w, col = s.L < 0.3 ? shade(s.rgb, 0.16) : s.rgb;
        let spread = 0;
        c.lineWidth = 1.5 * u;
        ps.forEach((k, i) => {
          const px = b.x + ((k % m.w) + 0.5) / m.w * b.w, py = b.y + ((k / m.w | 0) + 0.5) / m.h * b.h, sx = x + ((i + 0.5) / ps.length) * sw;
          spread += Math.hypot(px - cx, py - b.y - s.y * b.h) / ps.length / b.w;
          c.strokeStyle = css(col, 0.42);
          c.beginPath(); c.moveTo(sx, by); c.bezierCurveTo(sx, by - h * 0.13, lerp(px, cx, 0.6), Math.max(py, b.h * 0.8) + h * 0.05, px, py); c.stroke();
          c.fillStyle = css(shade(col, 0.05)); c.beginPath(); c.arc(px, py, 4 * u, 0, 7); c.fill();
        });
        if (s.share > 0.004 && spread < ts) { ts = spread; tight = s; }
        c.fillStyle = css(s.rgb); c.fillRect(x, by, sw + 0.6, bh); { const k = inkOn(s.rgb); if (sw > 96 * u) { text(c, s.hex, x + 10 * u, by + 30 * u, 19 * u, k, { bold: true }); text(c, pct(s.share), x + 10 * u, by + 54 * u, 18 * u, k, { a: 0.75 }); } else { c.save(); c.translate(x + sw / 2 + 6.5 * u, by + bh - 10 * u); c.rotate(-Math.PI / 2); text(c, s.hex, 0, 0, 19 * u, k, { bold: true }); c.restore(); } }
        x += sw;
      }
      if (x - fx > 62 * u) { text(c, f.name, fx, by + bh + 28 * u, 21 * u, [240, 240, 238], { a: 0.85 }); text(c, pct(f.share), fx, by + bh + 53 * u, 19 * u, [240, 240, 238], { a: 0.55 }); }
      x += gap;
    }
    const line = `${cap(nm(tight))} sits in the tightest spot: ${pct(tight.share)} of the picture.`;
    foot(c, { w, h } as never, "Roots", line, g);
    return line;
  },
};

const mix3 = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
type Prof = { px: RGB[]; mid: number; fade: number };
/** Color profiles across the real border between two colors, A side first. */
function borders(m: Model, a: number, b: number, want: number, r: () => number): Prof[] {
  const { w, h, map } = m, hit: number[] = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; if (map[i] === a && (map[i + 1] === b || map[i - 1] === b || map[i + w] === b || map[i - w] === b)) hit.push(i); }
  const W = m.px?.w ?? w, k = W / w, R = W * 0.04, N = 48, out: Prof[] = [];
  if (!hit.length) return out;
  for (let q = 0; q < want; q++) {
    const i = hit[(r() * hit.length) | 0], x = i % w, y = (i / w) | 0;
    let nx = 0, ny = 0;
    for (let v = -3; v <= 3; v++) for (let t = -3; t <= 3; t++) { const X = x + t, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const l = map[Y * w + X]; const s = l === b ? 1 : l === a ? -1 : 0; nx += s * t; ny += s * v; }
    const L = Math.hypot(nx, ny);
    if (!L) continue;
    const px = Array.from({ length: N }, (_, j) => { const t = (j / (N - 1) - 0.5) * 2 * R; return at(m, (x + 0.5) * k + (nx / L) * t, (y + 0.5) * k + (ny / L) * t); });
    const A = m.pal[a].lab, B = m.pal[b].lab, ab = dist(A, B), t = px.map((p) => { const l = toLab(...p); return clamp(((l[0] - A[0]) * (B[0] - A[0]) + (l[1] - A[1]) * (B[1] - A[1]) + (l[2] - A[2]) * (B[2] - A[2])) / (ab * ab)); });
    let mid = t.findIndex((v) => v > 0.5); if (mid < 0) mid = N / 2;
    const s0 = t.findLastIndex((v, j) => j <= mid && v < 0.2), s1 = t.findIndex((v, j) => j >= mid && v > 0.8);
    out.push({ px, mid, fade: s0 >= 0 && s1 >= 0 ? s1 - s0 : N * 0.6 });
  }
  return out;
}
/** A walk through touching pairs, so strip k ends in the color strip k+1 starts from. */
function walk(m: Model, n: number) {
  const t = touching(m).filter((p) => dist(p.a.lab, p.b.lab) > 0.12), used = new Set<string>(), o: [number, number][] = [];
  if (!t.length) return o;
  let e = t[0].a.i;
  while (o.length < n) {
    const worth = (p: (typeof t)[0]) => { const to = p.a.i === e ? p.b : p.a; return Math.sqrt(p.v) * dist(p.a.lab, p.b.lab) * (1 + 4 * to.C) * (o.some((q) => q.includes(to.i)) ? 0.3 : 1); }, c = t.filter((p) => (p.a.i === e || p.b.i === e) && !used.has(p.a.i + "," + p.b.i)).sort((p, q) => worth(q) - worth(p))[0] ?? t.find((p) => !used.has(p.a.i + "," + p.b.i));
    if (!c) break;
    used.add(c.a.i + "," + c.b.i);
    const f = c.b.i === e ? c.b.i : c.a.i, g = f === c.a.i ? c.b.i : c.a.i;
    o.push([f, g]); e = g;
  }
  return o;
}

export const handshakes: Study = {
  id: "handshakes", name: "Handshakes", group: "Evidence", ...STRIP,
  says: "What happens where two colors meet. The steps between them are the real in-between colors on that border. A tall set of steps is a soft border, a thin one is hard.",
  opts: [{ id: "n", name: "Strips", items: [["6", "6"], ["4", "4"], ["8", "8"], ["10", "10"]] }],
  strips: (m, o) => clamp(walk(m, +chose(o, "n", "6")).length, 1, 10),
  draw(c, m, { w, h, r, ...o }) {
    const ws = walk(m, +chose(o, "n", "6")), n = Math.max(1, ws.length), sw = w / n, u = h / 2048, K = 7;
    if (!ws.length) { fill(c, m.pal[0].rgb, w, h); return "No two colors here differ enough to have a border."; }
    const meet = ws.map(([a, b]) => {
      const A = m.pal[a].lab, B = m.pal[b].lab, ab = dist(A, B) ** 2, all = borders(m, a, b, 260, r), got = Array.from({ length: K }, () => [0, 0, 0, 0]);
      // Colors that lie between the two are sorted by how far across they are, then averaged.
      for (const p of all) for (const q of p.px) { const l = toLab(...q), t = ((l[0] - A[0]) * (B[0] - A[0]) + (l[1] - A[1]) * (B[1] - A[1]) + (l[2] - A[2]) * (B[2] - A[2])) / ab, off = dist(l, mixLab(A, B, clamp(t))); if (t < 0.08 || t > 0.92 || off > Math.sqrt(ab) * 0.45) continue; const g = got[Math.min(K - 1, (((t - 0.08) / 0.84) * K) | 0)]; l.forEach((v, i) => (g[i] += v)); g[3]++; }
      const fades = all.map((p) => p.fade).sort((p, q) => p - q);
      return { a, b, fade: ((fades[all.length >> 1] ?? 0) / 48) * 0.08, steps: got.map((g, i) => (g[3] > 3 ? toRgb([g[0] / g[3], g[1] / g[3], g[2] / g[3]]) : toRgb(mixLab(A, B, (i + 1) / (K + 1))))) };
    }), top = Math.max(...meet.map((q) => q.fade)) || 1, low = Math.min(...meet.map((q) => q.fade));
    meet.forEach(({ a, b, fade, steps }, k) => {
      // Every second strip is upside down, so a color runs on into the next strip.
      const flip = k % 2 === 1, A = m.pal[flip ? b : a], B = m.pal[flip ? a : b], st = flip ? [...steps].reverse() : steps, tall = h * lerp(0.05, 0.56, top - low < 0.002 ? 0.5 : (fade - low) / (top - low)), y0 = lerp(0.12 * h, h * 0.86 - tall, clamp(A.share / (A.share + B.share))), x0 = Math.round(k * sw), W = Math.round((k + 1) * sw) - x0;
      c.fillStyle = css(A.rgb); c.fillRect(x0, 0, W, h); c.fillStyle = css(B.rgb); c.fillRect(x0, y0 + tall, W, h); st.forEach((q, i) => { const y = Math.round(y0 + (i * tall) / K); c.fillStyle = css(q); c.fillRect(x0, y, W, Math.round(y0 + ((i + 1) * tall) / K) - y); });
      text(c, cap(nm(A)), x0 + 24 * u, 62 * u, 36 * u, inkOn(A.rgb), { bold: true, max: sw - 40 * u }); text(c, cap(nm(B)), x0 + 24 * u, h - 40 * u, 36 * u, inkOn(B.rgb), { bold: true, max: sw - 40 * u });
    });
    const say = (q: (typeof meet)[0]) => `${nm(m.pal[q.a])} into ${nm(m.pal[q.b])}`, by = [...meet].sort((p, q) => q.fade - p.fade);
    return n > 1 ? `Softest meeting: ${say(by[0])}. Hardest: ${say(by.at(-1)!)}.` : `${cap(say(by[0]))}, one border.`;
  },
};

type Spot = { x: number; y: number; c: Lab; s: Lab };
/** Two flat spots of equal color on unlike surroundings, already in the picture. */
export function twins(m: Model) {
  const G = 96, gh = Math.max(4, Math.round((G * m.h) / m.w)), W = m.px?.w ?? m.w, H = m.px?.h ?? m.h, cell: { l: Lab; v: number }[] = [];
  for (let y = 0; y < gh; y++) for (let x = 0; x < G; x++) {
    let s: Lab = [0, 0, 0], q = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const l = toLab(...at(m, ((x + (i + 0.5) / 4) / G) * W, ((y + (j + 0.5) / 4) / gh) * H)); s = [s[0] + l[0] / 16, s[1] + l[1] / 16, s[2] + l[2] / 16]; q += (l[0] * l[0]) / 16; }
    cell.push({ l: s, v: Math.sqrt(Math.max(0, q - s[0] * s[0])) });
  }
  const sp: Spot[] = [];
  for (let y = 5; y < gh - 5; y++) for (let x = 5; x < G - 5; x++) {
    const p = cell[y * G + x];
    if (p.v > 0.03) continue;
    const s: Lab = [0, 0, 0];
    let n = 0;
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const d = Math.hypot(i, j); if (d < 2.4 || d > 5.4) continue; const l = cell[(y + j) * G + x + i].l; s[0] += l[0]; s[1] += l[1]; s[2] += l[2]; n++; }
    sp.push({ x: (x + 0.5) / G, y: (y + 0.5) / gh, c: p.l, s: [s[0] / n, s[1] / n, s[2] / n] });
  }
  const bk = new Map<string, Spot[]>();
  for (const s of sp) { const k = s.c.map((v) => Math.round(v / 0.018)).join(); (bk.get(k) ?? bk.set(k, []).get(k)!).push(s); }
  let best: { a: Spot; b: Spot; d: number } | undefined;
  for (const g of bk.values()) for (let i = 0; i < Math.min(g.length, 260); i++) for (let j = i + 1; j < Math.min(g.length, 260); j++) {
    const a = g[i], b = g[j];
    if (Math.hypot(a.x - b.x, ((a.y - b.y) * m.h) / m.w) < 0.16) continue;
    // Surrounds must push the two apart, in lightness above all
    const d = Math.abs(a.s[0] - b.s[0]) * 1.6 + Math.hypot(a.s[1] - b.s[1], a.s[2] - b.s[2]);
    if (!best || d > best.d) best = { a, b, d };
  }
  return best;
}

export const same: Study = {
  id: "same", dark: true, still: true, name: "Same color, two places", group: "Evidence", ...CARD,
  says: "Two spots in your picture that look different and are the same. The bar proves it.",
  draw(c, m, { w, h }) {
    const u = w / 1080, g = ground(m, 0.955), t = twins(m);
    fill(c, g, w, h);
    const b = inside(m, 0, 0, w, h * 0.68); b.y = 0;
    c.drawImage(picture(m) as CanvasImageSource, b.x, b.y, b.w, b.h);
    if (!t || t.d < 0.1) { const s = "No strong pair in this one. Its colors keep the same company everywhere."; foot(c, { w, h } as never, "Same color, two places", s, g); return s; }
    const col = toRgb(mixLab(t.a.c, t.b.c, 0.5)), [A, B] = t.a.x < t.b.x ? [t.a, t.b] : [t.b, t.a], R = 25 * u;
    const by = b.h + 70 * u, bh = 96 * u;
    for (const [s, X] of [[A, 300 * u], [B, w - 300 * u]] as const) {
      const x = b.x + s.x * b.w, y = b.y + s.y * b.h;
      c.strokeStyle = css(col); c.lineWidth = 9 * u; c.lineCap = "butt";
      c.beginPath(); c.moveTo(x, y + R); c.lineTo(x, b.h + 28 * u); c.lineTo(X, b.h + 28 * u); c.lineTo(X, by + 2); c.stroke();
      c.fillStyle = css(col); c.beginPath(); c.arc(x, y, R, 0, 7); c.fill();
      c.lineWidth = 3 * u; c.strokeStyle = "#fff"; c.beginPath(); c.arc(x, y, R + 4 * u, 0, 7); c.stroke();
      c.lineWidth = 1.5 * u; c.strokeStyle = "rgba(0,0,0,.6)"; c.beginPath(); c.arc(x, y, R + 7 * u, 0, 7); c.stroke();
    }
    c.fillStyle = css(col); c.fillRect(48 * u, by, w - 96 * u, bh);
    // The same two spots again, each cut out with its own surround
    const s = 170 * u, y = by + bh + 26 * u, P = picture(m), q = 0.13 * P.width;
    [A, B].forEach((p, i) => { const x = i ? w - 48 * u - s * 2.55 : 48 * u; c.drawImage(P as CanvasImageSource, clamp(p.x * P.width - q * 0.64, 0, P.width - q * 1.28), clamp(p.y * P.height - q / 4, 0, P.height - q / 2), q * 1.28, q / 2, x, y, s * 2.55, s); });
    const line = `Both dots are ${toHex(col)}. One sits on ${t.a.s[0] > t.b.s[0] ? "a light" : "a dark"} surround, the other does not.`;
    foot(c, { w, h } as never, "Same color, two places", `Both dots are ${toHex(col)}, and so is the bar between them.`, g);
    return line;
  },
};
const toHex = (c: RGB) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

/** How hard each color pulls against its surroundings, near and far. */
export function pulls(m: Model) {
  const G = 72, gh = Math.max(3, Math.round((G * m.h) / m.w)), cell = Array.from({ length: G * gh }, (_, i) => m.pal[label(m, ((i % G) + 0.5) / G, ((i / G | 0) + 0.5) / gh)]);
  const p = m.pal.map(() => 0);
  const blur = (R: number) => cell.map((_, i) => { const x = i % G, y = (i / G) | 0, s: Lab = [0, 0, 0]; let n = 0; for (let j = -R; j <= R; j += Math.ceil(R / 4)) for (let k = -R; k <= R; k += Math.ceil(R / 4)) { const X = x + k, Y = y + j; if (X < 0 || Y < 0 || X >= G || Y >= gh) continue; const l = cell[Y * G + X].lab; s[0] += l[0]; s[1] += l[1]; s[2] += l[2]; n++; } return n ? (s.map((v) => v / n) as Lab) : cell[i].lab; });
  for (const s of [blur(4), blur(13)]) cell.forEach((q, i) => { p[q.i] += (Math.abs(q.lab[0] - s[i][0]) + 1.5 * Math.hypot(q.lab[1] - s[i][1], q.lab[2] - s[i][2])) ** 1.5; });
  const t = p.reduce((a, b) => a + b, 0) || 1;
  return p.map((v) => v / t);
}

export const loud: Study = {
  id: "loud", dark: true, still: true, name: "Loud for its size", group: "Evidence", ...CARD,
  says: "Left: how much of the picture each color covers. Right: how hard it pulls against its surroundings.",
  draw(c, m, { w, h }) {
    const u = w / 1080, g = ground(m, 0.965), P = pulls(m), o = [...m.pal].sort((a, b) => b.L - a.L), y0 = 110 * u, H = h - 270 * u, xl = 48 * u, xr = w - 48 * u, cw = 150 * u;
    fill(c, g, w, h);
    const ink = inkOn(g);
    text(c, "Covers", xl, 74 * u, 30 * u, ink, { bold: true }); text(c, "Pulls", xr, 74 * u, 30 * u, ink, { bold: true, align: "right" });
    let a = y0, b = y0;
    const up = [...m.pal].sort((p, q) => P[q.i] - q.share - (P[p.i] - p.share)), lab = new Set([up[0].i, up[1]?.i, up.at(-1)!.i]);
    for (const s of o) {
      const ha = s.share * H, hb = P[s.i] * H, x1 = xl + cw, x2 = xr - cw;
      const G = c.createLinearGradient(x1, 0, x2, 0); G.addColorStop(0, css(s.rgb, 0.94)); G.addColorStop(1, css(s.rgb, 0.94));
      c.fillStyle = G; c.beginPath(); c.moveTo(xl, a); c.lineTo(x1, a); c.bezierCurveTo(w / 2, a, w / 2, b, x2, b); c.lineTo(xr, b); c.lineTo(xr, b + hb); c.lineTo(x2, b + hb); c.bezierCurveTo(w / 2, b + hb, w / 2, a + ha, x1, a + ha); c.lineTo(xl, a + ha); c.fill();
      const it = inkOn(s.rgb);
      if (lab.has(s.i)) {
        if (ha > 24 * u) text(c, pct(s.share), xl + 14 * u, a + ha / 2 + 9 * u, 25 * u, it, { bold: true });
        if (hb > 24 * u) text(c, pct(P[s.i]), xr - 14 * u, b + hb / 2 + 9 * u, 25 * u, it, { bold: true, align: "right" });
      }
      a += ha; b += hb;
    }
    const t = up[0], gain = P[t.i] - t.share;
    const line = gain < 0.03 ? "Nothing shouts here. Every color pulls about as hard as its size." : `${cap(nm(t))}: ${pct(t.share)} of the picture, ${pct(P[t.i])} of the pull.`;
    foot(c, { w, h } as never, "Loud for its size", line + " Pull is an estimate.", g);
    return line;
  },
};

export const terrain: Study = {
  id: "terrain", dark: true, still: true, name: "Stacked paper", group: "Made things", ...CARD,
  says: "The largest color is the bottom sheet. Every rarer color is cut out and laid one sheet higher, so the rarest sits on top.",
  draw(c, m, { w, h }) {
    const u = w / 1080, G = clamp(Math.round((480 * m.w) / m.h), 16, 270), gh = Math.max(4, Math.round((G * m.h) / m.w)), bg = ground(m, 0.93, 0.02), n = m.pal.length; fill(c, bg, w, h);
    // Each place takes the commonest color around it, so the sheets have clean edges.
    let lbl = Uint8Array.from({ length: G * gh }, (_, i) => label(m, ((i % G) + 0.5) / G, ((i / G | 0) + 0.5) / gh));
    for (let t = 0; t < 2; t++) { const q = lbl; lbl = q.map((_, i) => { const x = i % G, y = (i / G) | 0, v = new Uint8Array(n); let b = q[i]; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const X = x + k, Y = y + j; if (X < 0 || Y < 0 || X >= G || Y >= gh) continue; const e = q[Y * G + X]; if (++v[e] > v[b]) b = e; } return b; }); }
    const Z = Math.min(140, 12 * n) * u, H = Float32Array.from(lbl, (v) => (v + 1) / n), mx = 56 * u, cw = (w - 2 * mx) / G, dy = Math.min((h - 300 * u - Z) / gh, cw), top = Z + 30 * u + (h - 300 * u - Z - gh * dy) / 2, lift = Z / n / cw;
    for (let y = 0; y < gh; y++) for (let x = 0; x < G; x++) {
      const i = y * G + x, z = H[i], sx = mx + x * cw, sy = top + y * dy - z * Z, rgb = m.pal[lbl[i]].rgb, zf = y + 1 < gh ? H[i + G] : 0; let sh = 0;
      // Light comes from the upper left; a sheet darkens what lies just below and right of its edge.
      for (let k = 1; k < 22 && !sh; k++) { const X = x - k, Y = Math.round(y - k * 0.6); if (X < 0 || Y < 0) break; const up = (H[Y * G + X] - z) * n * lift; if (up > k * 0.9) sh = 1 - k / (up / 0.9 + 1); }
      c.fillStyle = css(sh ? shade(rgb, -0.03 - 0.09 * sh) : rgb); c.fillRect(sx, sy, cw + 0.7, dy + 0.9);
      if (zf < z) { const d = (z - zf) * Z; c.fillStyle = css(shade(rgb, -0.13)); c.fillRect(sx, sy + dy, cw + 0.7, d + 1); c.fillStyle = css(shade(rgb, 0.09)); c.fillRect(sx, sy + dy - 0.8 * u, cw + 0.7, 1.8 * u); }
    }
    const a = m.pal[0], z = m.pal[n - 1], line = n < 2 ? "One color, one sheet." : `${n} sheets. ${cap(nm(a))} is at the bottom with ${pct(a.share)}, ${nm(z)} on top with ${pct(z.share)}.`;
    { const kw = (w - 2 * mx) / n, ink = inkOn(bg); m.pal.forEach((s, i) => { const x = mx + i * kw, y = h - 178 * u - i * 3 * u; c.fillStyle = css(shade(s.rgb, -0.13)); c.fillRect(x, y, kw, h - 142 * u - y); c.fillStyle = css(s.rgb); c.fillRect(x, y, kw, 22 * u); }); text(c, "Bottom sheet", mx, h - 226 * u, 20 * u, ink, { a: 0.7 }); if (n > 1) text(c, "Top sheet", w - mx, h - 226 * u, 20 * u, ink, { a: 0.7, align: "right" }); }
    foot(c, { w, h } as never, "Stacked paper", line, bg); return line;
  },
};

export const cores: Study = {
  id: "cores", dark: true, name: "Drill cores", group: "Places", ...STRIP,
  says: "Straight down through the picture at eight points: what lies over what, and how thick.",
  strips: () => 8,
  draw(c, m, { w, h, r }) {
    const n = 8, sw = w / n, u = h / 2048, g = ground(m, 0.16, 0.02);
    fill(c, g, w, h);
    let most = 0;
    for (let k = 0; k < n; k++) {
      const X = (k + 0.5) / n, rows = 400, seq: { c: number; n: number }[] = [];
      for (let y = 0; y < rows; y++) {
        const cnt = new Map<number, number>();
        for (let q = -3; q <= 3; q++) { const l = label(m, X + q * 0.0035, (y + 0.5) / rows); cnt.set(l, (cnt.get(l) ?? 0) + 1); }
        const l = [...cnt].sort((a, b) => b[1] - a[1])[0][0];
        if (seq.at(-1)?.c === l) seq.at(-1)!.n++; else seq.push({ c: l, n: 1 });
      }
      const run: typeof seq = [];
      for (const s of seq) { if (s.n < 4 && run.length) run.at(-1)!.n += s.n; else if (run.at(-1)?.c === s.c) run.at(-1)!.n += s.n; else run.push({ ...s }); }
      most = Math.max(most, run.length);
      const cx = Math.round((k + 0.5) * sw), R = sw * 0.36, y0 = 130 * u, H = h - 320 * u, W = Math.round(R * 2), cv = canvas(W, H + R * 0.5), s0 = (r() * 999) | 0;
      const edges: number[] = [0]; for (const s of run) edges.push(edges.at(-1)! + s.n / rows);
      pixels(ctxOf(cv), W, Math.round(H + R * 0.5), (x, y) => {
        const t = (x - R) / R, arc = Math.sqrt(Math.max(0, 1 - t * t)) * R * 0.3;
        const v = (y - arc) / H;
        if (v < 0 || v > 1) return g;
        const wob = (fbm(x * 0.03 / u, y * 0.012 / u, s0, 3) - 0.5) * 0.012, vv = clamp(v + wob);
        let i = 0; while (i < run.length - 1 && edges[i + 1] < vv) i++;
        const s = m.pal[run[i].c], sp = noise(x * (0.12 + s.soft * 0.2) / u, y * (0.2 + s.soft * 0.2) / u, s0 + i) - 0.5, gr = noise(x * 1.1, y * 1.1, s0) - 0.5;
        const shd = 0.5 + 0.62 * Math.sqrt(Math.max(0, 1 - (t * 0.95 + 0.22) ** 2)) + (t > -0.62 && t < -0.42 ? 0.05 : 0), e = Math.min(vv - edges[i], edges[i + 1] - vv) < 0.0009 ? 0.82 : 1;
        const f = shd * e * (1 + sp * (0.1 + s.soft * 0.35) + gr * 0.09);
        return [clamp(s.rgb[0] * f, 0, 255), clamp(s.rgb[1] * f, 0, 255), clamp(s.rgb[2] * f, 0, 255)];
      });
      c.drawImage(cv as CanvasImageSource, cx - R, y0);
      c.fillStyle = css(shade(m.pal[run[0].c].rgb, 0.06)); c.beginPath(); c.ellipse(cx, y0, R, R * 0.3, 0, 0, 7); c.fill();
      text(c, `${Math.round(X * 100)}% across`, cx, h - 92 * u, 30 * u, [240, 240, 238], { bold: true, align: "center" });
      text(c, `${run.length} layer${run.length > 1 ? "s" : ""}`, cx, h - 56 * u, 24 * u, [240, 240, 238], { a: 0.6, align: "center" });
    }
    return `Up to ${most} layers of color, from the top of the picture to the bottom.`;
  },
};

type Lamp = { name: string; rgb: RGB; narrow: number; dim: number };
const LAMPS: Lamp[] = [
  { name: "Noon", rgb: [1, 1, 1], narrow: 0, dim: 1 }, { name: "Shade", rgb: [0.78, 0.94, 1.25], narrow: 0, dim: 0.85 },
  { name: "Candle", rgb: [1.5, 0.86, 0.34], narrow: 0.1, dim: 0.8 }, { name: "Street lamp", rgb: [1.65, 0.92, 0.12], narrow: 0.93, dim: 0.8 },
  { name: "Darkroom", rgb: [1.9, 0.12, 0.08], narrow: 0.88, dim: 0.75 }, { name: "Green neon", rgb: [0.25, 1.4, 0.6], narrow: 0.6, dim: 0.8 },
  { name: "Moon", rgb: [0.55, 0.75, 1.35], narrow: 0.72, dim: 0.42 }, { name: "Screen", rgb: [0.72, 0.92, 1.6], narrow: 0.2, dim: 0.7 },
];
const lit = (p: RGB, l: Lamp): RGB => { const y = 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]; return [0, 1, 2].map((i) => Math.min(255, lerp(p[i], y, l.narrow) * l.rgb[i] * l.dim)) as RGB; };

export const lamps: Study = {
  id: "lamps", still: true, name: "Eight lamps", group: "Your eye", ...STRIP,
  says: "One picture under eight lights. Under some, several of its colors become one.",
  strips: () => 8,
  draw(c, m, { w, h }) {
    const n = 8, sw = w / n, u = h / 2048, ph = h - 300 * u, W = m.px?.w ?? m.w, H = m.px?.h ?? m.h, k = Math.max(w / W, ph / H), ox = (W - w / k) / 2, oy = (H - ph / k) / 2;
    let few = { n: 99, t: "" };
    LAMPS.forEach((l, i) => {
      const x0 = Math.round(i * sw), x1 = Math.round((i + 1) * sw);
      pixels(c, x1 - x0, ph, (x, y) => {
        const p = lit(at(m, ox + (x0 + x) / k, oy + y / k), l), gl = i ? Math.exp(-(((x - sw / 2) / (sw * 0.55)) ** 2) - (y / (h * 0.2)) ** 2) * 0.5 : 0, f = i ? 1 - 0.3 * smooth(0.3, 1, y / ph) : 1;
        return [Math.min(255, p[0] * f + l.rgb[0] * 90 * gl), Math.min(255, p[1] * f + l.rgb[1] * 90 * gl), Math.min(255, p[2] * f + l.rgb[2] * 90 * gl)];
      }, x0, 0);
      const left: { lab: Lab; s: number }[] = [];
      for (const s of m.pal) { const q = toLab(...lit(s.rgb, l)), e = left.find((z) => dist(z.lab, q) < 0.045); if (e) e.s += s.share; else left.push({ lab: q, s: s.share }); }
      if (left.length < few.n) few = { n: left.length, t: l.name.toLowerCase() };
      left.sort((a, b) => b.lab[0] - a.lab[0]);
      const bh = (h - ph) / left.length;
      left.forEach((q, j) => { c.fillStyle = css(toRgb(q.lab)); c.fillRect(x0, ph + j * bh, x1 - x0, bh + 1); });
      const a = lit([255, 255, 255], l);
      text(c, l.name, x0 + 24 * u, 64 * u, 38 * u, i ? "#fff" : inkOn(uv(m, 0.06, 0.05)), { bold: true });
      const li = inkOn(toRgb(left.at(-1)!.lab));
      text(c, `${left.length} color${left.length > 1 ? "s" : ""} left`, x0 + 24 * u, h - 26 * u, 24 * u, li, { a: 0.9 });
      void a;
    });
    return `${m.pal.length} colors at noon, ${few.n} under a ${few.t}. Simulated from RGB.`;
  },
};

type Node = { rgb: RGB; lab: Lab; s: number; kids?: [Node, Node]; cost: number; x: number; y: number };
export const oneColor: Study = {
  id: "one", dark: true, still: true, name: "Down to one color", group: "Paint", ...CARD,
  says: "The closest colors join first. The last join is the color that never fit in.",
  draw(c, m, { w, h }) {
    const u = w / 760, g = ground(m, 0.955);
    fill(c, g, w, h);
    let ns: Node[] = m.pal.map((s) => ({ rgb: s.rgb, lab: s.lab, s: s.share, cost: 0, x: 0, y: 0 }));
    const joins: Node[] = [];
    while (ns.length > 1) {
      let b = [0, 1], bc = 1e9;
      for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) { const q = ((ns[i].s * ns[j].s) / (ns[i].s + ns[j].s)) ** 0.4 * dist(ns[i].lab, ns[j].lab); if (q < bc) { bc = q; b = [i, j]; } }
      const [p, q] = [ns[b[0]], ns[b[1]]], rgb = pigment([[p.rgb, p.s], [q.rgb, q.s]]), z: Node = { rgb, lab: toLab(...rgb), s: p.s + q.s, kids: [p, q], cost: bc, x: 0, y: 0 };
      ns = ns.filter((_, i) => !b.includes(i)); ns.push(z); joins.push(z);
    }
    const root = ns[0], mg = 34 * u, W = w - mg * 2 - 30 * u, y0 = 150 * u, y1 = h - 190 * u;
    joins.forEach((j, i) => (j.y = y0 + 130 * u + ((y1 - y0 - 200 * u) * (i + 0.6)) / joins.length));
    const min = 5 * u, wide = (n: Node) => { const l: number[] = []; const f = (q: Node): void => { if (q.kids) q.kids.forEach(f); else l.push(Math.max(min, q.s * W * 0.78)); }; f(n); return l.reduce((a, b) => a + b, 0); };
    let cur = mg; const leaves: Node[] = [], cnt = (n: Node): number => (n.kids ? cnt(n.kids[0]) + cnt(n.kids[1]) : 1), tw = wide(root), gap = cnt(root) > 1 ? (W - tw) / (cnt(root) - 1) : 0;
    const place = (n: Node) => { if (n.kids) { place(n.kids[0]); place(n.kids[1]); n.x = (n.kids[0].x * n.kids[0].s + n.kids[1].x * n.kids[1].s) / n.s; } else { const q = wide(n); n.x = cur + q / 2; n.y = y0; cur += q + gap; leaves.push(n); } };
    place(root); root.x = w / 2;
    const ribbon = (n: Node, tx: number, ty: number, tint: RGB, off: number, end = wide(n)) => {
      const a = wide(n) / 2 + 0.6, b = end / 2 + 0.6, X = tx + off, my = (n.y + ty) / 2, G = c.createLinearGradient(0, n.y, 0, ty); G.addColorStop(0, css(n.rgb)); G.addColorStop(0.55, css(n.rgb)); G.addColorStop(1, css(tint)); c.fillStyle = G;
      c.beginPath(); c.moveTo(n.x - a, n.y); c.bezierCurveTo(n.x - a, my, X - b, my, X - b, ty + 1); c.lineTo(X + b, ty + 1); c.bezierCurveTo(X + b, my, n.x + a, my, n.x + a, n.y); c.fill();
    };
    const down = (n: Node, tx: number, ty: number, tint: RGB, off: number) => { ribbon(n, tx, ty, tint, off); if (n.kids) { const a = wide(n.kids[0]), b = wide(n.kids[1]); down(n.kids[0], n.x, n.y, n.rgb, -b / 2); down(n.kids[1], n.x, n.y, n.rgb, a / 2); } };
    if (root.kids) { const a = wide(root.kids[0]), b = wide(root.kids[1]); down(root.kids[0], root.x, root.y, root.rgb, -b / 2); down(root.kids[1], root.x, root.y, root.rgb, a / 2); } ribbon(root, w / 2, y1, root.rgb, 0, w);
    c.fillStyle = css(root.rgb); c.fillRect(0, y1, w, h);
    leaves.forEach((n, i) => { const s = m.pal.find((q) => q.rgb === n.rgb)!, W2 = wide(n); c.save(); c.translate(n.x + 5 * u, y0 - 12 * u); c.rotate(-Math.PI / 3.2); text(c, cap(s.name), 0, 0, 17 * u, inkOn(g), { bold: W2 > 24 * u, max: 150 * u }); c.restore(); void i; });
    const lone = root.kids?.slice().sort((a, b) => a.s - b.s)[0];
    const line = lone ? `${lone.kids ? `The last two groups were ${pct(root.kids!.find((q) => q !== lone)!.s)} and ${pct(lone.s)}` : `${cap(nm(m.pal.find((q) => q.rgb === lone.rgb)!))} held out longest, at ${pct(lone.s)}`}. All together they mix to ${toHex(root.rgb)}.` : "One color from the start.", ik = inkOn(root.rgb); text(c, "Down to one color", mg, h - 74 * u, 25 * u, ik, { bold: true }); text(c, line, mg, h - 44 * u, 17 * u, ik, { a: 0.75, max: W }); return line;
  },
};

export const takeaway: Study = {
  id: "takeaway", still: true, name: "Take one away", group: "Evidence", ...STRIP,
  says: "Each strip loses one color and its neighbors grow into the gap. You see what that color was doing.",
  strips: (m) => clamp(m.pal.length, 1, 10),
  draw(c, m, { w, h }) {
    const list = [...m.pal].sort((a, b) => a.C * a.share ** 0.3 - b.C * b.share ** 0.3).slice(-10), n = list.length, sw = w / n, u = h / 2048;
    const W = m.px?.w ?? m.w, H = m.px?.h ?? m.h, k = Math.max(w / W, h / H), ox = (W - w / k) / 2, oy = (H - h / k) / 2;
    list.forEach((gone, i) => {
      // Nearest surviving color, grown from the edges
      const { w: mw, h: mh, map } = m, near = new Int32Array(map.length).fill(-1), q: number[] = [];
      map.forEach((l, j) => { if (l !== gone.i) { near[j] = l; q.push(j); } });
      for (let a = 0; a < q.length; a++) { const j = q[a], x = j % mw; for (const t of [x ? j - 1 : -1, x < mw - 1 ? j + 1 : -1, j - mw, j + mw]) if (t >= 0 && t < near.length && near[t] < 0) { near[t] = near[j]; q.push(t); } }
      const x0 = Math.round(i * sw), x1 = Math.round((i + 1) * sw);
      pixels(c, x1 - x0, h, (x, y) => {
        const X = ox + (x0 + x) / k, Y = oy + y / k, jx = (fbm(X * 0.05, Y * 0.05, 4, 2) - 0.5) * W * 0.05 + (noise(X * 0.4, Y * 0.4, 2) - 0.5) * W * 0.012, n2 = clamp((((Y + jx * 0.4) / H) * mh) | 0, 0, mh - 1) * mw + clamp((((X + jx) / W) * mw) | 0, 0, mw - 1), j = clamp((Y / H * mh) | 0, 0, mh - 1) * mw + clamp((X / W * mw) | 0, 0, mw - 1), p = at(m, X, Y);
        if (map[j] !== gone.i || near[j] < 0) return p;
        const s = m.pal[near[n2] < 0 ? near[j] : near[n2]].rgb, g = gone.rgb; // keep the brushwork, change the paint
        return [clamp(s[0] + (p[0] - g[0]) * 0.55, 0, 255), clamp(s[1] + (p[1] - g[1]) * 0.55, 0, 255), clamp(s[2] + (p[2] - g[2]) * 0.55, 0, 255)];
      }, x0, 0);
      c.fillStyle = css(gone.rgb); c.fillRect(x0, h - 150 * u, x1 - x0, 150 * u);
      const it = inkOn(gone.rgb);
      text(c, "No " + nm(gone), x0 + 24 * u, h - 82 * u, 34 * u, it, { bold: true, max: sw - 44 * u }); text(c, `was ${pct(gone.share)}`, x0 + 24 * u, h - 44 * u, 24 * u, it, { a: 0.75 });
    });
    return `${list.length} versions of one picture, each missing one color.`;
  },
};

/** The picture as level layers: 7 slices from the bottom up, each sorted by color, so one color settles into one band. */
function pour(m: Model, N: number) {
  const seq: number[] = []; let last = -1;
  for (let k = 0; k < 7; k++) {
    const y1 = Math.floor(m.h * (1 - k / 7)), y0 = Math.floor(m.h * (1 - (k + 1) / 7)), n = new Array(m.pal.length).fill(0); let all = 0;
    for (let y = y0; y < y1; y++) for (let x = 0; x < m.w; x++) { n[m.map[y * m.w + x]]++; all++; }
    const o = n.map((v, i) => ({ v, i })).filter((e) => e.v).sort((a, b) => +(b.i === last) - +(a.i === last) || m.pal[b.i].y - m.pal[a.i].y); let t = 0, done = seq.length, want = Math.round(((k + 1) * N) / 7) - done;
    for (const e of o) { t += e.v; while (seq.length - done < Math.round((t / all) * want)) seq.push(e.i); } if (o.length) last = o.at(-1)!.i;
  }
  return seq;
}
/** Glass shapes as [height from the top, half width]. */
const GLASS: Record<string, [number, number][]> = {
  jar: [[0, 0.8], [0.06, 0.8], [0.14, 1], [0.9, 1], [0.97, 0.95], [1, 0.84]],
  bottle: [[0, 0.21], [0.26, 0.21], [0.4, 0.52], [0.5, 0.7], [0.94, 0.7], [1, 0.6]],
  vase: [[0, 0.66], [0.1, 0.48], [0.24, 0.5], [0.5, 0.92], [0.66, 1], [0.86, 0.8], [1, 0.5]],
  tumbler: [[0, 0.86], [0.5, 0.77], [0.97, 0.68], [1, 0.62]],
  bowl: [[0, 1.04], [0.35, 0.98], [0.7, 0.76], [0.93, 0.42], [1, 0.34]],
};
export const jar: Study = {
  id: "jar", dark: true, name: "Poured out", group: "Made things", ...SQUARE,
  says: "Every pixel as sand, poured from the bottom of the picture up. Each layer holds as much sand as there is of that color at that height.",
  opts: [{ id: "by", name: "Poured", items: [["lie", "As it lies"], ["color", "By color"], ["light", "Dark to light"], ["size", "By amount"]] }, { id: "in", name: "Into", items: [["jar", "Jar"], ["bottle", "Bottle"], ["vase", "Vase"], ["tumbler", "Tumbler"], ["bowl", "Bowl"]] }],
  draw(c, m, o) {
    const { w, h, r, seed } = o, u = w / 1080, bg = ground(m, 0.93, 0.014), ink = inkOn(bg), how = chose(o, "by", "lie"), G = GLASS[chose(o, "in", "jar")], jw = 560 * u, bowl = G === GLASS.bowl, jh = (bowl ? 560 : 800) * u, x0 = 150 * u, y0 = (bowl ? 250 : 80) * u, mid = x0 + jw / 2, cell = 3 * u, gw = Math.round((jw * 1.05) / cell), gh = Math.round(jh / cell), half = (t: number) => (thrown(G, clamp(t)) * jw) / 2, N = 1200;
    const seq = how === "lie" ? pour(m, N) : (() => { const l = how === "color" ? hueOrder(m.pal) : how === "light" ? [...m.pal].sort((a, b) => a.L - b.L) : m.pal, q: number[] = []; let t = 0; for (const s of l) { t += s.share; while (q.length < Math.round(t * N)) q.push(s.i); } return q; })();
    // A wide row holds more sand, so the layers are as thick as the glass is narrow.
    const top = Math.round(gh * 0.93), sum = [0]; for (let k = 0; k < top; k++) sum.push(sum[k] + half(1 - (k + 0.5) / gh)); const upTo = (k: number) => sum[clamp(Math.round(k), 0, top)] / sum[top], wave = (x: number, k: number) => (fbm(x * 0.013 + k * 0.004, k * 0.012, seed % 99, 2) - 0.5) * gh * 0.09;
    const glass = (d = 0) => { c.beginPath(); for (const e of [-1, 1]) for (let i = 0; i <= 80; i++) { const t = e < 0 ? i / 80 : 1 - i / 80; c.lineTo(mid + e * (half(t) + d), y0 + t * jh + (t === 1 ? d : 0)); } };
    fill(c, bg, w, h);
    c.save(); glass(); c.clip(); c.fillStyle = "rgba(255,255,255,.45)"; c.fillRect(0, 0, w, h);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const X = mid + (x - gw / 2) * cell; if (Math.abs(X + cell / 2 - mid) > half((y + 0.5) / gh) + cell) continue; const k = gh - 1 - y; if (k - wave(x, top) > top - 1) continue; const q = k - wave(x, k) + (r() + r() - 1) * 2.2, l = seq[clamp((upTo(q) * seq.length) | 0, 0, seq.length - 1)]; c.fillStyle = css(shade(m.pal[l].rgb, (r() - 0.5) * 0.05)); c.fillRect(X, y0 + y * cell, cell + 0.5, cell + 0.5); }
    c.restore(); c.strokeStyle = css(ink, 0.3); c.lineWidth = 5 * u; c.lineJoin = "round"; glass(3 * u); c.stroke(); c.lineWidth = 14 * u; c.lineCap = "round"; c.beginPath(); c.moveTo(mid - half(0) - 8 * u, y0 - 6 * u); c.lineTo(mid + half(0) + 8 * u, y0 - 6 * u); c.stroke();
    // Name the thickest layer of each color, and keep the names apart. The amount is for all of its layers.
    const runs: { i: number; a: number; n: number }[] = []; seq.forEach((v, k) => { const e = runs.at(-1); if (e && e.i === v) e.n++; else runs.push({ i: v, a: k, n: 1 }); });
    const level = (s: number) => { let k = 0; while (k < top && sum[k + 1] / sum[top] < s / seq.length) k++; return k; }, tags = m.pal.map((s) => runs.filter((q) => q.i === s.i).sort((a, b) => b.n - a.n)[0]).filter((q) => q && q.n > N * (how === "lie" ? 0.018 : 0.004)).sort((a, b) => b.a - a.a).map((q) => { const k = level(q.a + q.n / 2), e = Math.round(gw / 2 + half(1 - k / gh) / cell) - 1, y = clamp(y0 + jh - (k + wave(e, k)) * cell, y0 + 8 * u, y0 + jh - 6 * u); return { s: m.pal[q.i], n: runs.filter((v) => v.i === q.i && v.n > N * 0.004).length, y, t: y }; }), H = Math.min(48 * u, (790 * u) / Math.max(1, tags.length));
    tags.forEach((t, i) => { if (i) t.t = Math.max(t.t, tags[i - 1].t + H); }); for (let i = tags.length - 1, lim = 872 * u; i >= 0; i--) { tags[i].t = Math.min(tags[i].t, lim); lim = tags[i].t - H; }
    for (const t of tags) { const X = x0 + jw, e = mid + half((t.y - y0) / jh); c.strokeStyle = css(ink, 0.4); c.lineWidth = 2 * u; c.beginPath(); c.moveTo(e + 8 * u, t.y); c.lineTo(X + 34 * u, t.y); c.lineTo(X + 58 * u, t.t); c.lineTo(X + 74 * u, t.t); c.stroke(); text(c, cap(t.s.name), X + 86 * u, t.t + 1 * u, 25 * u, ink, { bold: true, max: w - X - 110 * u }); text(c, pct(t.s.share) + (t.n > 1 ? ` in ${t.n} layers` : ""), X + 86 * u, t.t + 23 * u, 20 * u, ink, { a: 0.65 }); }
    const line = `${cap(nm(m.pal[seq[0]]))} landed first, ${nm(m.pal[seq.at(-1)!])} last. ${cap(nm(m.pal[0]))} is ${pct(m.pal[0].share)} of all the sand.`; foot(c, o, "Poured out", line, bg); return line;
  },
};

export const domino: Study = {
  id: "domino", still: true, name: "Domino rail", group: "Together", many: true, ...STRIP,
  says: "Slices of your images, ordered so the right edge of one flows into the left edge of the next.",
  strips: (_m) => 10,
  draw(c, m, { w, h, all }) {
    const n = 10, sw = w / n, ms = all.length ? all : [m], asp = STRIP.w / STRIP.h; fill(c, ground(m, 0.2), w, h);
    type Win = { m: Model; k: number; x: number; y: number; w: number; h: number; L: Lab[]; R: Lab[]; v: number };
    const wins: Win[] = [];
    ms.forEach((q, k) => { for (const z of [1, 0.7]) { const wh = z, ww = (z * asp * q.h) / q.w; for (let i = 0; i < 26; i++) { const x = (i / 25) * (1 - ww), y = (1 - wh) / 2, e = (X: number) => Array.from({ length: 24 }, (_, j) => toLab(...uv(q, X, y + ((j + 0.5) / 24) * wh))), L = e(x + 0.004), R = e(x + ww - 0.004); const mn = L.reduce((t, l) => t + l[0] / 24, 0); wins.push({ m: q, k, x, y, w: ww, h: wh, L, R, v: Math.sqrt(L.reduce((t, l) => t + (l[0] - mn) ** 2 / 24, 0)) }); } } });
    const cost = (a: Win, b: Win) => a.R.reduce((t, l, i) => t + dist(l, b.L[i]) / 24, 0) - Math.min(0.12, b.v) * 0.3;
    let best: Win[] = [], bc = 1e9;
    const per = Math.ceil(n / ms.length);
    for (const s of wins.filter((_, i) => i % 9 === 0)) {
      const o = [s]; let t = 0;
      while (o.length < n) {
        const e = o.at(-1)!, ok = wins.filter((q) => q.k !== (ms.length > 1 ? e.k : -1) && o.filter((z) => z.k === q.k).length < per && !o.some((z) => z.k === q.k && Math.abs(z.x - q.x) < q.w * 0.95));
        if (!ok.length) { o.push(wins[(o.length * 7) % wins.length]); continue; }
        let bq = ok[0], bv = 1e9; for (const q of ok) { const v = cost(e, q); if (v < bv) { bv = v; bq = q; } }
        t += bv; o.push(bq);
      }
      if (t < bc) { bc = t; best = o; }
    }
    best.forEach((q, i) => { const p = picture(q.m); c.drawImage(p as CanvasImageSource, q.x * p.width, q.y * p.height, q.w * p.width, q.h * p.height, Math.round(i * sw), 0, Math.ceil(sw), h); });
    return `${new Set(best.map((q) => q.k)).size} images, ${n} slices, joined where their edges match.`;
  },
};

export const common: Study = {
  id: "common", dark: true, still: true, name: "Common ground", group: "Together", many: true, ...CARD,
  says: "Two images in gray. Only the colors they share stay lit.",
  draw(c, m, { w, h, all }) {
    const u = w / 1080, a = m, b = all.find((q) => q !== m) ?? m, g = ground(m, 0.965);
    fill(c, g, w, h);
    const pairs: { a: (typeof a.pal)[0]; b: (typeof a.pal)[0]; d: number }[] = [];
    for (const s of a.pal) { const q = [...b.pal].sort((x, y) => dist(x.lab, s.lab) - dist(y.lab, s.lab))[0], z = [...a.pal].sort((x, y) => dist(x.lab, q.lab) - dist(y.lab, q.lab))[0]; if (z === s) pairs.push({ a: s, b: q, d: dist(s.lab, q.lab) }); }
    pairs.sort((x, y) => x.d - y.d);
    const ok = pairs.filter((p) => p.d < 0.07), use = ok.length ? ok.slice(0, 7) : pairs.slice(0, 1), mid = 150 * u, ih = (h - 200 * u - mid) / 2;
    const show = (q: Model, key: Set<number>, y0: number) => {
      const W = q.px?.w ?? q.w, H = q.px?.h ?? q.h, k = Math.max(w / W, ih / H), ox = (W - w / k) / 2, oy = (H - ih / k) / 2;
      pixels(c, w, ih, (x, y) => { const p = at(q, ox + x / k, oy + y / k), t = key.has(label(q, (ox + x / k) / W, (oy + y / k) / H)) ? 1 : 0, e = lerp(255, 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2], 0.4); return [lerp(e, p[0], t), lerp(e, p[1], t), lerp(e, p[2], t)]; }, 0, y0);
    };
    show(a, new Set(use.map((p) => p.a.i)), 0); show(b, new Set(use.map((p) => p.b.i)), ih + mid);
    const bw = w / use.length;
    use.forEach((p, i) => { const ta = Math.sqrt(p.a.share) * 1.5, tb = Math.sqrt(p.b.share) * 1.5, x = i * bw + bw / 2, wa = clamp(ta, 0.18, 0.94) * bw, wb = clamp(tb, 0.18, 0.94) * bw; c.fillStyle = css(p.a.rgb); c.beginPath(); c.moveTo(x - wa / 2, ih); c.lineTo(x + wa / 2, ih); c.lineTo(x + (wa + wb) / 4, ih + mid / 2); c.lineTo(x - (wa + wb) / 4, ih + mid / 2); c.fill(); c.fillStyle = css(p.b.rgb); c.beginPath(); c.moveTo(x - (wa + wb) / 4, ih + mid / 2); c.lineTo(x + (wa + wb) / 4, ih + mid / 2); c.lineTo(x + wb / 2, ih + mid); c.lineTo(x - wb / 2, ih + mid); c.fill(); });
    const sa = ok.reduce((t, p) => t + p.a.share, 0), sb = ok.reduce((t, p) => t + p.b.share, 0);
    const line = ok.length ? `They share ${pct(sa)} of the first and ${pct(sb)} of the second.` : `Nothing in common. The nearest miss is ${nm(pairs[0].a)}.`;
    foot(c, { w, h } as never, "Common ground", line, g);
    return line;
  },
};

export const guess: Study = {
  id: "guess", dark: true, still: true, name: "Guess the picture", group: "Together", ...CARD, own: true,
  says: "How few blocks of color it takes before you know what this is.",
  draw(c, m, { w, h }) {
    const u = w / 1080, g = ground(m, 0.13, 0.015), cols = 7, rows = Math.max(3, Math.round((cols * m.h) / m.w)), pad = 48 * u, W = w - pad * 2, cw = W / cols, ch = Math.min(cw, (h - 300 * u) / rows), y0 = (h - 190 * u - ch * rows) / 2 + 10 * u;
    fill(c, g, w, h);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const n = m.pal.map(() => 0); for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) n[label(m, (x + (i + 0.5) / 14) / cols, (y + (j + 0.5) / 14) / rows)]++;
      n.forEach((v, i) => (n[i] = v * (1 + m.pal[i].C * 5)));
      c.fillStyle = css(m.pal[n.indexOf(Math.max(...n))].rgb); c.beginPath(); c.roundRect(pad + x * cw + 4 * u, y0 + y * ch + 4 * u, cw - 8 * u, ch - 8 * u, 14 * u); c.fill();
    }
    text(c, "What is this?", pad, h - 96 * u, 62 * u, [246, 245, 241], { bold: true }); text(c, `${cols * rows} blocks. Ask for more if you need them.`, pad, h - 50 * u, 25 * u, [246, 245, 241], { a: 0.65 });
    return `What is this? ${cols * rows} blocks of color.`;
  },
};
void cover;
