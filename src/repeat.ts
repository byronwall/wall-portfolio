import type { Plate } from "./plate.ts";
import { clear, copies, grid, masks, rgb, svg, type Grid, type Look } from "./press.ts";
import { mul, type M } from "./shapes.ts";

/** The smallest upright rectangle that repeats edge to edge. Most plates step on a slant, so the rectangle holds several blocks. `off` is how far a block had to move for the edges to meet, as a part of the block. */
export type Repeat = { w: number; h: number; blocks: number; off: number; g: Grid };
export function repeat(p: Plate, L: Pick<Look, "step" | "turn" | "pull">): Repeat {
  const g = grid(p, L), [ax, ay, bx, by] = g.lat, V: { m: number; n: number; x: number; y: number }[] = [], N = 14;
  for (let m = -N; m <= N; m++) for (let n = -N; n <= N; n++) if (m || n) V.push({ m, n, x: m * ax + n * bx, y: m * ay + n * by });
  let best = { cost: Infinity, a: V[0], b: V[0], cells: 1 };
  for (const lean of [0.03, 0.1, 0.5]) {
    const A = V.filter((v) => v.x > 0 && Math.abs(v.y) < lean * v.x), B = V.filter((v) => v.y > 0 && Math.abs(v.x) < lean * v.y);
    // A few more blocks are worth it when they keep every block nearer to its place.
    for (const a of A) for (const b of B) { const cells = Math.abs(a.m * b.n - a.n * b.m), cost = cells * (1 + ((Math.abs(a.y) + Math.abs(b.x)) / (0.03 * Math.min(p.w, p.h))) ** 2); if (cells && cost < best.cost) best = { cost, a, b, cells }; }
    if (best.cost < 60) break;
  }
  const { a, b, cells } = best, D = a.x * b.y - a.y * b.x, W = a.x, H = b.y, subs: M[] = []; let off = 0;
  for (let m = -2 * N; m <= 2 * N; m++) for (let n = -2 * N; n <= 2 * N; n++) { const x = m * ax + n * bx, y = m * ay + n * by, u = (x * b.y - y * b.x) / D, v = (y * a.x - x * a.y) / D; if (u > -1e-6 && u < 1 - 1e-6 && v > -1e-6 && v < 1 - 1e-6) { off = Math.max(off, Math.hypot(u * W - x, v * H - y) / Math.min(p.w, p.h)); for (const s of g.subs) subs.push(mul([1, 0, 0, 1, u * W, v * H], s)); } }
  return { w: W, h: H, blocks: cells * g.subs.length, off, g: { subs, lat: [W, 0, 0, H] } };
}
const cv = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return { c, x: c.getContext("2d")! }; };
const plates = (p: Plate, r: Repeat, W: number, H: number) => masks(p, copies(p, r.g, { x: 0, y: 0, w: r.w, h: r.h }).map((m) => mul([W / r.w, 0, 0, H / r.h, 0, 0], m)), W, H);
const tint = (m: HTMLCanvasElement, color: string) => { const t = cv(m.width, m.height); t.x.drawImage(m, 0, 0); t.x.globalCompositeOperation = "source-in"; t.x.fillStyle = color; t.x.fillRect(0, 0, m.width, m.height); return t.c; };
/** The repeat in flat color, with the press's own rule for one ink on another. It works in bands, because a large repeat is too big to hold at once. */
export function tile(p: Plate, inks: string[], r: Repeat, W: number, H: number, ms = plates(p, r, W, H)) {
  const o = cv(W, H), cs = inks.map(rgb), film = clear(inks);
  for (let y = 0; y < H; y += 256) { const h = Math.min(256, H - y), im = new ImageData(W, h), d = im.data, on = ms.map(({ x }) => x.getImageData(0, y, W, h).data); for (let i = 0; i < d.length; i += 4) { for (let q = 0; q < 3; q++) { let c = cs[0][q]; for (let k = 0; k < on.length; k++) { const a = on[k][i + 3] / 255; if (a) { const e = cs[k + 1][q]; c += ((film ? (e * c) / Math.max(1, cs[0][q]) : e) - c) * a; } } d[i + q] = c; } d[i + 3] = 255; } o.x.putImageData(im, 0, y); }
  return o.c;
}
const sep = (m: HTMLCanvasElement) => { const o = cv(m.width, m.height); o.x.fillStyle = "#fff"; o.x.fillRect(0, 0, m.width, m.height); o.x.drawImage(tint(m, "#000"), 0, 0); return o.c; };

const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b: Uint8Array) => { let c = ~0; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
const text = (s: string) => new TextEncoder().encode(s), join = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, b) => n + b.length, 0)); let i = 0; for (const b of a) { o.set(b, i); i += b.length; } return o; };
const u32 = (n: number, little = false) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, little); return b; }, u16 = (n: number, little = false) => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, n, little); return b; };
/** A PNG that knows its real size, so it opens at the right scale in a layout program. */
async function png(c: HTMLCanvasElement, dpi: number) {
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png")); if (!blob) throw new Error("The picture is too large for this browser."); const b = new Uint8Array(await blob.arrayBuffer()), m = Math.round(dpi / 0.0254), k = join(text("pHYs"), u32(m), u32(m), Uint8Array.of(1)); return join(b.subarray(0, 33), u32(9), k, u32(crc(k)), b.subarray(33));
}
/** The inks as an Adobe swatch file. */
function ase(inks: string[], name: string) {
  const f32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setFloat32(0, n); return b; };
  const block = (c: string, i: number) => { const n = `${name}, ${i ? `ink ${i}` : "paper"}\0`, d = join(u16(n.length), ...[...n].map((q) => u16(q.charCodeAt(0))), text("RGB "), ...rgb(c).map((v) => f32(v / 255)), u16(1)); return join(u16(1), u32(d.length), d); };
  return join(text("ASEF"), u16(1), u16(0), u32(inks.length), ...inks.map(block));
}
/** A plain zip. The pictures in it are packed already. */
function zip(files: [string, Uint8Array][]) {
  const body: Uint8Array[] = [], dir: Uint8Array[] = []; let at = 0;
  for (const [n, b] of files) { const nm = text(n), c = crc(b), h = join(u16(20, true), u16(0x800, true), u16(0, true), u16(0, true), u16(0x5c21, true), u32(c, true), u32(b.length, true), u32(b.length, true), u16(nm.length, true), u16(0, true)), l = join(u32(0x04034b50, true), h, nm, b); dir.push(join(u32(0x02014b50, true), u16(20, true), h, u16(0, true), u16(0, true), u16(0, true), u32(0, true), u32(at, true), nm)); body.push(l); at += l.length; }
  const d = join(...dir); return join(...body, d, u32(0x06054b50, true), u16(0, true), u16(0, true), u16(files.length, true), u16(files.length, true), u32(d.length, true), u32(at, true), u16(0, true));
}
export type Size = { W: number; H: number; dpi: number; cm: [number, number] };
/** The real size of the repeat, when one block is `cm` wide. A very large one gets fewer dots, not a smaller sheet. */
export function sized(p: Plate, r: Repeat, cm: number, dpi: number): Size { const w = (r.w / p.w) * cm, h = (r.h / p.w) * cm, most = Math.min(10000 / Math.max(w, h), Math.sqrt(48e6 / (w * h))) * 2.54, d = Math.min(dpi, Math.floor(most)); return { W: Math.max(1, Math.round((w / 2.54) * d)), H: Math.max(1, Math.round((h / 2.54) * d)), dpi: d, cm: [w, h] }; }
export type Kind = "tile" | "drawing" | "plates" | "swatches" | "all";
export async function pack(kind: Kind, p: Plate, inks: string[], r: Repeat, s: Size): Promise<[string, Blob]> {
  const n = p.id, ms = kind === "drawing" || kind === "swatches" ? [] : plates(p, r, s.W, s.H), files: [string, Uint8Array][] = [];
  if (kind === "tile" || kind === "all") files.push([`${n}-repeat.png`, await png(tile(p, inks, r, s.W, s.H, ms), s.dpi)]);
  if (kind === "drawing" || kind === "all") files.push([`${n}-repeat.svg`, text(svg(p, inks, r.g, { x: 0, y: 0, w: r.w, h: r.h }, [`${s.cm[0].toFixed(3)}cm`, `${s.cm[1].toFixed(3)}cm`]))]);
  if (kind === "plates" || kind === "all") for (const [i, m] of ms.entries()) files.push([`separations/${n}-ink-${i + 1}-${inks[i + 1].slice(1)}.png`, await png(sep(m.c), s.dpi)]);
  if (kind === "swatches" || kind === "all") files.push([`${n}-inks.ase`, ase(inks, p.name)]);
  const one = files.length === 1 && kind !== "plates", [name, b] = one ? files[0] : ([`${n}${kind === "plates" ? "-separations" : ""}.zip`, zip(files)] as const);
  return [name, new Blob([b as BlobPart], { type: name.endsWith("svg") ? "image/svg+xml" : name.endsWith("png") ? "image/png" : "application/octet-stream" })];
}
