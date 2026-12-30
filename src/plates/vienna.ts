import type { Plate } from "../plate.ts";
import { blob, brush, curve, dice, ell, fill, line, path, poly, put, rect, type Mark } from "../shapes.ts";

// Redrawn from the pages of Die Fläche (Vienna, 1903) in @buxtonw's post. Numbers are places measured on the scans.
const link = "https://x.com/buxtonw/status/2137667775929741799", paper = "#f6e9d2";

/** Steps that lock together, blue and black, with one slanted cut. They repeat 4 across and 1 down. */
const lock = poly(0, 0, 2, 0, 2, 1, 3, 1, 3, 3, 2.05, 3, 2.05, 2.02, 0.3, 2.95, 0, 2.95, 0, 2, 1, 2, 1, 1, 0, 1);
const interlock: Plate = { id: "interlock", name: "Interlock", by: "Die Fläche, 1903", link, w: 4, h: 5, lat: [4, 1, 0, 5], inks: [paper, "#1c1d1c", "#4d5c9e"], across: 4.6, marks: [fill(2, lock), ...put([fill(1, lock)], -2, 2)] };

const roundel = [fill(4, ell(0, 0, 0.49)), fill(5, "M0 -.36Q.07 -.07 .36 0Q.07 .07 0 .36Q-.07 .07 -.36 0Q-.07 -.07 0 -.36z")];
const roundels: Plate = { id: "roundels", name: "Roundels", by: "Die Fläche, 1903", link, w: 3, h: 3, inks: [paper, "#1b1a1e", "#545257", "#1f4480", "#e2474d", "#5fb3ae"], ground: 1, across: 3.4,
  marks: [fill(2, rect(2, 0, 1, 2)), fill(3, rect(0, 0, 1, 2)), fill(2, "M0 1C.25 1.15 .8 1.7 1 2H0z"), fill(3, rect(1, 2, 1, 1)), ...put(roundel, 0.5, 0.5), ...put(roundel, 1.5, 2.5)] };

const boats: Plate = { id: "boats", name: "Boat leaves", by: "Die Fläche, 1903", link, w: 305, h: 160, lat: [305, 77, 74, 157], inks: [paper, "#5a6bab", "#17171d"], ground: 1, speck: { 1: 0.86 }, across: 3.4,
  marks: [line(2, 11, path(147, 60, 147, 157)), line(2, 11, curve(145, 40, 158, 88, 205, 130, 219, 160)), line(2, 12, curve(148, 68, 158, 24, 190, 0, 228, -6)), fill(2, poly(211, -31, 252, 10, 206, 9)), fill(2, "M0 0H150V80C95 86 38 52 0 0z")] };

const sail = "M0 0H60V60H116C100 104 60 166 0 173z";
const silk: Plate = { id: "silk", name: "Tie silk, sails", by: "Josef Bruckmüller, 1903", link, w: 187, h: 187, inks: [paper, "#26306a", "#4a5068", "#d9694a"], speck: { 2: 0.56 }, across: 5,
  marks: [fill(2, "M62 -2H183V189H62C62 170 64 152 78 130C90 112 104 88 116 60H62z"), fill(1, sail), fill(1, rect(120, 97, 53, 54)), fill(1, rect(84, 159, 58, 57)), fill(3, rect(88, 163, 50, 49)), fill(0, rect(183, 0, 4, 187))] };

const keys: Plate = { id: "keys", name: "Tie silk, keys", by: "Josef Bruckmüller, 1903", link, w: 187, h: 360, inks: [paper, "#222b63", "#4a4a5c", "#d9694a"], ground: 1, speck: { 2: 0.46 }, across: 4.4,
  marks: [fill(0, rect(33, 0, 30, 54), rect(122, 178, 24, 57)), fill(3, rect(63, 0, 57, 54), rect(63, 176, 57, 58)), ...[rect(98, 55, 22, 66) + rect(4, 119, 116, 54), rect(62, 235, 21, 66) + rect(62, 299, 116, 58)].flatMap((d) => [fill(0, d), fill(2, d)])] };

const pods: Plate = { id: "pods", name: "Red pods", by: "Max Benirschke, 1903", link, w: 495, h: 340, lat: [495, 0, 248, 340], inks: ["#f8ecd4", "#e2412f"], across: 2.7,
  marks: [fill(1, blob(165, 43, 88, 74, 34, 122, 48, 174, 118, 195, 186, 184, 187, 112, 178, 82, 156, 70)), fill(1, ell(182, 55, 7, 13, 12)), fill(1, ell(212, 72, 18, 44)),
    fill(1, brush([115, 205, 122, 285, 160, 390, 222, 492], 7, 12, 22, 34)), fill(1, brush([180, 195, 180, 300, 205, 428], 6, 13, 30)), fill(1, poly(204, 135, 211, 135, 215, 356, 198, 356)), line(1, 8, path(165, 255, 140, 310)),
    ...[134, 180, 224, 264, 303, 346].map((y, k) => fill(1, ell(255, y, 31 - (k % 3), 17 - (k % 2)))), line(1, 8, curve(280, 153, 305, 144, 341, 142)), fill(1, blob(346, 184, 350, 143, 384, 150, 366, 166)), fill(1, ell(380, 200, 21, 52, 28)),
    fill(1, brush([420, 185, 438, 250, 425, 325, 365, 380, 290, 415], 7, 30, 28, 12, 9)), line(1, 7, curve(290, 415, 245, 425, 202, 438)), fill(1, blob(116, 350, 98, 392, 104, 432, 146, 440, 132, 400))] };

const tile = "M2 16Q50 18 86 1Q125 20 168 17Q172 46 189 69Q150 98 108 97Q42 94 12 64Q0 42 2 16z";
const scales: Plate = { id: "scales", name: "Roof tiles", by: "E. Hradetzky, 1903", link, w: 364, h: 246, inks: ["#f8ecd4", "#1a1412", "#df3e33"], ground: 1, across: 3.2,
  marks: [...put([fill(2, tile)], 0, 10), ...put([fill(0, tile)], 182, 10), ...put([fill(0, tile)], 0, 133), ...put([fill(2, tile)], 182, 133)] };

const kites: Plate = { id: "kites", name: "Kites", by: "A. O. Holub, 1903", link, w: 131, h: 310, lat: [131, 0, -44, 310], inks: [paper, "#2a1518", "#edb823", "#e2533a", "#93a23c"], across: 6.4,
  marks: [fill(2, poly(40, -2, 87, -2, 134, 102, 40, 306)), fill(3, "M43 0A19 19 0 0 1 81 0z"), fill(3, "M35 14L37 78Q36 96 20 95Q7 92 12 74z"), fill(4, ell(12, 160, 25, 55, 7)), fill(1, poly(0, -100, 47, 0, 0, 102, -47, 0))] };

/** Double arrows, lying and standing by turns. The right half sits one square higher, and the narrow column takes up the slip. */
const arrows: Plate = (() => {
  const sq = (x: number, y: number) => rect(x + 0.04, y + 0.04, 0.92, 0.92), corners = (x: number, y: number) => fill(0, sq(x, y), sq(x + 3, y), sq(x, y + 3), sq(x + 3, y + 3));
  const gem = (x: number, y: number): Mark[] => [fill(0, rect(x + 0.04, y + 0.04, 1.92, 1.92)), fill(3, poly(x + 1, y + 0.08, x + 1.92, y + 1, x + 1, y + 1.92, x + 0.08, y + 1))];
  const post = (x: number, y: number): Mark[] => [fill(1, rect(x, y, 4, 4), rect(x, y + 6, 4, 4), poly(x + 2, y + 4, x + 4, y + 6, x, y + 6), poly(x, y + 10, x + 4, y + 10, x + 2, y + 12)), corners(x, y), corners(x, y + 6)];
  const half: Mark[] = [fill(1, poly(4, 0, 6, 2, 4, 4), poly(6, 6, 6, 10, 4, 8), poly(11, -1, 11, 3, 9, 1), poly(9, 5, 11, 7, 9, 9)), ...gem(4, 4), ...gem(4, 10), ...gem(9, 3), ...gem(9, 9),
    fill(1, poly(6, 0, 8, -2, 9, -1, 9, 3, 7, 5, 6, 4), poly(6, 6, 8, 6, 7, 5, 9, 5, 9, 9, 7, 9, 8, 10, 6, 10)), fill(0, sq(6, 0), sq(8, -1), sq(6, 3), sq(8, 2), sq(8, 5), sq(6, 6), sq(8, 8), sq(6, 9))];
  return { id: "arrows", name: "Arrows", by: "A. O. Holub, 1903", link, w: 22, h: 12, inks: [paper, "#21131c", "#8a5a66", "#93a23c"], ground: 2, speck: { 2: 0.8 }, across: 1.3, marks: [...post(0, 0), ...post(11, -1), ...half, ...put(half, 26, 0, 0, -1, 1)] };
})();

const herring: Plate = (() => {
  const P = (y: number, l: number) => poly(0, y, 64, y, 64 + l, y + 66, l, y + 66);
  return { id: "herring", name: "Herringbone", by: "A. O. Holub, 1903", link, w: 128, h: 264, inks: ["#efe2cc", "#c92f2b", "#76706c"], speck: { 2: 0.42 }, across: 6.5,
    marks: [fill(2, rect(0, 0, 128, 264)), fill(1, P(0, -58), poly(0, 66, 64, 132, 0, 132), poly(64, 66, 128, 66, 64, 132), P(132, 58), poly(0, 198, 64, 198, 64, 264), poly(128, 198, 128, 264, 64, 264))] };
})();

const lens = (i: number) => [fill(1, "M-79 2C-55 -50 55 -50 79 2z"), fill(i, "M-76 7H76C52 56 -52 56 -76 7z")];
const moons: Plate = { id: "moons", name: "Half moons", by: "Max Benirschke, 1903", link, w: 312, h: 225, inks: [paper, "#2b2350", "#8f9a2e", "#9aa3a8"], ground: 3, across: 4, marks: [...put(lens(2), 100, 60), ...put(lens(0), 256, 172)] };

const hooks: Plate = (() => {
  const S = blob(-35, 157, 18, 147, 37, 180, 30, 210, 24, 240, 29, 268, 55, 290, 90, 280, 106, 230, 95, 175, 66, 126, 35, 113, -18, 123, -37, 90, -30, 60, -24, 30, -29, 2, -55, -20, -90, -10, -106, 40, -95, 95, -66, 144);
  const drop = blob(-86, 44, -64, 37, -50, 68, -41, 146, -52, 142, -78, 90), one = (i: number): Mark[] => [fill(i, S), fill(3, drop), ...put([fill(3, drop)], 0, 270, 180)];
  return { id: "hooks", name: "Hooks", by: "Franz Exler, 1903", link, w: 270, h: 270, inks: ["#f8eeda", "#33281c", "#dfa733", "#ea5a3a"], ground: 1, across: 3.6, marks: [...one(0), ...put(one(2), 0, 0, 90)] };
})();

const heads: Plate = (() => {
  const w = 7, one = (c: number, o: number): Mark[] => { const f = (i: number, d: string) => [fill(i, d), line(5, w, d)]; return [
    fill(c, rect(50, 140, 332, 217)), fill(o, poly(262, 140, 382, 140, 382, 357, 332, 357)), line(5, w, path(288, 218, 331, 355)), line(5, w, path(150, 140, 50, 140, 50, 224, 66, 224)),
    ...f(3, poly(188, 14, 225, 14, 289, 221, 188, 221)), ...f(4, "M147 140H215V200Q216 222 236 222H266V268H145z"), ...f(4, rect(225, 291, 38, 43)), fill(5, blob(194, 46, 222, 45, 222, 62, 196, 62)), fill(5, ell(222, 166, 6, 7))]; };
  const a = one(2, 1), b = put(one(1, 2), -126, 215);
  return { id: "heads", name: "Faces", by: "Franz Exler, 1903", link, w: 330, h: 430, lat: [330, 0, -252, 430], inks: [paper, "#2c2a6b", "#4a5226", "#e2ab72", "#7a5230", "#1c1713"], ground: 1, across: 3, marks: a.flatMap((k, i) => [k, b[i]]) };
})();

const waves: Plate = (() => {
  const S = (i: number, x: number) => fill(i, brush([x, -4, x - 4, 110, x - 50, 265, x - 60, 384], 7, 37, 41, 34, 6)), a = [S(0, 118), S(2, 183)];
  return { id: "waves", name: "Bent stripes", by: "E. Hradetzky, 1903", link, w: 128, h: 760, inks: ["#f3e6c4", "#33291d", "#e79a68"], ground: 1, speck: { 2: 0.84 }, across: 8, marks: [...a, ...put(a, 0, 760, 0, 1, -1)] };
})();

const flames: Plate = (() => {
  const d = dice(5), back: Mark[] = [], front: Mark[] = [], N = 7, P = 72, H = 680;
  const drop = (x: number, y: number, h: number, w: number, up: number) => { const q = (v: number) => y + v * up; return `M${x} ${q(-h)}C${x + w * 0.35} ${q(-h * 0.35)} ${x + w} ${q(h * 0.1)} ${x + w} ${q(h * 0.5)}C${x + w} ${q(h * 0.95)} ${x - w} ${q(h * 0.95)} ${x - w} ${q(h * 0.5)}C${x - w} ${q(h * 0.1)} ${x - w * 0.35} ${q(-h * 0.35)} ${x} ${q(-h)}z`; };
  for (let i = 0; i < N; i++) { const x = i * P + P / 2, y = 330 + (d() - 0.5) * 90; back.push(fill(2, brush([x, y - H / 2 - 2, x + (d() - 0.5) * 6, y, x, y + H / 2 + 2], 13, 24, 60, 24, 13))); front.push(fill(0, drop(x, y - 20 + (d() - 0.5) * 70, 88 + d() * 26, 13 + d() * 4, d() < 0.62 ? 1 : -1)), fill(0, drop(x + P / 2, y + H / 2 + (d() - 0.5) * 90, 80 + d() * 26, 13 + d() * 4, d() < 0.5 ? 1 : -1))); }
  return { id: "flames", name: "Flames", by: "E. Hradetzky, 1903", link, w: N * P, h: H, inks: ["#fbeecf", "#e6623a", "#deb13e"], ground: 1, across: 1.9, marks: [...back, ...front] };
})();

export const VIENNA: Plate[] = [hooks, pods, kites, boats, heads, scales, interlock, roundels, waves, arrows, silk, moons, herring, flames, keys];
