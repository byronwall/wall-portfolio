import { apart, light, rgb } from "./press.ts";
/** Sets of ink to print any plate in. */
export const SETS: { name: string; inks: string[] }[] = [
  { name: "Fairground", inks: ["#f3ead6", "#e8b23a", "#e2573b", "#3f7f6b", "#1e2b3c"] }, { name: "Overcast", inks: ["#e9e4d4", "#a9bcc4", "#d98b72", "#5d6f8e", "#22242e"] }, { name: "Rhubarb", inks: ["#f7e6d3", "#f29f86", "#d8435a", "#7d2a4d", "#2a1730"] },
  { name: "Glasshouse", inks: ["#eef0df", "#c8cf7a", "#6fa56d", "#2f6c60", "#142f33"] }, { name: "Seaside", inks: ["#f5efe2", "#f2c1c4", "#6fa9b8", "#d2492f", "#1f3b63"] }, { name: "Potting shed", inks: ["#dfd0ae", "#c99a3c", "#a8482b", "#566047", "#23201b"] },
  { name: "Lamplight", inks: ["#1d2233", "#33507a", "#d86f52", "#e9b64f", "#f4ead4"] }, { name: "Deep garden", inks: ["#143c38", "#2f7a68", "#e07f63", "#f0c56a", "#f6ecd6"] }, { name: "Theater", inks: ["#5a1a2b", "#a5343c", "#e58a5b", "#f1c27b", "#f8ead2"] }, { name: "Newsprint", inks: ["#f4f1ea", "#c9c4b8", "#8d877c", "#4b4742", "#191817"] },
  { name: "Two-tone blue", inks: ["#f2eee1", "#a9c3d6", "#5b8db8", "#2a5590", "#14264a"] }, { name: "Citrus", inks: ["#fbf3d9", "#f6d04d", "#f08a3c", "#7fa650", "#2b4a3a"] },
];
/** A set with too few inks gets one more, mixed from the two neighbors that lie farthest apart. */
function between(up: string[]): [number, number, string] { let at = 1, most = -1; for (let i = 1; i < up.length; i++) { const d = apart(rgb(up[i - 1]), rgb(up[i])); if (d > most) { most = d; at = i; } } const a = rgb(up[at - 1]), b = rgb(up[at]); return [at, 0, `#${a.map((v, i) => Math.round((v + b[i]) / 2).toString(16).padStart(2, "0")).join("")}`]; }
/** Prints a plate in another set: its lightest ink takes the lightest of the set, and so on, so the drawing keeps its contrast. A dark set turns the plate over. */
export function dress(inks: string[], set: string[]): string[] {
  const up = [...set].sort((a, b) => light(b) - light(a)); while (up.length < inks.length) up.splice(...between(up));
  const order = inks.map((_, i) => i).sort((a, b) => light(inks[b]) - light(inks[a])), flip = light(set[0]) < 0.4, out: string[] = [];
  order.forEach((i, r) => { const t = (r / (inks.length - 1)) * (up.length - 1), q = flip ? up.length - 1 - t : t; out[i] = up[Math.round(q)]; });
  const seen = new Set<string>(); out.forEach((c, i) => { if (seen.has(c)) out[i] = up.find((q) => !seen.has(q)) ?? c; seen.add(out[i]); }); return out;
}
/** The shelf: one row of papers, then inks by color. */
export const SHELF = ["#f6eedc", "#efe2c4", "#d9c39a", "#c9c6bd", "#e9b9b2", "#ee8177", "#e2492f", "#a8322b", "#5b1a2a", "#eba524", "#cdb13a", "#93a23c", "#3f9f6c", "#2f6c60", "#143c38", "#5fb3ae", "#1f86a4", "#8397ae", "#4f7cc6", "#1f4480", "#26306a", "#8a4a86", "#33281c", "#17171d"];
