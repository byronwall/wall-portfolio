import { pack, unpack } from "./crystals";
import type { Stroke } from "./match";
import type { Sky } from "./weather";
// A link holds all that a person sees: `#<what>.<light>.<detail>~<part>~<part>`. For one crystal, `what` is its own weather and `detail` the photo beside it.
export type Link = { what: string; one: Sky | null; light: number; detail: string; parts: string[] };
export const read = (hash: string): Link => { const [head, ...parts] = decodeURIComponent(hash.replace(/^#/, "")).split("~"), [what, light, detail = ""] = head.split("."); return { what, one: unpack(what), light: +light || 0, detail, parts }; };
export const write = (what: string, light: number, detail: string | number = "", parts: string[] = []) => `#${what}.${light}${detail === "" ? "" : `.${detail}`}${parts.map((p) => `~${p}`).join("")}`;
export const skies = (parts: string[]) => parts.map(unpack).filter((k) => !!k);

/** The view of the storm: the middle, and how close. It does not depend on the size of the window. */
export const eye = (x: number, y: number, z: number, w: number, h: number, storm: number) => [...[x * 100, y * 100, z / Math.sqrt(w * h) * 1e4].map(Math.round), storm.toString(36)].join("_");
export const look = (t: string, w: number, h: number) => { const p = t.split("_"), v = p.slice(0, 3).map(Number), n = parseInt(p[3], 36); return p.length === 4 && v.every(Number.isFinite) && v[2] > 0 && n >= 0 ? { storm: n, x: v[0] / 100, y: v[1] / 100, z: v[2] / 1e4 * Math.sqrt(w * h) } : null; };

const two = (v: number) => Math.round((Math.min(1, Math.max(-1, v)) + 1) / 2 * 1295).toString(36).padStart(2, "0"), one = (t: string) => parseInt(t, 36) / 1295 * 2 - 1;
/** A drawn line as text, with a point at each bend and at most every 0.03. */
export const inkOut = (s: Stroke) => s.filter(([x, y], i) => { if (!i || i === s.length - 1) return true; return i % 3 === 0 || Math.hypot(x - s[i - 1][0], y - s[i - 1][1]) > .03; }).map(([x, y]) => two(x) + two(y)).join("");
export const inkIn = (t: string): Stroke => (t.match(/.{4}/g) ?? []).map((q) => [one(q.slice(0, 2)), one(q.slice(2))]);
export { pack };
