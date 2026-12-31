import type { Plate } from "../plate.ts";
import { blob, brush, curve, dice, ell, fill, line, over, path, petal, poly, put, rect, round, scatter, spin, type Mark } from "../shapes.ts";

// New blocks. Some start from a paper in the posts that is later than 1928, and go their own way with its idea.
const T = 2 * Math.PI;

/** After the cones of News-Letter IX: bowed strokes that thin to nothing, so flat ink turns. */
const tops: Plate = (() => {
  const m: Mark[] = [];
  for (let k = 0; k < 17; k++) { const t = k / 16, y = 14 + t * 172, w = 10 + 38 * Math.sin(Math.PI * t) ** 0.8, b = 13 * (1 - 2 * t); m.push(fill(1, `M${50 - w} ${y}Q50 ${y + b + 5 + 3 * Math.sin(Math.PI * t)} ${50 + w} ${y}Q50 ${y + b - 1} ${50 - w} ${y}z`)); }
  for (let k = 0; k < 8; k++) { const x = -15 + (k * 30) / 7; m.push(line(1, 0.7, path(50, 14, 50 + x, 100))); }
  m.push(fill(0, ell(50, 104, 26, 10))); for (let k = 0; k < 6; k++) m.push(line(1, 1, ell(50 + k * 0.5, 104 + k * 0.5, 26 - k * 4.4, 10 - k * 1.65)));
  m.push(fill(1, poly(52, 116, 74, 109, 53, 176))); m.push(line(1, 0.9, path(28, 109, 50, 176), path(34, 112, 50, 176), path(41, 114, 50, 176)));
  return { id: "tops", name: "Spinning tops", by: "After News-Letter IX", w: 100, h: 200, lat: [100, 100, 0, 200], inks: ["#e6dccb", "#231d1c"], across: 7, marks: m };
})();

/** An oak leaf: round lobes that lean toward the tip. */
const oak = (seed: number) => { const d = dice(seed), L: number[] = [], R: number[] = [], S = 26, turn = d() * 0.5; for (let k = 0; k <= S; k++) { const t = k / S, lobe = 0.5 - 0.5 * Math.cos((t * 4 + 0.02) * 2 * Math.PI), w = 46 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)) ** 0.55 * (0.4 + 0.6 * lobe) * (0.7 + 0.34 * t) + 3, y = 58 - 128 * t - lobe * 9; L.push(-w, y); R.unshift(w * (1 - turn * 0.2), y - turn * 6); } return blob(-3, 78, ...L, 0, -80, ...R, 3, 78); };
const leaffall: Plate = (() => {
  const d = dice(9), m: Mark[] = [], top: Mark[] = []; const far: [number, number][] = [];
  scatter(1000, 1000, 134, 4).forEach(([x, y], k) => { const a = d() * 360, s = 0.94 + d() * 0.3, leaf = oak(k + 3), veins = [18, 0, -22, -42].flatMap((v, q) => [path(0, v, 22 - q * 3, v - 20), path(0, v, -22 + q * 3, v - 18)]).join("") + path(0, 72, 0, -48);
    if (far.every(([a, b]) => { const p = Math.abs(a - x), q = Math.abs(b - y); return Math.hypot(Math.min(p, 1000 - p), Math.min(q, 1000 - q)) > 260; })) { far.push([x, y]); top.push(...put([fill(0, leaf), line(2, 6, leaf), line(2, 4, veins)], x, y, a, s * 1.1)); } else { m.push(...put([fill(k % 7 === 3 ? 3 : 0, leaf)], x, y, a, s)); if (k % 2) m.push(...put([fill(2, ...Array.from({ length: 8 }, (_, q) => ell(0, 44 - q * 12, 2.6)), ...Array.from({ length: 4 }, (_, q) => ell(8 + q * 6, -4 - q * 6, 2.3) + ell(-8 - q * 6, 6 - q * 6, 2.3)))], x, y, a, s)); } });
  return { id: "leaffall", name: "Leaf fall", by: "After Bawden", w: 1000, h: 1000, inks: ["#efdfc6", "#7d7f72", "#22211f", "#d98a3d"], ground: 1, across: 1.35, marks: [...m, ...top] };
})();

/** After News-Letter 15: the shadow is only dots that thin out, so two inks look like four. */
const seeds: Plate = (() => {
  const d = dice(21), dust: string[] = []; for (let k = 0; k < 900; k++) { const a = d() * T, r = 62 * Math.sqrt(d()); if (d() < 1.15 - (r / 62) ** 2.4) dust.push(ell(Math.cos(a) * r, Math.sin(a) * r, 1.5 + d() * 1.4)); }
  const seed: Mark[] = [...put([fill(3, ell(0, 0, 40), ...dust)], 32, 30), fill(0, ell(0, 0, 36, 57, 6)), line(2, 6.5, ell(0, 0, 22, 43, 6)), fill(2, ...Array.from({ length: 34 }, (_, k) => { const a = k * 2.4, r = Math.sqrt(k / 34); return ell(Math.cos(a) * r * 14, Math.sin(a) * r * 33, 1.9); }))];
  return { id: "seeds", name: "Papaya seeds", by: "After News-Letter 15", w: 150, h: 260, lat: [150, 19.143, -50, 134], inks: ["#f6ecd9", "#8397ae", "#e2492f", "#8c2f24"], ground: 1, across: 5, marks: put(seed, 75, 70) };
})();

const engraving: Plate = (() => {
  const m: Mark[] = [], S = 300;
  for (let k = 0; k < 40; k++) { const a = (k / 40) * 360, chev = Array.from({ length: 9 }, (_, q) => { const r = 74 + q * 13.5, w = 2.2 + r * 0.03; return path(-w, -r + 5, 0, -r, w, -r + 5); }).join(""); if (k % 2) m.push(...put([line(0, 2.2, chev)], 0, 0, a)); else m.push(...put([fill(0, ell(0, -96, 1.8), ell(0, -118, 2.2), ell(0, -141, 2.6), ell(0, -166, 3)), line(0, 1.7, path(-6, -186, 6, -198), path(6, -186, -6, -198), path(0, -183, 0, -201))], 0, 0, a)); }
  const ray = (r: number, w: number, i: number): Mark[] => [fill(1, poly(0, -r - 7, w + 5, -w * 0.9, 0, 0, -w - 5, -w * 0.9)), fill(i, poly(0, -r, w, -w, 0, 0, -w, -w)), line(1, 1.7, ...Array.from({ length: 11 }, (_, q) => { const y = -w - 5 - q * ((r - w) / 12), h = w * (1 - (q + 1) / 13); return path(0, y - 3, h, y + 4); })), line(1, 2, path(0, -8, 0, -r + 10))];
  m.push(...spin(ray(92, 15, 2), 0, 0, 4, 45), ...spin(ray(138, 18, 0), 0, 0, 4), fill(1, ell(0, 0, 13)), fill(0, round(0, 0, (t) => 9 - 5 * Math.abs(Math.sin(t * Math.PI * 5)))));
  return { id: "engraving", name: "Night engraving", by: "After News-Letter 6", w: S, h: S, lat: [S, 0, S / 2, S * 0.86], inks: ["#f2ead8", "#15161a", "#d9b25a"], ground: 1, across: 2.7, marks: put(m, S / 2, S / 2) };
})();

const lily: Plate = (() => {
  const spray = (a: number, b: number): Mark[] => [...[-52, -34, -17, 0, 17, 34, 52].map((g, k) => put([fill(a, brush([0, -8, g * 0.05, -46, g * 0.62, -82 + Math.abs(g) * 0.32], 2, 8 - Math.abs(k - 3), 2.4))], 0, 0, g * 0.34)).flat(), ...[-26, 26].flatMap((g) => put([fill(b, ell(0, -70, 3.4, 5.6))], 0, 0, g)), fill(b, poly(0, -108, 5, -95, 0, -88, -5, -95))];
  const star: Mark[] = [...spin(spray(1, 2), 0, 0, 4), ...spin([fill(2, petal(5, 60, 21, 0.62)), line(0, 2.2, path(0, -14, 0, -44))], 0, 0, 4, 45), fill(0, ell(0, 0, 5)), fill(1, ell(0, 0, 3))];
  const arc = [...spin([line(1, 2.6, curve(-104, -24, -62, -62, -24, -104)), line(2, 2.6, curve(-104, -36, -72, -72, -36, -104))], 0, 0, 4)];
  return { id: "lily", name: "Lily lattice", by: "After a printed menu border", w: 208, h: 208, inks: ["#fbfaf4", "#4c4d50", "#1f86a4"], across: 4.6, marks: [...put(star, 104, 104), ...put(arc, 104, 104), ...put([...spin([fill(2, petal(4, 30, 12))], 0, 0, 4, 45), ...spin([fill(1, petal(8, 36, 7))], 0, 0, 4)], 0, 0)] };
})();

const scroll = (i: number, s = 1): Mark[] => put([fill(i, brush([0, 0, 26, -26, 62, -26, 78, -52, 60, -74, 38, -62, 44, -46], 9, 10, 12, 13, 10, 7, 3)), fill(i, brush([30, -26, 24, -56, 40, -92], 4, 14, 1)), fill(i, brush([62, -28, 92, -18, 98, 8], 5, 14, 1)), fill(i, brush([12, -14, 6, -44, 14, -72], 3, 11, 1)), fill(i, ell(56, -54, 5.5))], 0, 0, 0, s);
const fleuron: Plate = (() => {
  const q = [...scroll(1), ...put(scroll(1), 0, 0, -90, -1)], four = spin(q, 0, 0, 4);
  return { id: "fleuron", name: "Fleurons", by: "After the flower arrangements page", w: 224, h: 224, lat: [224, 0, 112, 112], inks: ["#f1e4d2", "#33231f", "#b5402f"], across: 4, marks: put([...four, ...spin([fill(2, petal(3, 26, 13))], 0, 0, 4), fill(0, ell(0, 0, 4.4))], 112, 112) };
})();

const pearls: Plate = (() => {
  const leaf = (x: number, y: number): Mark[] => put([...[-1, 1].flatMap((s) => [0, 1, 2].map((k) => fill(2, brush([0, 8 - k * 9, s * 7, 2 - k * 9, s * (12 - k * 2), -7 - k * 9], 2, 5.4, 1)))), fill(2, petal(17, 33, 7)), line(2, 1.8, path(0, 18, 0, -20))], x, y);
  const m: Mark[] = [];
  for (const y of [0, 34, 68]) for (const x of [0, 24, 48]) m.push(fill(2, ell(x + 12, y + 14, 9)), fill(0, ell(x + 9.5, y + 11, 4.6, 5.6, 30)));
  for (const y of [30, 64]) m.push(fill(1, rect(-1, y - 2.4, 74, 1.4), rect(-1, y, 74, 3)));
  for (const y of [100, 174]) { m.push(fill(1, rect(-1, y, 74, 13))); m.push(line(0, 2, ...[0, 12, 24, 36, 48, 60].map((x) => curve(x, y + 6.5, x + 3, y + 3.5, x + 9, y + 9.5, x + 12, y + 6.5)))); }
  for (const x of [0, 24, 48]) m.push(...leaf(x + 12, 146));
  return { id: "pearls", name: "Pearls and leaves", by: "After News-Letter 13", w: 72, h: 196, inks: ["#f0ece2", "#2f3031", "#e0563f"], across: 9, marks: m };
})();

const clocks: Plate = (() => {
  const d = dice(3), head = (r: number, i: number): Mark[] => [...Array.from({ length: 34 }, (_, k) => { const q = r * (0.8 + (k % 3) * 0.1); return put([line(i, 1.3, path(0, -6, 0, -q)), line(i, 1.2, ...[-0.55, -0.2, 0.2, 0.55].map((a) => path(0, -q, Math.sin(a) * r * 0.2, -q - Math.cos(a) * r * 0.2)))], 0, 0, k * (360 / 34)); }).flat(), fill(i === 0 ? 2 : 0, ell(0, 0, 6))];
  const drift = Array.from({ length: 12 }, () => put([line(0, 1.3, path(0, 12, 0, 0), path(0, 0, -7, -9), path(0, 0, 0, -11), path(0, 0, 7, -9)), fill(2, ell(0, 14, 1.7, 4))], d() * 360, d() * 420, d() * 80 - 20)).flat();
  const stem = (x: number, y: number, l: number): Mark[] => [fill(3, brush([x, y, x + 9, y + l * 0.5, x - 3, y + l], 3, 4, 5))];
  return { id: "clocks", name: "Dandelion clocks", by: "New", w: 360, h: 420, lat: [360, 0, 180, 420], inks: ["#f3eedd", "#1c2f52", "#eab54a", "#6f9a83"], ground: 1, across: 3, marks: [...stem(100, 120, 300), ...stem(274, 250, 270), ...stem(210, 60, 200), ...drift, ...put(head(82, 0), 100, 120), ...put(head(60, 0), 274, 250), ...put(head(36, 2), 210, 48)] };
})();

const ogee: Plate = (() => {
  const og = (s: number) => `M0 ${-150 * s}C${14 * s} ${-92 * s} ${98 * s} ${-70 * s} ${98 * s} 0C${98 * s} ${70 * s} ${14 * s} ${92 * s} 0 ${150 * s}C${-14 * s} ${92 * s} ${-98 * s} ${70 * s} ${-98 * s} 0C${-98 * s} ${-70 * s} ${-14 * s} ${-92 * s} 0 ${-150 * s}z`;
  const half: Mark[] = [fill(2, "M0 34C-40 30 -48 -14 -30 -62C-20 -46 -12 -40 0 -34z"), fill(4, brush([-5, 88, -44, 68, -56, 22, -70, -4], 4, 21, 17, 2)), fill(4, brush([-4, 66, -26, 52, -36, 40], 3, 10, 2)), line(0, 2.4, curve(-34, -46, -36, -10, -18, 24))];
  const m: Mark[] = [fill(1, og(0.93)), line(3, 3.4, og(0.84)), ...half, ...put(half, 0, 0, 0, -1), fill(3, "M0 -70C20 -38 20 8 0 34C-20 8 -20 -38 0 -70z"), line(1, 2.4, path(0, -44, 0, 16), path(-7, -28, -7, 8), path(7, -28, 7, 8)), fill(4, rect(-2.6, 32, 5.2, 74)), fill(3, ...[-1, 0, 1].map((k) => ell(k * 15, -98 + Math.abs(k) * 9, 4.6)))];
  return { id: "ogee", name: "Tulip ogee", by: "New", w: 196, h: 300, lat: [196, 0, 98, 150], inks: ["#f3e4c6", "#7c1f33", "#e8604a", "#efb645", "#4f8a67"], across: 5, marks: put(m, 98, 150) };
})();

/** Big flowers in one clear red. Where two overlap, the press makes the darker one. */
const poppies: Plate = (() => {
  const P = (n: number, s: number): Mark[] => [...over(...Array.from({ length: n }, (_, k) => put([fill(1, "M0 -6C44 -22 72 -82 38 -112C16 -126 -14 -122 -34 -110C-72 -82 -40 -20 0 -6z")], 0, 0, (k * 360) / n + s)).flat()), fill(2, ell(0, 0, 21)), ...spin([line(2, 2.6, path(0, -24, 0, -40)), fill(2, ell(0, -43, 3.6))], 0, 0, 18), ...spin([line(0, 2.4, path(0, -4, 0, -15))], 0, 0, 8)];
  const stem = (p: number[]) => fill(3, brush(p, 4, 7, 7, 5)), bud: Mark[] = [...over(fill(1, petal(-16, 40, 30))), fill(3, "M-17 6C-18 -22 -8 -34 0 -38C-4 -14 -2 4 0 18z", "M17 6C18 -22 8 -34 0 -38C4 -14 2 4 0 18z")];
  return { id: "poppies", name: "Poppies", by: "New", w: 380, h: 400, lat: [380, 0, 190, 400], inks: ["#f5ead6", "#ec4a33", "#1d1a22", "#4d7d62"], across: 2.8, marks: [stem([130, 140, 160, 270, 120, 400, 150, 540]), stem([300, 280, 280, 380, 316, 470]), stem([266, 78, 240, 150, 262, 240]), ...put(P(4, 12), 130, 140), ...put(P(5, 0), 298, 270, 0, 0.74), ...put(bud, 268, 66, 14)] };
})();

const dahlia: Plate = (() => {
  const m: Mark[] = [fill(1, ell(0, 0, 98))]; [[96, 26, 24, 2], [80, 24, 20, 3], [64, 22, 16, 2], [48, 20, 12, 0], [32, 17, 8, 3]].forEach(([r, l, n, i], k) => m.push(...spin([fill(1, petal(r - l - 14, r + 3, (T * r) / n + 3)), fill(i, petal(r - l - 12, r, ((T * r) / n) * 0.92))], 0, 0, n, k % 2 ? 180 / n : 0))); m.push(fill(1, ell(0, 0, 11)), fill(2, ell(0, 0, 6)));
  return { id: "dahlia", name: "Dahlias", by: "New", w: 200, h: 346.4, lat: [200, 0, 100, 173.2], inks: ["#fbe9d2", "#3a1638", "#ef6f5a", "#f6b13c"], ground: 1, across: 4, marks: put(m, 100, 100) };
})();

const ferns: Plate = (() => {
  const fern = (i: number, n = 13): Mark[] => [line(i, 3, curve(0, 100, 4, 20, 0, -100)), ...Array.from({ length: n }, (_, k) => { const t = k / n, y = 78 - t * 172, l = 46 * Math.sin(Math.PI * (0.18 + t * 0.8)) ** 0.9 + 3; return [-1, 1].map((s) => fill(i, brush([1, y, s * l * 0.55, y - l * 0.28, s * l, y - l * 0.62], 3, 9.4 - t * 4, 1.4))); }).flat()];
  return { id: "ferns", name: "Fern house", by: "New", w: 116, h: 216, lat: [116, 108, 0, 216], inks: ["#e7e8d2", "#17382f", "#8fb38a", "#d9cf6b"], ground: 1, across: 6, marks: [...put(fern(2), 58, 108, 5), ...put(fern(3, 9), 4, 86, -9, 0.52)] };
})();

const night: Plate = (() => {
  const daisy = (n: number, r: number): Mark[] => [...spin([fill(0, petal(8, r, ((T * r) / n) * 0.72, 0.72))], 0, 0, n), fill(2, ell(0, 0, 9.5)), fill(1, ...[0, 1, 2, 3, 4].map((k) => ell(Math.cos(k * 1.257) * 5, Math.sin(k * 1.257) * 5, 1.3)))];
  const moon = fill(2, "M10 -38A40 40 0 1 0 38 14A33 33 0 1 1 10 -38z"), moth: Mark[] = [-1, 1].flatMap((s) => put([fill(3, "M2 0C10 -26 38 -34 46 -20C48 -6 26 6 4 6z", "M3 5C18 8 32 18 24 30C14 36 4 20 2 8z"), fill(1, ell(31, -17, 4))], 0, 0, 0, s, 1)); moth.push(fill(0, ell(0, 4, 3, 13)));
  const twig = (x: number, y: number, a: number): Mark[] => put([line(4, 3, curve(0, 50, 5, 0, 0, -50)), ...[-34, -12, 10, 32].flatMap((q) => [fill(4, brush([1, q, 12, q - 9, 24, q - 21], 2, 11, 1)), fill(4, brush([1, q + 6, -11, q - 3, -22, q - 15], 2, 11, 1))])], x, y, a);
  return { id: "night", name: "Moth garden", by: "New", w: 380, h: 380, lat: [380, 0, 190, 380], inks: ["#f6efdd", "#191b34", "#efc25a", "#c8b7dc", "#5f8f80"], ground: 1, across: 2.9, marks: [...twig(70, 210, 22), ...twig(214, 150, -28), ...twig(320, 250, 40), ...twig(170, 330, -70), ...put(daisy(13, 50), 106, 96), ...put(daisy(11, 37), 282, 158, 12), ...put(daisy(9, 27), 186, 246), ...put(daisy(12, 42), 40, 318), ...put([moon], 220, 52), ...put(moth, 292, 318, -18, 1.06), fill(0, ...[[20, 30], [170, 170], [350, 60], [120, 260], [360, 210], [240, 360], [30, 160]].map(([x, y]) => poly(x, y - 6, x + 1.7, y - 1.7, x + 6, y, x + 1.7, y + 1.7, x, y + 6, x - 1.7, y + 1.7, x - 6, y, x - 1.7, y - 1.7)))] };
})();

const roses: Plate = (() => {
  const rose: Mark[] = [fill(1, round(0, 0, (t) => 44 + 3 * Math.cos(t * T * 5))), fill(2, "M-38 8C-34 -34 14 -46 34 -18C10 -30 -20 -18 -24 14C-26 30 -34 26 -38 8z", "M38 -8C40 26 8 48 -20 34C8 34 24 14 24 -8C26 -20 36 -20 38 -8z", "M-14 12C-18 -12 6 -22 16 -8C22 8 6 20 -6 16C6 12 10 2 4 -4C-4 -6 -8 4 -14 12z")];
  const bar = (x: number) => fill(3, rect(x, -1, 5, 262)), leaf = (x: number, y: number, a: number): Mark[] => put([fill(3, "M0 0C18 -8 24 -28 0 -48C-24 -28 -18 -8 0 0z"), line(0, 2.4, path(0, -8, 0, -36))], x, y, a);
  return { id: "roses", name: "Glasgow roses", by: "New", w: 200, h: 260, lat: [200, 130, 0, 260], inks: ["#f1eadc", "#d4597a", "#f3b6bd", "#3c5a4c", "#1d2524"], across: 5, marks: [bar(60), bar(72), bar(84), ...[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => fill(4, rect(150 + c * 14, 200 + r * 14, 8.5, 8.5)))), line(3, 5, curve(75, 215, 120, 190, 130, 120)), ...leaf(118, 196, 128), ...leaf(76, 180, -52), ...put(rose, 76, 112, 0, 1.12), ...put(rose, 134, 104, 100, 0.66)] };
})();

const lemons: Plate = (() => {
  const lemon: Mark[] = [fill(1, "M0 -52C8 -44 34 -34 36 0C38 32 12 44 4 52Q0 58 -4 52C-12 44 -38 32 -36 0C-34 -34 -8 -44 0 -52z"), fill(2, "M12 44C30 34 38 16 36 0C34 -22 24 -32 14 -38C28 -12 26 20 12 44z"), fill(0, ...[[-16, -10], [-20, 6], [-10, 20], [-6, -24], [2, 4], [-14, 32]].map(([x, y]) => ell(x, y, 1.9)))];
  const half: Mark[] = [fill(1, ell(0, 0, 42)), fill(0, ell(0, 0, 37)), ...spin([fill(1, "M0 -5C7 -14 12 -26 9 -32Q0 -36 -9 -32C-12 -26 -7 -14 0 -5z")], 0, 0, 9)];
  const leaf = (x: number, y: number, a: number, s = 1): Mark[] => put([fill(3, "M0 0C32 -18 30 -72 0 -104C-30 -72 -32 -18 0 0z"), line(4, 2.8, path(0, 0, 0, -88), ...[-22, -40, -58].flatMap((v) => [path(0, v, 14, v - 13), path(0, v, -14, v - 13)]))], x, y, a, s);
  const bloom: Mark[] = [...spin([fill(0, petal(4, 27, 19))], 0, 0, 5), fill(1, ell(0, 0, 5.5))];
  return { id: "lemons", name: "Lemon grove", by: "New", w: 340, h: 340, lat: [340, 0, 170, 340], inks: ["#fbf6e4", "#f4c62f", "#e39a22", "#3e8a63", "#154238"], ground: 4, across: 3, marks: [...leaf(120, 110, -60), ...leaf(120, 110, 38), ...leaf(120, 110, 170, 0.9), ...leaf(270, 240, -30), ...leaf(270, 240, 80, 0.9), ...leaf(270, 240, 200), ...leaf(60, 290, 20, 0.86), ...leaf(60, 290, 108, 0.7), ...put(lemon, 122, 122, 24, 1.1), ...put(half, 272, 238), ...put(lemon, 60, 300, -40, 0.82), ...put(bloom, 232, 74), ...put(bloom, 190, 200, 30, 0.8), ...put(bloom, 330, 128, 10, 0.92)] };
})();

const ginkgo: Plate = (() => {
  const fan = (i: number): Mark[] => [fill(i, "M0 40C-6 18 -30 2 -58 -10C-62 -34 -34 -56 -4 -50Q0 -34 4 -50C34 -56 62 -34 58 -10C30 2 6 18 0 40z"), ...Array.from({ length: 11 }, (_, k) => line(0, 1.5, path(0, 34, Math.sin((k - 5) * 0.2) * 52, -42 + Math.abs(k - 5) * 6))), fill(i, brush([0, 36, 3, 58, 12, 80], 5, 4, 5))];
  return { id: "ginkgo", name: "Ginkgo", by: "New", w: 128, h: 220, lat: [128, 0, 64, 110], inks: ["#f3ecd8", "#d9a11e", "#2c5a5e"], across: 6.5, marks: [...put(fan(1), 64, 60, 8)].concat(put(fan(2), 128, 170, 172)) };
})();

/** One quarter-leaf tile, turned by chance. The curves always meet, so the vine never ends. */
const vine: Plate = (() => {
  const d = dice(12), N = 8, S = 60, m: Mark[] = [], q: Mark[] = [line(2, 9, "M30 0A30 30 0 0 1 0 30", "M60 30A30 30 0 0 0 30 60"), fill(1, "M30 30C32 14 44 4 58 2C56 18 46 28 30 30z"), fill(3, "M30 30C28 46 16 56 2 58C4 42 14 32 30 30z")];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) m.push(...put(q, x * S + 30, y * S + 30, Math.floor(d() * 4) * 90).map((k) => ({ ...k, m: [k.m![0], k.m![1], k.m![2], k.m![3], k.m![4] - (k.m![0] + k.m![2]) * 30, k.m![5] - (k.m![1] + k.m![3]) * 30] as typeof k.m })));
  return { id: "vine", name: "Endless vine", by: "New", w: N * S, h: N * S, inks: ["#f4ead5", "#2f6f5e", "#1f2a37", "#e07a3f"], across: 1.7, marks: m };
})();

const posies: Plate = (() => {
  const S = 100, f = (n: number, r: number, w: number, i: number, j: number, k: number): Mark[] => [...spin([fill(i, petal(6, r, w, 0.68))], 0, 0, n), fill(j, ell(0, 0, 11)), fill(k, ell(0, 0, 5))];
  const kinds: ((a: number, b: number) => Mark[])[] = [(a, b) => f(8, 42, 25, a, b, a), (a, b) => [...f(4, 44, 44, a, b, a), ...spin([fill(b, petal(16, 32, 6))], 0, 0, 4)], (a, b) => [fill(a, round(0, 0, (t) => 34 + 8 * Math.cos(t * T * 6))), line(b, 3, round(0, 0, (t) => 22 + 5 * Math.cos(t * T * 6))), fill(b, ell(0, 0, 8))], (a, b) => [...spin([fill(a, "M0 0C8 -14 22 -18 20 -32C18 -44 4 -42 0 -32C-4 -42 -18 -44 -20 -32C-22 -18 -8 -14 0 0z")], 0, 0, 4), fill(b, ell(0, 0, 6))], (a, b) => f(14, 43, 13, a, b, a), (a, b) => [...spin([fill(a, petal(0, 45, 30, 0.5))], 0, 0, 6), ...spin([fill(b, petal(5, 30, 9, 0.5))], 0, 0, 6)]];
  const grounds = [[1, 0, 3], [0, 2, 1], [3, 0, 2], [0, 1, 4], [2, 0, 1], [0, 4, 3]], m: Mark[] = [];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { const [g, a, b] = grounds[(x + y * 3 + (y >> 1)) % 6]; m.push(...(g ? [fill(g, rect(x * S, y * S, S, S))] : []), ...put(kinds[(x * 5 + y * 2 + ((x * y) % 3)) % 6](a, b), x * S + 50, y * S + 50, (x * 45 + y * 15) % 90)); }
  return { id: "posies", name: "Posy squares", by: "New", w: 600, h: 600, inks: ["#f7eddb", "#2b4c7e", "#e35d43", "#efb63d", "#3f8468"], across: 1.35, marks: m };
})();

const wheat: Plate = (() => {
  const ear = (i: number): Mark[] => [line(i, 3, path(0, 120, 0, -60)), ...Array.from({ length: 7 }, (_, k) => [-1, 1].map((s) => fill(i, brush([s * 2, 44 - k * 17, s * 15, 32 - k * 17, s * 17, 12 - k * 17], 3, 13, 2)))).flat(), ...[-1, 0, 1].map((s) => line(i, 1.7, path(s * 6, -72, s * 22, -116))), fill(i, petal(58, 84, 12)), ...Array.from({ length: 7 }, (_, k) => [-1, 1].map((s) => line(i, 1.5, path(s * 17, 14 - k * 17, s * 31, -18 - k * 17)))).flat()];
  return { id: "wheat", name: "Wheat", by: "New", w: 144, h: 236, inks: ["#f1dfb8", "#b8482c", "#d99b2b"], across: 6, marks: [fill(1, rect(72, -1, 72, 238)), ...put(ear(1), 36, 120), ...put(ear(0), 108, 116, 180)] };
})();

/** After the black cloth paper of 1928: every field cut in its own way, and each second block turned over. */
const thicket: Plate = (() => {
  const d = dice(31), m: Mark[] = [], cut = (x: number, y: number, a: number, l: number, w: number) => { const c = Math.cos(a) * l, s = Math.sin(a) * l; return brush([x - c, y - s, x, y, x + c, y + s], 1.2, w, 1.2); };
  for (let k = 0; k < 17; k++) { const y = 10 + k * 12.6; m.push(fill(0, cut(30, y, 0.62, 23 + d() * 5, 6.6), cut(76, y, -0.62, 23 + d() * 5, 6.6))); }
  for (let r = 0; r < 6; r++) for (let k = 0; k < 3 + (r >> 1); k++) { const R = 24 + r * 17, a = -1.45 + (k / (2 + (r >> 1))) * 1.35, x = 104 + Math.cos(a) * R, y = 112 + Math.sin(a) * R; m.push(...put([fill(0, blob(-7, -6 - r * 0.5, 7, -6, 7.5, 6, -6, 7))], x, y, (a * 180) / Math.PI + 90, 0.9 + r * 0.06)); }
  for (let k = 0; k < 9; k++) m.push(fill(0, brush([112 + k * 11, 128, 106 + k * 11, 148, 116 + k * 11, 170, 108 + k * 11, 214], 1, 3.6, 3.6, 1)), ...(k % 2 ? [fill(0, ell(111 + k * 11, 188, 2.6, 4), ell(112 + k * 11, 156, 2.4, 3.6))] : []));
  const b: Mark[] = [fill(0, blob(98, 98, 114, 92, 118, 104, 130, 108, 116, 120, 104, 126, 100, 114, 90, 110))];
  return { id: "thicket", name: "Thicket", by: "After a Curwen paper", w: 212, h: 440, inks: ["#e8e0c9", "#1d1d1b"], ground: 1, across: 4.4, marks: [...m, ...b, ...put([...m, ...b], 212, 440, 180)] };
})();

const thistle: Plate = (() => {
  const head: Mark[] = [...Array.from({ length: 15 }, (_, k) => { const a = (k - 7) * 6.4; return put([fill(k % 2 ? 1 : 2, brush([0, 0, 0, -44, 0, -92 + Math.abs(k - 7) * 2.4], 5, 7, 1.5))], 0, 6, a); }).flat(), fill(3, "M-30 6C-34 38 -16 56 0 58C16 56 34 38 30 6Q0 -8 -30 6z"), line(0, 2, ...[-1, 1].flatMap((s) => [-24, -10, 4, 18].map((x) => curve(x * s, 6, x * s * 0.8 + 7 * s, 26, x * s * 0.4, 50))))];
  const leaf: Mark[] = [fill(3, poly(0, 0, 14, -14, 34, -12, 32, -28, 56, -30, 50, -46, 76, -56, 48, -64, 46, -52, 28, -52, 26, -38, 10, -36, 8, -22))];
  return { id: "thistle", name: "Thistles", by: "New", w: 190, h: 300, lat: [190, 150, 0, 300], inks: ["#efe9da", "#8a4a86", "#d0709c", "#3d6257"], across: 5, marks: [line(3, 7, curve(95, 150, 98, 220, 92, 300, 95, 392)), ...put(leaf, 96, 250, 0, 0.95), ...put(leaf, 94, 290, 0, -0.95), ...put(head, 95, 104)] };
})();

/** Eight petals wide at one end of the block and a bud at the other: a flower opening, row by row. */
const opening: Plate = (() => {
  const m: Mark[] = [], N = 8, S = 110;
  for (let k = 0; k < N; k++) for (let c = 0; c < 2; c++) { const t = 0.5 - 0.5 * Math.cos((k / N) * T), x = c * S + (k % 2) * (S / 2) + S / 2, y = k * 96 + 48, n = 12, spread = 26 + 334 * t; m.push(...Array.from({ length: n }, (_, q) => put([fill(q % 2 ? 2 : 1, petal(4 + 3 * t, 40 + 11 * t, 13 + 7 * (1 - t)))], x, y + 18 * (1 - t), -spread / 2 + (spread * (q + 0.5)) / n)).flat(), fill(3, ell(x, y + 18 * (1 - t), 5 + 7 * t))); if (t < 0.75) m.push(line(4, 3.4, path(x, y + 22, x, y + 52)), fill(4, brush([x, y + 48, x + 15, y + 36, x + 21, y + 18], 2, 9, 1), brush([x, y + 48, x - 15, y + 36, x - 21, y + 18], 2, 9, 1))); }
  return { id: "opening", name: "Opening", by: "New", w: S * 2, h: 96 * N, inks: ["#f6ecdc", "#e96a4c", "#f2a08a", "#7a2338", "#5b8767"], across: 3.4, marks: m };
})();

export const RIFFS: Plate[] = [poppies, night, tops, ogee, leaffall, dahlia, engraving, lemons, posies, clocks, roses, lily, seeds, vine, ferns, opening, thistle, fleuron, wheat, ginkgo, thicket, pearls];
