import { chroma, colorName, dist, family, hex, hue, toLab, toRgb, type Lab, type RGB } from "./color.ts";
import { hash } from "./kit.ts";

export type Swatch = {
  i: number; rgb: RGB; lab: Lab; hex: string; name: string; family: string;
  share: number; L: number; C: number; H: number;
  x: number; y: number; // center of mass, 0-1
  soft: number; // 0 crisp borders, 1 soft
};
export type Blob = { c: number; n: number; x: number; y: number; x0: number; y0: number; x1: number; y1: number };
export type Model = {
  by?: string; // who made the picture, as one line for saved copies
  name: string; seed: number;
  w: number; h: number; map: Uint8Array; // cell -> swatch index
  pal: Swatch[]; // by share, largest first
  adj: number[][]; // shared border between two colors, as a part of all borders
  blobs: Blob[]; // connected regions, largest first
  px?: { w: number; h: number; data: Uint8ClampedArray }; // absent in a shared link
};

const SIDE = 240;
export const MAX = 14;

export function analyze(px: { w: number; h: number; data: Uint8ClampedArray }, name: string, want = 12): Model {
  const { w, h, data } = px, n = w * h;
  const labs = new Float32Array(n * 3);
  const bins = new Map<number, { n: number; s: Lab }>();
  for (let i = 0; i < n; i++) {
    const l = toLab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    labs.set(l, i * 3);
    const k = (Math.round(l[0] * 24) << 16) | ((Math.round(l[1] * 36) + 64) << 8) | (Math.round(l[2] * 36) + 64);
    const b = bins.get(k);
    if (b) { b.n++; b.s[0] += l[0]; b.s[1] += l[1]; b.s[2] += l[2]; } else bins.set(k, { n: 1, s: l });
  }
  const cand = [...bins.values()].map((b) => ({ n: b.n / n, lab: b.s.map((v) => v / b.n) as Lab }));
  // Greedy: big colors first, but distance from what is chosen counts, so a small red accent gets a place.
  const cen: Lab[] = [];
  while (cen.length < want) {
    let best = -1, bs = 0;
    cand.forEach((c, i) => {
      if (c.n < 0.0006) return;
      const d = cen.length ? Math.min(...cen.map((q) => apart(q, c.lab))) : 0.3;
      if (d < 0.055) return;
      const s = c.n ** 0.42 * d ** 1.15 * (1 + 3 * chroma(c.lab));
      if (s > bs) { bs = s; best = i; }
    });
    if (best < 0) break;
    cen.push(cand[best].lab);
  }
  if (!cen.length) cen.push(cand[0].lab);
  for (let it = 0; it < 7; it++) {
    const acc = cen.map(() => [0, 0, 0, 0]);
    for (const c of cand) {
      const k = nearest(cen, c.lab);
      const wt = c.n * (1 + 4 * chroma(c.lab));
      acc[k][0] += c.lab[0] * wt; acc[k][1] += c.lab[1] * wt; acc[k][2] += c.lab[2] * wt; acc[k][3] += wt;
    }
    acc.forEach((a, k) => { if (a[3]) cen[k] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
  }
  let map = new Uint8Array(n);
  for (let i = 0; i < n; i++) map[i] = nearest(cen, [labs[i * 3], labs[i * 3 + 1], labs[i * 3 + 2]]);
  map = calm(map, w, h, cen.length);
  for (const k of fringe(map, w, h, cen)) { const left = cen.map((c, i) => (i === k ? ([9, 9, 9] as Lab) : c)); for (let i = 0; i < n; i++) if (map[i] === k) map[i] = nearest(left, [labs[i * 3], labs[i * 3 + 1], labs[i * 3 + 2]]); cen[k] = [9, 9, 9]; }
  merge(map, cen); accents(map, cen, labs, want); bold(map, cen, labs, want);
  return build(name, w, h, map, cen.map((c) => toRgb(c)), px);
}

/** Thin strokes of a bright color average away into the grays around them. While there is room, the strongest hues that no chosen color stands for get a place, however small. A picture with three vivid colors already has enough. */
function accents(map: Uint8Array, cen: Lab[], labs: Float32Array, want: number) {
  const n = map.length, B = 24, hueOf = (a: number, b: number) => (((Math.atan2(b, a) / (Math.PI * 2)) * B + B) | 0) % B; let live = new Set(map);
  for (let k = [...live].filter((i) => chroma(cen[i]) > 0.09).length; k < 3 && live.size < want; k++) {
    const used = [...live].map((i) => cen[i]), hit: { i: number; h: number; C: number }[] = [], sum = new Float32Array(B), cnt = new Uint32Array(B);
    for (let i = 0; i < n; i++) { const a = labs[i * 3 + 1], b = labs[i * 3 + 2], C = Math.hypot(a, b); if (C < 0.055) continue; let e = 9; for (const q of used) e = Math.min(e, Math.hypot(q[1] - a, q[2] - b)); if (e < 0.04) continue; const h = hueOf(a, b); hit.push({ i, h, C }); sum[h] += e; cnt[h]++; }
    const near3 = (v: ArrayLike<number>, h: number) => v[(h + B - 1) % B] + v[h] + v[(h + 1) % B]; let best = -1, top = 0;
    for (let h = 0; h < B; h++) { const c = near3(cnt, h); if (c < n * 0.002 || used.some((q) => { const g = Math.abs(hueOf(q[1], q[2]) - h); return chroma(q) > 0.07 && Math.min(g, B - g) < 2; })) continue; const v = near3(sum, h) / c * c ** 0.4; if (v > top) { top = v; best = h; } }
    if (best < 0) break;
    const mine = hit.filter((q) => Math.min((q.h - best + B) % B, (best - q.h + B) % B) < 2).sort((p, q) => q.C - p.C), core = mine.slice(0, Math.ceil(mine.length / 3)), c: Lab = [0, 0, 0]; for (const { i } of core) for (let j = 0; j < 3; j++) c[j] += labs[i * 3 + j] / core.length;
    const id = cen.push(c) - 1, far = (q: Lab, i: number) => Math.hypot((q[0] - labs[i * 3]) * 0.5, q[1] - labs[i * 3 + 1], q[2] - labs[i * 3 + 2]), took = mine.filter(({ i }) => far(c, i) < far(cen[map[i]], i)); for (const { i } of took) map[i] = id;
    live = new Set(map);
  }
}

/** A strong color that nothing in the palette stands for gets a place, also in a full palette: there the two colors most alike become one. */
function bold(map: Uint8Array, cen: Lab[], labs: Float32Array, want: number) {
  const n = map.length, B = 24;
  for (let k = 0; k < 6; k++) {
    const live = [...new Set(map)], hit: { i: number; h: number; C: number }[] = [], cnt = new Uint32Array(B);
    for (let i = 0; i < n; i++) { const a = labs[i * 3 + 1], b = labs[i * 3 + 2], C = Math.hypot(a, b); if (C < 0.12 || live.some((q) => Math.hypot(cen[q][1] - a, cen[q][2] - b) < 0.09)) continue; const h = (((Math.atan2(b, a) / (Math.PI * 2)) * B + B) | 0) % B; hit.push({ i, h, C }); cnt[h]++; }
    let best = 0, top = 0; for (let h = 0; h < B; h++) { const v = cnt[(h + B - 1) % B] + cnt[h] + cnt[(h + 1) % B]; if (v > top) { top = v; best = h; } }
    if (top < n * 0.0025) break;
    if (live.length >= want) join(map, cen, live);
    const mine = hit.filter((q) => Math.min((q.h - best + B) % B, (best - q.h + B) % B) < 2).sort((p, q) => q.C - p.C), core = mine.slice(0, Math.ceil(mine.length / 2)), c: Lab = [0, 0, 0]; for (const { i } of core) for (let j = 0; j < 3; j++) c[j] += labs[i * 3 + j] / core.length;
    const id = cen.push(c) - 1, far = (q: Lab, i: number) => Math.hypot((q[0] - labs[i * 3]) * 0.5, q[1] - labs[i * 3 + 1], q[2] - labs[i * 3 + 2]); for (let i = 0; i < n; i++) if (Math.hypot(labs[i * 3 + 1], labs[i * 3 + 2]) > 0.08 && far(c, i) < far(cen[map[i]], i)) map[i] = id;
  }
}
/** Makes one color of the two that are most alike. */
function join(map: Uint8Array, cen: Lab[], live: number[]) {
  let d = 9, a = 0, b = 0; for (const i of live) for (const j of live) if (i < j) { const q = apart(cen[i], cen[j]); if (q < d) { d = q; a = i; b = j; } }
  let na = 0, nb = 0; for (const c of map) { if (c === a) na++; else if (c === b) nb++; }
  cen[a] = cen[a].map((v, i) => v + ((cen[b][i] - v) * nb) / (na + nb)) as Lab; for (let i = 0; i < map.length; i++) if (map[i] === b) map[i] = a;
}

/** How different two colors look as members of a palette. Between two muted colors, light against dark counts for less, so a picture is not described by six grays. */
export function apart(a: Lab, b: Lab) { const k = 0.42 + 0.58 * Math.min(1, Math.max(chroma(a), chroma(b)) / 0.09); return Math.hypot((a[0] - b[0]) * k, a[1] - b[1], a[2] - b[2]); }
/** Joins the closest colors until all of them look different. A picture with few colors keeps its shades. */
const NEAR = 0.057, FEW = 7;
function merge(map: Uint8Array, cen: Lab[]) {
  const n = cen.map(() => 0); for (const c of map) n[c]++;
  const to = cen.map((_, i) => i); let live = to.filter((i) => n[i]);
  while (live.length > FEW) {
    let d = NEAR, a = -1, b = -1; for (const i of live) for (const j of live) if (i < j) { const q = apart(cen[i], cen[j]); if (q < d) { d = q; a = i; b = j; } }
    if (a < 0) break; const t = n[b] / (n[a] + n[b]);
    cen[a] = cen[a].map((v, i) => v + (cen[b][i] - v) * t) as Lab; n[a] += n[b]; live = live.filter((i) => i !== b); to.forEach((v, i) => { if (v === b) to[i] = a; });
  }
  for (let i = 0; i < map.length; i++) map[i] = to[map[i]];
}

function nearest(cen: Lab[], l: Lab) {
  let b = 0, bd = 9;
  for (let k = 0; k < cen.length; k++) {
    const c = cen[k], d = (c[0] - l[0]) ** 2 + (c[1] - l[1]) ** 2 + (c[2] - l[2]) ** 2;
    if (d < bd) { bd = d; b = k; }
  }
  return b;
}
/** Colors that exist only as the soft edge between two others: thin everywhere, and a mix of both. */
function fringe(map: Uint8Array, w: number, h: number, cen: Lab[]) {
  const n = cen.map(() => 0), core = cen.map(() => 0);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, c = map[i]; n[c]++; if (map[i - 1] === c && map[i + 1] === c && map[i - w] === c && map[i + w] === c) core[c]++; }
  return cen.map((_, k) => k).filter((k) => n[k] < map.length * 0.03 && core[k] < n[k] * 0.12 && cen.some((a, i) => i !== k && n[i] > n[k] * 3 && cen.some((b, j) => {
    if (j <= i || j === k || n[j] <= n[k] * 3) return false;
    const ab = dist(a, b), t = ((cen[k][0] - a[0]) * (b[0] - a[0]) + (cen[k][1] - a[1]) * (b[1] - a[1]) + (cen[k][2] - a[2]) * (b[2] - a[2])) / (ab * ab);
    return t > 0.08 && t < 0.92 && dist(cen[k], [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]) < 0.06;
  }))).sort((a, b) => n[a] - n[b]);
}
/** One majority pass, to drop single-pixel speckle. */
function calm(map: Uint8Array<ArrayBuffer>, w: number, h: number, k: number) {
  const out = map.slice(), cnt = new Uint8Array(k);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    cnt.fill(0);
    let b = map[y * w + x];
    cnt[b] = 2;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const c = map[(y + j) * w + x + i]; if (++cnt[c] > cnt[b]) b = c; }
    out[y * w + x] = b;
  }
  return out;
}

/** Everything a study needs, from a label map and its colors. A shared link comes back through here too. */
export function build(name: string, w: number, h: number, raw: Uint8Array, rgbs: RGB[], px?: Model["px"]): Model {
  const n = w * h, cnt = new Array(rgbs.length).fill(0), sx = [...cnt], sy = [...cnt];
  for (let i = 0; i < n; i++) { const c = raw[i]; cnt[c]++; sx[c] += i % w; sy[c] += (i / w) | 0; }
  const order = rgbs.map((_, i) => i).filter((i) => cnt[i] > 0).sort((a, b) => cnt[b] - cnt[a]);
  const to = new Uint8Array(rgbs.length);
  order.forEach((o, i) => (to[o] = i));
  const map = raw.map((c) => to[c]);
  const k = order.length;
  const adj = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  let borders = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = map[y * w + x];
    for (const b of [x + 1 < w ? map[y * w + x + 1] : a, y + 1 < h ? map[(y + 1) * w + x] : a]) if (a !== b) { adj[a][b]++; adj[b][a]++; borders++; }
  }
  const taken = new Set<string>();
  const pal = order.map((o, i): Swatch => {
    const rgb = rgbs[o].map(Math.round) as RGB, lab = toLab(...rgb);
    const base = colorName(lab);
    let nm = base;
    for (const t of [...(base === "black" ? ["soft", "deep"] : base === "white" ? ["soft"] : ["pale", "dark", "muted"]), "2", "3", "4", "5", "6"]) { if (!taken.has(nm)) break; nm = +t ? `${base} ${t}` : t === "pale" && lab[0] < 0.6 ? nm : `${t} ${base}`; }
    taken.add(nm);
    const edge = adj[i].reduce((s, v) => s + v, 0);
    return {
      i, rgb, lab, hex: hex(rgb), name: nm, family: family(lab), share: cnt[o] / n,
      L: lab[0], C: chroma(lab), H: hue(lab), x: sx[o] / cnt[o] / w, y: sy[o] / cnt[o] / h,
      soft: Math.min(1, edge / (cnt[o] * 1.6)),
    };
  });
  if (borders) for (const r of adj) for (let j = 0; j < k; j++) r[j] /= borders;
  return { name, seed: hash(pal.map((p) => p.hex).join("")), w, h, map, pal, adj, blobs: regions(map, w, h), px };
}

/** A picture made from colors alone, for a palette with no photo: equal waves of each, in the order given. */
export function modelOf(rgbs: RGB[], name = "palette"): Model {
  const w = 240, h = 180, raw = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * w + x] = Math.min(rgbs.length - 1, Math.max(0, Math.floor((y / h + 0.07 * Math.sin((x / w) * 6.6)) * rgbs.length)));
  return build(name, w, h, raw, rgbs);
}

function regions(map: Uint8Array, w: number, h: number): Blob[] {
  const seen = new Uint8Array(map.length), out: Blob[] = [], st: number[] = [];
  for (let s = 0; s < map.length; s++) {
    if (seen[s]) continue;
    const c = map[s], b: Blob = { c, n: 0, x: 0, y: 0, x0: w, y0: h, x1: 0, y1: 0 };
    seen[s] = 1; st.push(s);
    while (st.length) {
      const i = st.pop()!, x = i % w, y = (i / w) | 0;
      b.n++; b.x += x; b.y += y;
      if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
      if (x && !seen[i - 1] && map[i - 1] === c) { seen[i - 1] = 1; st.push(i - 1); }
      if (x < w - 1 && !seen[i + 1] && map[i + 1] === c) { seen[i + 1] = 1; st.push(i + 1); }
      if (y && !seen[i - w] && map[i - w] === c) { seen[i - w] = 1; st.push(i - w); }
      if (y < h - 1 && !seen[i + w] && map[i + w] === c) { seen[i + w] = 1; st.push(i + w); }
    }
    b.x /= b.n; b.y /= b.n;
    out.push(b);
  }
  return out.sort((a, b) => b.n - a.n);
}

export function fit(w: number, h: number, side = SIDE) {
  const k = Math.min(1, side / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** pluck-ui's grouping: named families by share, and each color by its share of the family. */
export function families(m: Model) {
  const g = new Map<string, Swatch[]>();
  for (const s of m.pal) g.set(s.family, [...(g.get(s.family) ?? []), s]);
  return [...g].map(([name, items]) => ({ name, items, share: items.reduce((t, s) => t + s.share, 0) })).sort((a, b) => b.share - a.share);
}
