import { clamp, lerp } from "./color.ts";

export type Rng = () => number;
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
export const gauss = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
export const between = (r: Rng, a: number, b: number) => a + (b - a) * r();
export const pick = <T>(r: Rng, xs: T[]) => xs[Math.floor(r() * xs.length)];
export function shuffle<T>(r: Rng, xs: T[]): T[] {
  const o = [...xs];
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const bits = (h: number) => { h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Value noise, 0-1. The four corners share their products. */
export function noise(x: number, y: number, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), a = (Math.imul(xi, 374761393) + Math.imul(s, 1274126177)) | 0, b = (a + 374761393) | 0, c = Math.imul(yi, 668265263), d = (c + 668265263) | 0;
  let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(bits((a + c) | 0), bits((b + c) | 0), u), lerp(bits((a + d) | 0), bits((b + d) | 0), u), v);
}
export function fbm(x: number, y: number, s = 0, oct = 4) {
  let a = 0.5, t = 0, n = 0;
  for (let i = 0; i < oct; i++) { t += a * noise(x, y, s + i * 17); n += a; a *= 0.5; x = x * 2.03 + 11.3; y = y * 2.03 + 7.7; }
  return t / n;
}
