import { blob, brush, ell, fill, line, petal, poly, put, rect, round, spin, type Mark } from "./shapes.ts";

/** Ready pieces for the bench, each about 100 across and set around its middle. Inks 1, 2 and 3 stand for the ink you hold and the next two. */
export const PARTS: { name: string; marks: Mark[] }[] = [
  { name: "daisy", marks: [...spin([fill(1, petal(9, 49, 22, 0.62))], 0, 0, 11), fill(2, ell(0, 0, 10))] },
  { name: "bloom", marks: [...spin([fill(1, petal(4, 50, 50, 0.6))], 0, 0, 5), ...spin([line(0, 2, "M0 -12V-28")], 0, 0, 5), fill(2, ell(0, 0, 9))] },
  { name: "tulip", marks: [fill(1, blob(0, 44, -27, 26, -31, -8, -27, -44, -12, -22, 0, -36, 12, -22, 27, -44, 31, -8, 27, 26)), fill(2, blob(0, 34, -10, 12, 0, -20, 10, 12))] },
  { name: "bud", marks: [fill(1, blob(0, -48, 17, -20, 14, 8, 0, 16, -14, 8, -17, -20)), fill(2, blob(0, 26, -20, 14, -21, -8, -8, 8, 0, 0, 8, 8, 21, -8, 20, 14)), fill(2, brush([0, 18, 1, 36, -4, 50], 5, 4, 3))] },
  { name: "leaf", marks: [...put([fill(1, petal(0, 100, 62, 0.5))], 0, 50), fill(0, brush([0, 42, 1, 0, 0, -34], 4, 3, 1))] },
  { name: "frond", marks: [fill(1, brush([0, 50, 2, 0, 0, -46], 5, 4, 2)), ...[34, 18, 2, -14, -29].flatMap((y, k) => [-1, 1].flatMap((s) => put([fill(1, petal(0, 36 - k * 4.5, 16))], 0, y, s * 56))), ...put([fill(1, petal(0, 20, 11))], 0, -32)] },
  { name: "berries", marks: [fill(2, brush([0, 50, -2, 20, -18, -12], 5, 4, 2), brush([-1, 24, 10, 0, 22, -4], 4, 3, 2), brush([0, 14, 2, -10, 4, -28], 4, 3, 2)), fill(1, ell(-20, -18, 12), ell(24, -8, 12), ell(5, -36, 12))] },
  { name: "stem", marks: [fill(1, brush([-6, 50, 12, 20, -10, -14, 6, -50], 6, 6, 5, 3)), ...put([fill(1, petal(0, 30, 18))], 4, 16, 62), ...put([fill(1, petal(0, 30, 18))], -5, -12, -58)] },
  { name: "bird", marks: [fill(1, blob(-44, -14, -30, -27, -14, -14, 6, -8, 26, 6, 50, 4, 48, 14, 26, 24, 4, 26, -18, 16, -29, -4)), fill(2, blob(-10, -4, 14, 0, 30, -26, 38, 0, 16, 16, -4, 10)), fill(0, ell(-31, -15, 2.6))] },
  { name: "star", marks: [fill(1, poly(...Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * 2 * Math.PI, r = k % 2 ? 17 : k % 4 ? 34 : 50; return [r * Math.sin(a), -r * Math.cos(a)]; }).flat()))] },
  { name: "dot", marks: [fill(1, ell(0, 0, 30))] },
  { name: "ring", marks: [line(1, 11, ell(0, 0, 38)), fill(2, ell(0, 0, 12))] },
  { name: "diamond", marks: [fill(1, poly(0, -50, 30, 0, 0, 50, -30, 0)), fill(2, poly(0, -22, 13, 0, 0, 22, -13, 0))] },
  { name: "square", marks: [fill(1, rect(-38, -38, 76, 76)), fill(2, rect(-16, -16, 32, 32))] },
  { name: "arch", marks: [line(1, 10, "M-42 30V-4A42 42 0 0 1 42 -4V30"), line(2, 9, "M-22 30V-3A22 22 0 0 1 22 -3V30")] },
  { name: "cloud", marks: [fill(1, round(0, 0, (t) => 38 + 9 * Math.abs(Math.sin(t * Math.PI * 7)), 98)), fill(0, round(0, 0, (t) => 20 + 6 * Math.abs(Math.sin(t * Math.PI * 7)), 98))] },
];
