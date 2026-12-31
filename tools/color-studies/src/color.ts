export type RGB = [number, number, number]; // 0-255
export type Lab = [number, number, number]; // OKLab

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const toLin = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  toLin[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
const lin = (v: number) => toLin[clamp(Math.round(v), 0, 255)];
const gam = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function linToLab(r: number, g: number, b: number): Lab {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
export const toLab = (r: number, g: number, b: number) => linToLab(lin(r), lin(g), lin(b));

/** OKLab to sRGB. Out-of-gamut colors lose chroma, not hue. */
export function toRgb(lab: Lab): RGB {
  // The hottest function here, so it makes no arrays until it has an answer.
  const L = clamp(lab[0]);
  for (let i = 0, k = 1; i < 12; i++, k *= 0.88) {
    const A = lab[1] * k, B = lab[2] * k, l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
    if (r >= -0.002 && g >= -0.002 && b >= -0.002 && r <= 1.002 && g <= 1.002 && b <= 1.002) return [gam(clamp(r)), gam(clamp(g)), gam(clamp(b))];
  }
  const v = gam(clamp(L ** 3));
  return [v, v, v];
}

export const hex = (c: RGB) => "#" + c.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
export const fromHex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
export const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const dist = (p: Lab, q: Lab) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
export const chroma = (l: Lab) => Math.hypot(l[1], l[2]);
export const hue = (l: Lab) => ((Math.atan2(l[2], l[1]) * 180) / Math.PI + 360) % 360;
export const lch = (L: number, C: number, H: number): Lab => {
  const r = (H * Math.PI) / 180;
  return [L, C * Math.cos(r), C * Math.sin(r)];
};
export const mixLab = (p: Lab, q: Lab, t: number): Lab => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
export const shade = (c: RGB, dL: number, k = 1): RGB => {
  const l = toLab(...c);
  return toRgb([clamp(l[0] + dL), l[1] * k, l[2] * k]);
};
/** Ink for text on a ground: near-black or near-white. */
export const inkOn = (c: RGB): RGB => (toLab(...c)[0] > 0.62 ? [22, 22, 24] : [246, 245, 241]);

// Pigment mixing: RGB -> 10-band reflectance (Smits 1999) -> Kubelka-Munk -> RGB.
// The part of a color the round trip loses is carried through, so a pure color stays exact.
const W = [1, 1, 0.9999, 0.9993, 0.9992, 0.9998, 1, 1, 1, 1];
const C = [0.971, 0.9426, 1.0007, 1.0007, 1.0007, 1.0007, 0.1564, 0, 0, 0];
const M = [1, 1, 0.9685, 0.2229, 0, 0.0458, 0.8369, 1, 1, 0.9959];
const Y = [0.0001, 0, 0.1088, 0.6651, 1, 1, 0.9996, 0.9586, 0.9685, 0.984];
const R = [0.1012, 0.0515, 0, 0, 0, 0, 0.8325, 1.0149, 1.0149, 1.0149];
const G = [0, 0, 0.0273, 0.7937, 1, 0.9418, 0.1719, 0, 0, 0.0025];
const B = [1, 1, 0.8916, 0.3323, 0, 0, 0.0003, 0.0369, 0.0483, 0.0496];

const g1 = (x: number, m: number, a: number, b: number) => Math.exp(-0.5 * ((x - m) / (x < m ? a : b)) ** 2);
const CMF = W.map((_, i) => {
  const x = 397 + i * 34;
  return [
    1.056 * g1(x, 599.8, 37.9, 31) + 0.362 * g1(x, 442, 16, 26.7) - 0.065 * g1(x, 501.1, 20.4, 26.2),
    0.821 * g1(x, 568.8, 46.9, 40.5) + 0.286 * g1(x, 530.9, 16.3, 31.1),
    1.217 * g1(x, 437, 11.8, 36) + 0.681 * g1(x, 459, 26, 13.8),
  ];
});
const sum = CMF.reduce((s, c) => [s[0] + c[0], s[1] + c[1], s[2] + c[2]], [0, 0, 0]);
const white = [0.9505, 1, 1.089];

function spectrum(r: number, g: number, b: number): number[] {
  const out = new Array<number>(10).fill(0);
  const add = (s: number[], k: number) => { for (let i = 0; i < 10; i++) out[i] += s[i] * k; };
  if (r <= g && r <= b) { add(W, r); g <= b ? (add(C, g - r), add(B, b - g)) : (add(C, b - r), add(G, g - b)); }
  else if (g <= r && g <= b) { add(W, g); r <= b ? (add(M, r - g), add(B, b - r)) : (add(M, b - g), add(R, r - b)); }
  else { add(W, b); r <= g ? (add(Y, r - b), add(G, g - r)) : (add(Y, g - b), add(R, r - g)); }
  return out;
}
function specToLin(s: number[]): RGB {
  const xyz = [0, 1, 2].map((k) => (s.reduce((t, v, i) => t + v * CMF[i][k], 0) / sum[k]) * white[k]);
  const [x, y, z] = xyz;
  return [3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.204 * y + 1.057 * z];
}
type Pig = { ks: number[]; res: RGB };
const pigs = new Map<number, Pig>();
function pig(c: RGB): Pig {
  const key = (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2]);
  let p = pigs.get(key);
  if (!p) {
    const l: RGB = [lin(c[0]), lin(c[1]), lin(c[2])];
    const s = spectrum(...l).map((v) => clamp(v, 0.012, 0.995));
    const back = specToLin(s);
    p = { ks: s.map((v) => (1 - v) ** 2 / (2 * v)), res: [l[0] - back[0], l[1] - back[1], l[2] - back[2]] };
    if (pigs.size > 60000) pigs.clear();
    pigs.set(key, p);
  }
  return p;
}
/** Mix paints, not light: blue and yellow make green. */
export function pigment(parts: [RGB, number][]): RGB {
  // Light paint has less tinting strength, so weigh it up or every mix goes dark.
  parts = parts.map(([c, w]) => [c, w * (0.35 + lin(c[0]) * 0.3 + lin(c[1]) * 1.1 + lin(c[2]) * 0.1)]);
  const tot = parts.reduce((s, p) => s + p[1], 0) || 1;
  const ks = new Array<number>(10).fill(0);
  const res = [0, 0, 0];
  for (const [c, w] of parts) {
    const p = pig(c), k = w / tot;
    for (let i = 0; i < 10; i++) ks[i] += p.ks[i] * k;
    for (let i = 0; i < 3; i++) res[i] += p.res[i] * k;
  }
  const o = specToLin(ks.map((v) => 1 + v - Math.sqrt(v * v + 2 * v)));
  return [0, 1, 2].map((i) => gam(clamp(o[i] + res[i]))) as RGB;
}
/** A precomputed two-paint ramp, for per-pixel use. */
export function ramp(a: RGB, b: RGB, n = 32): RGB[] {
  return Array.from({ length: n }, (_, i) => pigment([[a, 1 - i / (n - 1)], [b, i / (n - 1)]]));
}

const HUES: [number, string][] = [[12, "pink"], [38, "red"], [62, "orange"], [82, "amber"], [106, "yellow"], [128, "olive"], [158, "green"], [185, "teal"], [222, "cyan"], [262, "blue"], [292, "indigo"], [322, "violet"], [348, "magenta"], [361, "pink"]];
export function family(l: Lab): string {
  const c = chroma(l);
  if (c < 0.025) return l[0] < 0.27 ? "black" : l[0] > 0.93 ? "white" : "gray";
  const h = hue(l);
  if (h > 38 && h < 106 && l[0] < 0.58 && c < 0.14) return "brown";
  return HUES.find((x) => h < x[0])![1];
}
const NAMES: [string, Lab][] = (
  "black 0b0b0d,charcoal 33363b,slate 5b6672,gray 8a8c8e,silver bfc3c6,off-white f3f2ee,white ffffff,taupe 8f8176,stone b8aea0,cream f6ecd0,ivory fbf6e4,sand dcc39a,tan c49a6c,clay b5785a,terracotta c65f3f,brick 9c3b2c,rust b0481f,brown 6e4528,umber 4a3222,chocolate 3a231a," +
  "maroon 5c1322,burgundy 7d1f38,crimson b3152f,red d92a23,scarlet f23c1f,coral f8745a,salmon ee8f78,peach fbbf9a,orange f58220,tangerine ff9a3c,amber f2b134,gold d9a21b,mustard b98d1c,yellow fbdc33,lemon fcf07a,butter f8e2a0,olive 77752a,moss 5f7033,lime a9d12f,pistachio bfd58f," +
  "leaf green 5c9a35,green 2f9a4a,forest 24543a,pine 173b30,sage 9bb095,mint a6e3c4,jade 1f9d78,emerald 0f7f5a,teal 107c80,deep teal 0c4a52,turquoise 2fc0bc,aqua 93e0e3,sky 8cc4ec,cornflower 6f97dc,azure 2390dc,blue 2560d2,cobalt 1c46a8,denim 46669a,steel blue 6d8fb0,navy 1a2a55," +
  "midnight 11142e,indigo 3d3478,periwinkle 8c8fd0,lavender c3b6e6,violet 7a4cc0,purple 6a2f86,plum 5d2a52,aubergine 33182f,mauve a87f9c,orchid c66fc0,magenta cf2a88,hot pink fb4f93,raspberry b32a5a,rose d8667c,pink f59ab4,blush f6cfcf,dusty rose c08a8c,ice blue d6e8f0,lilac d9cbe4,ink blue 24405e"
).split(",").map((e) => { const k = e.lastIndexOf(" "); return [e.slice(0, k), toLab(...fromHex("#" + e.slice(k + 1)))]; });
/** The nearest everyday name. */
export function colorName(l: Lab): string {
  let b = "", bd = 9;
  for (const [n, q] of NAMES) {
    // Hue matters more than lightness to what people call a color
    const d = Math.hypot((l[0] - q[0]) * 0.8, (l[1] - q[1]) * 1.6, (l[2] - q[2]) * 1.6);
    if (d < bd) { bd = d; b = n; }
  }
  return b;
}
