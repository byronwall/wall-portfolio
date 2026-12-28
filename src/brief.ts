import { build, type Model, type Swatch } from "./analyze.ts";
import { chroma, clamp, colorName, dist, toLab, toRgb, type Lab, type RGB } from "./color.ts";

/** What someone who looked at the picture knows and the code cannot measure. They choose and point; the code measures. */
export type Brief = {
  image?: string; theme: string; why: string;
  goal?: "amount" | "place" | "touch" | "loud" | "scatter";
  keep?: { at: [number, number]; what: string; all?: boolean }[];
  horizon?: "none" | number;
  light?: "top" | "top-left" | "top-right" | "left" | "right" | "behind" | "inside" | "flat";
  time?: "day" | "dusk" | "night"; air?: "clear" | "haze" | "rain" | "snow" | "wind"; busy?: 1 | 2 | 3 | 4 | 5;
  studies?: string[]; texture?: string[] | string; seed?: number;
};
export type Look = Required<Pick<Brief, "goal" | "time" | "air" | "busy" | "light">> & { horizon?: number; keep: Kept[]; max: number };
export type Kept = { what: string; rgb: RGB; share: number; patches: number; i: number };

/** Each theme and the studies that suit it, best first. Names not built yet are in `soon`. */
export const THEMES: { id: string; name: string; for: string; studies: string[]; survey: string[] }[] = [
  { id: "city", name: "City", for: "Bright spots in the dark", studies: ["signs", "houses", "metro", "lamps"], survey: ["led", "tube", "halftone", "ribbed", "riso"] },
  { id: "garden", name: "Garden", for: "Many small patches on a plain field", studies: ["oneplant", "meadow", "roots", "pots"], survey: ["granulate", "pencil", "satin", "linocut", "riso"] },
  { id: "underwater", name: "Underwater", for: "Colors pressed together", studies: ["reefwall", "sea", "islands", "terrain"], survey: ["ribbed", "scales", "granulate", "riso", "beads"] },
  { id: "space", name: "Space", for: "Bright things that float", studies: ["orbits", "roots", "plate", "metro"], survey: ["stipple", "riso", "tube", "dither", "grain"] },
  { id: "modern", name: "Modern", for: "Screens, charts and posters", studies: ["contact", "loud", "flags", "job"], survey: ["riso", "cutpaper", "halftone", "dither", "facet"] },
  { id: "minimal", name: "Minimal", for: "One or two shapes, much empty space", studies: ["pair", "across", "same", "one"], survey: ["linen", "grain", "riso", "brushed", "crumple"] },
];
const SOON = ["dive", "lantern", "bed", "stars", "gravity", "windows", "skyline", "number", "arcs", "line", "balance", "ridges", "river", "flats", "flytower", "setting", "cut"];
const WORDS: Record<string, readonly string[]> = {
  goal: ["amount", "place", "touch", "loud", "scatter"], light: ["top", "top-left", "top-right", "left", "right", "behind", "inside", "flat"], time: ["day", "dusk", "night"], air: ["clear", "haze", "rain", "snow", "wind"],
};
const unit = (v: unknown) => typeof v === "number" && v >= 0 && v <= 1;
/** Every problem in a brief, in words the writer can act on. */
export function problems(b: unknown, known: { studies: string[]; textures: string[]; wears: string[] }): string[] {
  if (!b || typeof b !== "object" || Array.isArray(b)) return ["A brief is one JSON object with at least theme and why."];
  const o = b as Record<string, unknown>, e: string[] = [], ids = THEMES.map((t) => t.id);
  if (!ids.includes(o.theme as string)) e.push(`theme must be one of ${ids.join(", ")}.`);
  if (typeof o.why !== "string" || !o.why.trim() || o.why.length > 160) e.push("why must be one sentence of 160 characters or less.");
  for (const [k, v] of Object.entries(o)) {
    if (WORDS[k]) { if (!WORDS[k].includes(v as string)) e.push(`${k} must be one of ${WORDS[k].join(", ")}.`); }
    else if (k === "busy") { if (![1, 2, 3, 4, 5].includes(v as number)) e.push("busy must be a whole number from 1 to 5."); }
    else if (k === "horizon") { if (v !== "none" && !unit(v)) e.push('horizon must be "none" or a number from 0 (top) to 1 (bottom).'); }
    else if (k === "seed") { if (!Number.isInteger(v)) e.push("seed must be a whole number."); }
    else if (k === "image") { if (typeof v !== "string") e.push("image must be a file name."); }
    else if (k === "keep") { if (!Array.isArray(v) || v.length > 3 || !v.every((q) => q && Array.isArray(q.at) && q.at.length === 2 && q.at.every(unit) && typeof q.what === "string" && q.what.length <= 40 && (q.all === undefined || typeof q.all === "boolean"))) e.push('keep must be up to 3 of { "at": [x, y], "what": "red boat", "all": true }, with x and y from 0 to 1.'); }
    else if (k === "studies") { const bad = Array.isArray(v) ? v.filter((s) => !known.studies.includes(s) && !SOON.includes(s)) : [v]; if (bad.length || (v as string[]).length > 4) e.push(bad.length ? `studies: ${bad.join(", ")} not known.` : "studies takes up to 4."); }
    else if (k === "texture") { const bad = Array.isArray(v) ? v.filter((t) => !known.textures.includes(t)) : known.wears.includes(v as string) ? [] : [v]; if (bad.length || (Array.isArray(v) && (!v.length || v.length > 5))) e.push(bad.length ? `texture: ${bad.join(", ")} not known. Give 1 to 5 texture ids, or one finished version such as "blot-riso".` : "texture takes 1 to 5 ids."); }
    else if (k !== "theme" && k !== "why") e.push(`${k} is not a field.`);
  }
  return e;
}
/** The studies a brief asks for that exist, filled up from the theme's own list; and those skipped. */
export function cast(b: Brief, built: string[]) {
  const T = THEMES.find((t) => t.id === b.theme)!, want = b.studies ?? T.studies, ok = want.filter((s) => built.includes(s));
  return { studies: [...new Set([...ok, ...T.studies])].slice(0, Math.max(want.length, ok.length)), skipped: want.filter((s) => !built.includes(s)) };
}

const cellLab = (m: Model, x: number, y: number): Lab => {
  if (!m.px) return m.pal[m.map[y * m.w + x]].lab;
  const p = m.px, x0 = Math.floor((x * p.w) / m.w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * p.w) / m.w)), y0 = Math.floor((y * p.h) / m.h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * p.h) / m.h)), a = [0, 0, 0]; let n = 0;
  for (let j = y0; j < y1 && j < p.h; j++) for (let i = x0; i < x1 && i < p.w; i++) { const o = (j * p.w + i) * 4; a[0] += p.data[o]; a[1] += p.data[o + 1]; a[2] += p.data[o + 2]; n++; }
  return toLab(a[0] / n, a[1] / n, a[2] / n);
};
/** The thing under a point: cells close in color, joined. Light and shaded sides of one fruit stay together; grays are split by lightness. */
function find(m: Model, L: Lab[], k: NonNullable<Brief["keep"]>[number], horizon?: number) {
  const { w, h } = m, W = m.px?.w ?? w, H = m.px?.h ?? h, X = Math.min(W - 1, (k.at[0] * W) | 0), Y = Math.min(H - 1, (k.at[1] * H) | 0), ch: number[][] = [[], [], []];
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const x = clamp(X + i, 0, W - 1), y = clamp(Y + j, 0, H - 1), o = (y * W + x) * 4, l = m.px ? toLab(m.px.data[o], m.px.data[o + 1], m.px.data[o + 2]) : m.pal[m.map[y * W + x]].lab; l.forEach((v, z) => ch[z].push(v)); }
  const s = ch.map((c) => c.sort((a, b) => a - b)[24]) as Lab, gray = chroma(s) < 0.03, near = (l: Lab) => (gray ? dist(l, s) < 0.09 : Math.hypot(0.35 * (l[0] - s[0]), l[1] - s[1], l[2] - s[2]) < 0.055);
  const seen = new Uint8Array(w * h), all: number[][] = [], cx = k.at[0] * w, cy = k.at[1] * h;
  for (let a = 0; a < w * h; a++) {
    if (seen[a] || !near(L[a])) continue; const st = [a], c: number[] = []; seen[a] = 1;
    while (st.length) { const i = st.pop()!, x = i % w; c.push(i); for (const q of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (q >= 0 && q < w * h && !seen[q] && near(L[q])) { seen[q] = 1; st.push(q); } }
    all.push(c);
  }
  const hit = all.filter((c) => c.some((i) => Math.hypot((i % w) + 0.5 - cx, ((i / w) | 0) + 0.5 - cy) <= 2.8)).sort((a, b) => b.length - a.length)[0]; if (!hit) return;
  const below = (c: number[]) => c.reduce((z, i) => z + ((i / w) | 0), 0) / c.length / h > horizon!;
  return { rgb: toRgb(s), parts: k.all ? all.filter((c) => c === hit || (c.length >= Math.min(12, hit.length) && (horizon === undefined || below(c) === k.at[1] > horizon))) : [hit] };
}
/** Applies a brief: measures the defaults it leaves out, and gives each kept thing its own true color in the model. */
export function look(m0: Model, b?: Partial<Brief>, theme = b?.theme): { m: Model; look: Look; notes: string[] } {
  const notes: string[] = [], horizon = typeof b?.horizon === "number" ? b.horizon : undefined; let m = m0; const keep: Kept[] = [];
  if (b?.keep?.length) {
    const L = Array.from({ length: m.w * m.h }, (_, i) => cellLab(m, i % m.w, (i / m.w) | 0)), map = m.map.slice(), rgbs = m.pal.map((s) => s.rgb), got: { what: string; rgb: RGB; at: number; patches: number }[] = [];
    b.keep.forEach((k) => { const f = find(m, L, k, horizon); if (!f) { notes.push(`Nothing found at ${k.what}. Point at its middle.`); return; } const at = rgbs.length; let n = 0; f.parts.forEach((c) => c.forEach((i) => { if (map[i] < m.pal.length) { map[i] = at; n++; } })); if (!n) { notes.push(`${k.what} is the same patch as an earlier one.`); return; } rgbs.push(f.rgb); got.push({ what: k.what, rgb: f.rgb, at, patches: f.parts.length }); });
    if (got.length) {
      const cnt = rgbs.map(() => 0); map.forEach((c) => cnt[c]++);
      // A few stray cells of an old color are not a color any more.
      const dead = cnt.map((n, i) => i < m.pal.length && n < map.length * 0.002 && n < m.pal[i].share * map.length * 0.5);
      if (dead.some(Boolean)) map.forEach((c, i) => { if (dead[c]) { let q = 0, d = 9; rgbs.forEach((r, j) => { const v = dead[j] || !cnt[j] ? 9 : dist(toLab(...r), m.pal[c].lab); if (v < d) { d = v; q = j; } }); map[i] = q; } });
      const order = rgbs.map((_, i) => i).filter((i) => map.includes(i)), size = rgbs.map(() => 0); map.forEach((c) => size[c]++); order.sort((a, z) => size[z] - size[a]);
      const px = m.px; m = build(m.name, m.w, m.h, map, rgbs, px); m.seed = m0.seed;
      got.forEach((g) => { const i = order.indexOf(g.at); if (i < 0) return; m.pal[i].name = g.what; keep.push({ what: g.what, rgb: g.rgb, share: m.pal[i].share, patches: g.patches, i }); });
    }
  }
  const mean = m.pal.reduce((s, p) => s + p.L * p.share, 0), edge = density(m), busy = b?.busy ?? (([0.05, 0.12, 0.2, 0.3].filter((v) => edge >= v).length + 1) as 1 | 2 | 3 | 4 | 5);
  return { m, notes, look: { goal: b?.goal ?? (m.blobs.length > 100 ? "scatter" : "place"), time: b?.time ?? (mean < 0.42 || theme === "city" || theme === "space" ? "night" : "day"), air: b?.air ?? "clear", light: b?.light ?? "top", busy, max: [6, 12, 24, 40, 70][busy - 1], horizon, keep } };
}
export function density(m: Model) { let n = 0; for (let y = 0; y < m.h - 1; y++) for (let x = 0; x < m.w - 1; x++) { const i = y * m.w + x; if (m.map[i] !== m.map[i + 1]) n++; if (m.map[i] !== m.map[i + m.w]) n++; } return n / (m.w * m.h); }
export const plain = (s: Swatch) => colorName(s.lab);
