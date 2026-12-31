import type { Lay, Plate, Step } from "./plate.ts";
import { mul, type M, type Mark } from "./shapes.ts";

/** Everything you can change about a sheet. */
export type Look = { step: Step; turn: number; pull: [number, number, number, number]; across: number; lay: Lay; reg: number; wear: number; cut: number; inks: string[] };
export type Box = { x: number; y: number; w: number; h: number };
/** One moment of a page, in CSS pixels. `pulled` is how far each ink has gone down the sheet, 0-1. */
export type Shot = { W: number; H: number; dpr: number; at: [number, number]; time: number; pulled?: number[]; label?: Box; field?: Box; pan?: [number, number]; lift?: number };

export const rgb = (c: string): [number, number, number] => [0, 2, 4].map((i) => parseInt(c.slice(1 + i, 3 + i), 16)) as [number, number, number];
export const light = (c: string) => { const [r, g, b] = rgb(c); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
/** The ink that stands out most from the paper, for type and rules. */
export const dark = (inks: string[]) => inks.slice(1).reduce((a, c) => (Math.abs(light(c) - light(inks[0])) > Math.abs(light(a) - light(inks[0])) ? c : a));
// OKLab: equal steps look equal, in lightness and in hue.
const lab = (c: number[]) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), l = Math.cbrt(0.4122215 * r + 0.5363325 * g + 0.0514460 * b), m = Math.cbrt(0.2119035 * r + 0.6806995 * g + 0.1073970 * b), s = Math.cbrt(0.0883025 * r + 0.2817188 * g + 0.6299787 * b); return [0.2104543 * l + 0.7936178 * m - 0.0040720 * s, 1.9779985 * l - 2.4285922 * m + 0.4505937 * s, 0.0259040 * l + 0.7827718 * m - 0.8086758 * s]; };
const unlab = ([L, a, b]: number[]) => { const l = (L + 0.3963378 * a + 0.2158038 * b) ** 3, m = (L - 0.1055613 * a - 0.0638542 * b) ** 3, s = (L - 0.0894842 * a - 1.2914855 * b) ** 3; return [4.0767417 * l - 3.3077116 * m + 0.2309699 * s, -1.2684380 * l + 2.6097574 * m - 0.3413194 * s, -0.0041961 * l - 0.7034186 * m + 1.7076147 * s].map((v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); };
const gap = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
/** How different two colors look. Black and white are 1 apart. */
export const apart = (a: number[], b: number[]) => gap(lab(a), lab(b));
const lum = (c: number[]) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** How well one color reads on another, from 1 to 21. Small type needs 7. */
export const reads = (a: string, b: string) => { const x = lum(rgb(a)), y = lum(rgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const said = new Map<string, string>();
/** An ink made deep enough, or light enough, to read on the paper. It keeps its hue. */
export function legible(ink: string, paper: string, want: number): string {
  const key = ink + paper + want, had = said.get(key); if (had) return had; const [L, a, b] = lab(rgb(ink)), down = reads("#000000", paper) >= reads("#ffffff", paper); let best = ink;
  for (let k = 0; k <= 50 && reads(best, paper) < want; k++) { const l = down ? L * (1 - k / 50) : L + (1 - L) * (k / 50); let f = 1, c = unlab([l, a, b]); while (f > 0 && c.some((v) => !(v >= -0.5 && v <= 255.5))) { f = Math.max(0, f - 0.05); c = unlab([l, a * f, b * f]); } best = `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`; }
  if (said.size > 2000) said.clear(); said.set(key, best); return best;
}
/** The label has one paper and one ink on every plate, so its type always reads. The palette shows only in its trim, icons, dabs and tape. */
export const CARD = "#f7f0e0", INK = "#231f1b";
/** The palette color that trims the label. */
export const trim = (inks: string[]) => legible(dark(inks), CARD, 3);
/** The color of lines and type that lie straight on the sheet: the ink that stands out most, taken as far as small type needs. */
export const type = (inks: string[]) => legible(dark(inks), inks[0], 7);
/** The table to lay loose inks on. It takes a hue from the palette, or the hue across from one, and the lightness that keeps the faintest ink clearest. It is never near black. */
export function table(inks: string[]) {
  const all = inks.map((c) => lab(rgb(c))), [paper, ...on] = all, hues = all.filter((c) => Math.hypot(c[1], c[2]) > 0.02).map((c) => Math.atan2(c[2], c[1])).flatMap((h) => [h, h + Math.PI]); if (!hues.length) hues.push(1.4);
  let best = [128, 128, 128], most = -1;
  // A stronger color comes in only when the inks are grays that fill the whole range.
  for (const Cs of [[0.015, 0.03, 0.05, 0.08], [0.1]]) if (most < 0.115) for (let L = 0.34; L < 0.9; L += 0.02) for (const C of Cs) for (const h of hues) { const q = [L, C * Math.cos(h), C * Math.sin(h)], c = unlab(q); if (c.some((v) => !(v >= 0 && v <= 255))) continue; const k = Math.min(0.32, ...on.map((i) => gap(i, q)), gap(paper, q) * 2.5) - 0.15 * C; if (k > most) { most = k; best = c.map(Math.round); } }
  const least = (v: number) => Math.min(apart(best, [v, v, v]), apart(rgb(inks[0]), [v, v, v]));
  return { color: `rgb(${best.join()})`, line: least(255) > least(0) ? "#fff" : "#000", rgb: best };
}
/** Ink on light paper is clear, so a second ink darkens the first. On dark paper the inks are body colors, and the last one covers. */
export const clear = (inks: string[]) => light(inks[0]) > 0.5;

export type Grid = { subs: M[]; lat: [number, number, number, number] };
/** The copies in one repeat, and the two steps they repeat by. */
export function grid(p: Plate, L: Pick<Look, "step" | "turn" | "pull">): Grid {
  const { w, h } = p, a = (L.turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), cx = w / 2, cy = h / 2, own: M = [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
  let subs: M[] = [own], lat: Grid["lat"] = [w, 0, 0, h];
  if (L.step === "own" && p.lat) lat = [...p.lat];
  if (L.step === "drop") lat = [w, h / 2, 0, h];
  if (L.step === "brick") lat = [w, 0, w / 2, h];
  if (L.step === "mirror") { subs = ([[1, 0, 0, 1, 0, 0], [-1, 0, 0, 1, 2 * w, 0], [1, 0, 0, -1, 0, 2 * h], [-1, 0, 0, -1, 2 * w, 2 * h]] as M[]).map((m) => mul(m, own)); lat = [2 * w, 0, 0, 2 * h]; }
  if (L.step === "turn") { const S = Math.max(w, h), q: M = mul([1, 0, 0, 1, (S - w) / 2, (S - h) / 2], own); subs = ([[1, 0, 0, 1, 0, 0], [0, 1, -1, 0, 2 * S, 0], [-1, 0, 0, -1, 2 * S, 2 * S], [0, -1, 1, 0, 0, 2 * S]] as M[]).map((m) => mul(m, q)); lat = [2 * S, 0, 0, 2 * S]; }
  const [ax, ay, bx, by] = lat, [q, r, u, v] = L.pull; return { subs, lat: [q * ax + r * bx, q * ay + r * by, u * ax + v * bx, u * ay + v * by] };
}
/** Pixels to one unit of the block. The page is taken as a portrait, so a wide window shows more repeats and not bigger ones. */
export const scaleOf = (p: Plate, L: Pick<Look, "across">, W: number, H: number) => Math.min(W, H * 1.15) / (L.across * p.w);

export const inv = (m: M): M => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
export const at = (m: M, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const ids = new WeakMap<object, number>(); let last = 0;
/** A number for each drawing of a plate, so a cut block is never taken for the one before it. */
export const uid = (o: object) => { let n = ids.get(o); if (!n) ids.set(o, (n = ++last)); return n; };

// How far the cuts of a plate reach past its block. The browser measures it once.
const reaches = new WeakMap<Plate, Box>();
function reach(p: Plate): Box { const had = reaches.get(p); if (had) return had; const b = extent(p.marks), x = Math.min(0, b.x), y = Math.min(0, b.y), o = { x, y, w: Math.max(p.w, b.x + b.w) - x, h: Math.max(p.h, b.y + b.h) - y }; reaches.set(p, o); return o; }
/** The box around some marks. */
export function extent(ms: Mark[]): Box {
  const el = <T extends SVGElement>(n: string) => document.createElementNS("http://www.w3.org/2000/svg", n) as T, s = el<SVGSVGElement>("svg"), g = el<SVGGElement>("g"); let pad = 0;
  for (const k of ms) { const q = el<SVGPathElement>("path"); q.setAttribute("d", k.d); if (k.m) q.setAttribute("transform", `matrix(${k.m.join(" ")})`); pad = Math.max(pad, ((k.w ?? 0) / 2) * Math.max(1e-3, k.m ? Math.sqrt(Math.abs(k.m[0] * k.m[3] - k.m[1] * k.m[2])) : 1)); g.append(q); }
  s.style.cssText = "position:absolute;visibility:hidden"; s.append(g); document.body.append(s); const b = g.getBBox(); s.remove(); return { x: b.x - pad, y: b.y - pad, w: b.width + 2 * pad, h: b.height + 2 * pad };
}
/** Every copy that touches the box, as a matrix for the block. */
export function copies(p: Plate, g: Grid, box: Box): M[] {
  const [ax, ay, bx, by] = g.lat, D = ax * by - ay * bx, r = reach(p), out: M[] = [];
  for (const m of g.subs) {
    const c = [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]), xs = c.map((q) => q[0]), ys = c.map((q) => q[1]), x0 = box.x - Math.max(...xs), x1 = box.x + box.w - Math.min(...xs), y0 = box.y - Math.max(...ys), y1 = box.y + box.h - Math.min(...ys);
    const st = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [(x * by - y * bx) / D, (y * ax - x * ay) / D]), I = st.map((q) => q[0]), J = st.map((q) => q[1]);
    for (let j = Math.floor(Math.min(...J)); j <= Math.ceil(Math.max(...J)); j++) for (let i = Math.floor(Math.min(...I)); i <= Math.ceil(Math.max(...I)); i++) { const x = i * ax + j * bx, y = i * ay + j * by; if (x >= x0 && x <= x1 && y >= y0 && y <= y1) out.push(mul([1, 0, 0, 1, x, y], m)); }
  }
  return out;
}

type Mask = { c: HTMLCanvasElement; x: CanvasRenderingContext2D };
const paths = new Map<string, Path2D>();
export const pathOf = (d: string) => { let q = paths.get(d); if (!q) { if (paths.size > 6000) paths.clear(); paths.set(d, (q = new Path2D(d))); } return q; };
/** Cuts one white mask for each ink. Each cut goes down on every copy before the next one, so a block that leans over its edge is never hidden by its neighbor. */
export function masks(p: Plate, all: M[], W: number, H: number, cv: Mask[] = []): Mask[] {
  const n = p.inks.length - 1; while (cv.length < n) { const c = document.createElement("canvas"); cv.push({ c, x: c.getContext("2d")! }); }
  const on = cv.slice(0, n); for (const { c, x } of on) { if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, W, H); x.fillStyle = x.strokeStyle = "#fff"; x.lineCap = x.lineJoin = "round"; }
  if (p.ground) on[p.ground - 1].x.fillRect(0, 0, W, H);
  for (const k of p.marks) { const q = pathOf(k.d), ms = k.m ? all.map((m) => mul(m, k.m!)) : all; on.forEach(({ x }, i) => { if (i + 1 !== k.i && k.over) return; x.globalCompositeOperation = i + 1 === k.i ? "source-over" : "destination-out"; if (k.w) x.lineWidth = k.w; for (const m of ms) { x.setTransform(...m); if (k.w) x.stroke(q); else x.fill(q); } }); }
  return on;
}

const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray cuts; uniform vec2 size, at, pan; uniform float dpr, k, unit, reg, wear, cut, time, around, lift, film; uniform mat2 inv; uniform vec2 first; uniform int count, lay;
uniform vec3 ink[7]; uniform float pulled[7], speck[7]; uniform vec4 label, field; uniform vec3 rule, card, type, edge; uniform float ruled;
out vec4 o;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
float box(vec2 p, vec4 b) { vec2 d = abs(p - b.xy - b.zw * .5) - b.zw * .5; return max(d.x, d.y); }
vec2 place(vec2 p) {
  vec2 c = size * .5, q = p - c;
  if (lay == 1) q += vec2(sin(q.y / 92. + time * .55) * 15. + sin(q.y / 41. - time * .3) * 5., sin(q.x / 118. + time * .42) * 19. + sin((q.x + q.y) / 60. + time * .25) * 5.);
  if (lay == 2) { vec2 d = p - at; float R = min(size.x, size.y) * .46, r = length(d) / R; if (r < 1.) { float z = sqrt(1. - r * r); q = at + d * mix(1., .36 + .3 * r * r, smoothstep(0., .55, z)) * (1. + .0 * z) - c; q = mix(p - c, q, smoothstep(1., .9, r)); } }
  if (lay == 3) { float r = max(length(q), .5), a = atan(q.x, -q.y); float u = a / 6.2831853 * around + time * .035, v = -log(r / 220.) * around / 6.2831853; return inv * (first * u + vec2(-first.y, first.x) * v); }
  return inv * ((q - pan) / k);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr, g = p / unit;
  float fine = n2(g * .95) * .6 + n2(g * 2.1 + 9.) * .4, slow = n2(g * .012) * .5 + n2(g * .045 + 5.) * .5;
  vec2 bend = (vec2(n2(g * .085 + 3.), n2(g * .085 + 71.)) - .5) * cut * 7. + (vec2(n2(g * .32 + 13.), n2(g * .32 + 31.)) - .5) * cut * 3.2;
  vec2 st = place(p), gx = dFdx(st) * dpr, gy = -dFdy(st) * dpr; if (lay == 3) { gx.x -= round(gx.x / dpr) * dpr; gy.x -= round(gy.x / dpr) * dpr; }
  vec3 bare = ink[0] * (1. + (fine - .5) * .055 + (slow - .5) * .05), c = bare;
  float shown = clamp(.5 - box(p + bend * .5 * unit, field) * dpr, 0., 1.) * clamp(.5 + box(p, label) * dpr, 0., 1.);
  for (int i = 1; i < count; i++) {
    float f = float(i), a6 = f * 2.4 + .6, m = n2(g * .03 + f * 17.);
    vec2 off = (vec2(cos(a6), sin(a6)) * (reg * 5.5 + (1. - pulled[i]) * 9.) + bend) * unit;
    float a = textureGrad(cuts, vec3(st + gx * off.x + gy * off.y, f - 1.), gx / dpr, gy / dpr).r;
    a = smoothstep(.2, .8, a) * shown;
    if (speck[i] >= 0.) a *= clamp((speck[i] - n2(g * 1.25 + f * 40.) * .75 - h2(floor(g * 1.6)) * .25) * 7. + .5, 0., 1.);
    float worn = clamp((fine * .62 + m * .3 + slow * .22 - (.99 - wear * .4)) * 8., 0., 1.);
    a *= 1. - worn * .88; a *= smoothstep(0., .035, pulled[i] * 1.1 - p.y / size.y - (n2(vec2(p.x * .02, f * 9.)) - .5) * .05);
    vec3 e = min(ink[i] * (1. + (m - .5) * wear * .26), 1.); c = mix(c, film > 0. ? e * c / bare : e, a);
  }
  if (lift > 0.) { float d = box(p - vec2(1., 4.) - vec2(2., 9.) * lift, label), e = box(p, label); c *= 1. - clamp(.5 + e * dpr, 0., 1.) * (.34 * exp(-max(d, 0.) / (5. + 13. * lift)) + .22 * exp(-max(e, 0.) / 1.6)); }
  if (ruled > 0.) {
    c = mix(c, card * (1. + (fine - .5) * .05 + (slow - .5) * .035), clamp(.5 - box(p, label) * dpr, 0., 1.));
    vec2 q = p + bend * .32; float d = box(q, label), l = 0., worn = ruled * (1. - clamp((fine + slow * .3 - (1.02 - wear * .3)) * 6., 0., .8));
    c = mix(c, edge, worn * clamp(.5 + (2. - abs(d + 11.)) * dpr, 0., 1.)); c = mix(c, type, worn * clamp(.5 + (.55 - abs(d + 17.)) * dpr, 0., 1.));
    if (field.x > 0.) { float t = box(q, field); l = max(clamp(.5 + (1.7 - abs(t - 9.)) * dpr, 0., 1.), clamp(.5 + (.5 - abs(t - 15.)) * dpr, 0., 1.)); }
    c = mix(c, rule, l * worn);
  }
  o = vec4(c, 1.);
}`;
const LAYS: Lay[] = ["flat", "ripple", "dome", "wheel"];
const MOST = 6;

/** The press. It cuts one repeat of a plate into a mask for each ink, then prints any page of it many times a second. */
export class Press {
  private gl: WebGL2RenderingContext; private prog: WebGLProgram; private at = new Map<string, WebGLUniformLocation | null>(); private held = ""; private lat: Grid["lat"] = [1, 0, 0, 1];
  private cv: Mask[] = []; private side = 0; private tex: WebGLTexture | null = null;
  readonly canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas; const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!gl) throw new Error("This browser has no WebGL 2, which the press needs."); this.gl = gl;
    const pr = (this.prog = gl.createProgram()!); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader"); gl.attachShader(pr, sh); }
    gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  }
  private u(n: string) { if (!this.at.has(n)) this.at.set(n, this.gl.getUniformLocation(this.prog, n)); return this.at.get(n)!; }
  /** Cuts the masks again, when the block or its step changed. */
  private cutPlate(p: Plate, L: Look, side: number) {
    const key = [uid(p), L.step, L.turn, ...L.pull, side].join(); if (key === this.held) return; this.held = key;
    const gl = this.gl, g = grid(p, L), [ax, ay, bx, by] = (this.lat = g.lat), D = ax * by - ay * bx, S = side, to: M = [(by / D) * S, (-ay / D) * S, (-bx / D) * S, (ax / D) * S, 0, 0];
    // The cell is a slanted box, so the copies are the ones that touch its bounds.
    const xs = [0, ax, bx, ax + bx], ys = [0, ay, by, ay + by], box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }, all = copies(p, g, box).map((m) => mul(to, m));
    const on = masks(p, all, S, S, this.cv);
    if (this.side !== S) {
      this.side = S; gl.deleteTexture(this.tex); gl.bindTexture(gl.TEXTURE_2D_ARRAY, (this.tex = gl.createTexture())); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(S) + 1, gl.R8, S, S, MOST);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension("EXT_texture_filter_anisotropic"); if (e) gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); on.forEach(({ c }, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RED, gl.UNSIGNED_BYTE, c)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  }
  /** Gives the graphics memory back. A browser allows only a few presses at once. */
  free() { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
  print(p: Plate, L: Look, s: Shot, side = 0) {
    const gl = this.gl, w = Math.round(s.W * s.dpr), h = Math.round(s.H * s.dpr), k = scaleOf(p, L, s.W, s.H); if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const la = grid(p, L).lat, need = Math.max(Math.hypot(la[0], la[1]), Math.hypot(la[2], la[3])) * k * s.dpr * (L.lay === "wheel" || L.lay === "dome" ? 2 : 1.3);
    this.cutPlate(p, L, side || 2 ** Math.max(9, Math.min(11, Math.ceil(Math.log2(need)))));
    const [ax, ay, bx, by] = this.lat, D = ax * by - ay * bx, A = Math.hypot(ax, ay), n = p.inks.length, f = (c: string) => rgb(c).map((v) => v / 255), box = (b: Box | undefined, d: number[]) => (b ? [b.x, b.y, b.w, b.h] : d);
    gl.viewport(0, 0, w, h); gl.uniform2f(this.u("size"), s.W, s.H); gl.uniform2f(this.u("at"), ...s.at); gl.uniform2f(this.u("pan"), ...(s.pan ?? [0, 0] as [number, number]));
    const one = { dpr: s.dpr, k, unit: Math.max(0.3, Math.min(1.15, s.H / 900)), reg: L.reg, wear: L.wear, cut: L.cut, time: s.time, around: Math.max(3, Math.round((2 * Math.PI * 0.32 * Math.min(s.W, s.H)) / (k * A))), ruled: s.label ? 1 : 0, lift: s.lift ?? 0, film: clear(L.inks) ? 1 : 0 }; for (const [q, v] of Object.entries(one)) gl.uniform1f(this.u(q), v);
    gl.uniformMatrix2fv(this.u("inv"), false, [by / D, -ay / D, -bx / D, ax / D]); gl.uniform2f(this.u("first"), ax, ay); gl.uniform1i(this.u("count"), n); gl.uniform1i(this.u("lay"), LAYS.indexOf(L.lay));
    gl.uniform3fv(this.u("ink"), L.inks.flatMap(f)); gl.uniform1fv(this.u("pulled"), Array.from({ length: 7 }, (_, i) => s.pulled?.[i] ?? 1)); gl.uniform1fv(this.u("speck"), Array.from({ length: 7 }, (_, i) => p.speck?.[i] ?? -1));
    gl.uniform4fv(this.u("label"), box(s.label, [-999, -999, 1, 1])); gl.uniform4fv(this.u("field"), box(s.field, [-60, -60, s.W + 120, s.H + 120])); gl.uniform3fv(this.u("rule"), f(type(L.inks))); gl.uniform3fv(this.u("card"), f(CARD)); gl.uniform3fv(this.u("type"), f(INK)); gl.uniform3fv(this.u("edge"), f(trim(L.inks)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

const f = (v: number) => +v.toFixed(3);
/** The clean drawing as SVG, flat and without wear. `size` is the real size to write on it, such as "20cm". */
export function svg(p: Plate, inks: string[], g: Grid, box: Box, size: [string, string]) {
  const all = copies(p, g, box), paper = rgb(inks[0]), film = (c: string) => `rgb(${rgb(c).map((v, i) => Math.min(255, Math.round((v / Math.max(1, paper[i])) * 255))).join()})`;
  const cut = (q: Mark, i: number) => { const c = q.over && clear(inks) ? film(inks[q.i]) : inks[q.i]; return `<path id="c${i}" d="${q.d}"${q.m ? ` transform="matrix(${q.m.map(f).join(" ")})"` : ""} ${q.w ? `fill="none" stroke="${c}" stroke-width="${q.w}" stroke-linecap="round" stroke-linejoin="round"` : `fill="${c}"`}/>`; };
  const body = p.marks.map((q, i) => `<g class="ink-${q.i}"${q.over && clear(inks) ? ' style="mix-blend-mode:multiply"' : ""}>${all.map((m) => `<use href="#c${i}" transform="matrix(${m.map(f).join(" ")})"/>`).join("")}</g>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[box.x, box.y, box.w, box.h].map(f).join(" ")}" width="${size[0]}" height="${size[1]}"><defs>${p.marks.map(cut).join("")}</defs><rect x="${f(box.x)}" y="${f(box.y)}" width="${f(box.w)}" height="${f(box.h)}" fill="${inks[p.ground ?? 0]}"/>${body}</svg>`;
}
