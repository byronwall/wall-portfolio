import type { Lay, Plate, Step } from "./plate.ts";
import { mul, type M, type Mark } from "./shapes.ts";

/** Everything you can change about a sheet. */
export type Look = { step: Step; turn: number; slip: number; drop: number; across: number; lay: Lay; reg: number; wear: number; cut: number; inks: string[] };
export type Box = { x: number; y: number; w: number; h: number };
/** One moment of a page, in CSS pixels. `pulled` is how far each ink has gone down the sheet, 0-1. */
export type Shot = { W: number; H: number; dpr: number; at: [number, number]; time: number; pulled?: number[]; label?: Box; field?: Box };

export const rgb = (c: string): [number, number, number] => [0, 2, 4].map((i) => parseInt(c.slice(1 + i, 3 + i), 16)) as [number, number, number];
export const light = (c: string) => { const [r, g, b] = rgb(c); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
/** The darkest ink, for type and rules. */
export const dark = (inks: string[]) => inks.slice(1).reduce((a, c) => (light(c) < light(a) ? c : a));

type Grid = { subs: M[]; lat: [number, number, number, number] };
/** The copies in one repeat, and the two steps they repeat by. */
export function grid(p: Plate, L: Pick<Look, "step" | "turn" | "slip" | "drop">): Grid {
  const { w, h } = p, a = (L.turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), cx = w / 2, cy = h / 2, own: M = [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
  let subs: M[] = [own], lat: Grid["lat"] = [w, 0, 0, h];
  if (L.step === "own" && p.lat) lat = [...p.lat];
  if (L.step === "drop") lat = [w, h / 2, 0, h];
  if (L.step === "brick") lat = [w, 0, w / 2, h];
  if (L.step === "mirror") { subs = ([[1, 0, 0, 1, 0, 0], [-1, 0, 0, 1, 2 * w, 0], [1, 0, 0, -1, 0, 2 * h], [-1, 0, 0, -1, 2 * w, 2 * h]] as M[]).map((m) => mul(m, own)); lat = [2 * w, 0, 0, 2 * h]; }
  if (L.step === "turn") { const S = Math.max(w, h), q: M = mul([1, 0, 0, 1, (S - w) / 2, (S - h) / 2], own); subs = ([[1, 0, 0, 1, 0, 0], [0, 1, -1, 0, 2 * S, 0], [-1, 0, 0, -1, 2 * S, 2 * S], [0, -1, 1, 0, 0, 2 * S]] as M[]).map((m) => mul(m, q)); lat = [2 * S, 0, 0, 2 * S]; }
  lat[2] += L.slip * lat[0]; lat[1] += L.drop * lat[3];
  return { subs, lat };
}
/** Pixels to one unit of the block. The page is taken as a portrait, so a wide window shows more repeats and not bigger ones. */
export const scaleOf = (p: Plate, L: Pick<Look, "across">, W: number, H: number) => Math.min(W, H * 1.15) / (L.across * p.w);

// How far the cuts of a plate reach past its block. The browser measures it once.
const reaches = new WeakMap<Plate, Box>();
function reach(p: Plate): Box {
  const had = reaches.get(p); if (had) return had;
  const el = <T extends SVGElement>(n: string) => document.createElementNS("http://www.w3.org/2000/svg", n) as T, s = el<SVGSVGElement>("svg"), g = el<SVGGElement>("g"); let pad = 0;
  for (const k of p.marks) { const q = el<SVGPathElement>("path"); q.setAttribute("d", k.d); if (k.m) q.setAttribute("transform", `matrix(${k.m.join(" ")})`); pad = Math.max(pad, k.w ?? 0); g.append(q); }
  s.style.cssText = "position:absolute;visibility:hidden"; s.append(g); document.body.append(s); const b = g.getBBox(); s.remove();
  const o = { x: b.x - pad, y: b.y - pad, w: b.width + 2 * pad, h: b.height + 2 * pad }; reaches.set(p, o); return o;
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

const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray cuts; uniform vec2 size, at; uniform float dpr, k, unit, reg, wear, cut, time, around, high; uniform mat2 inv; uniform int count, lay;
uniform vec3 ink[7]; uniform float pulled[7], speck[7]; uniform vec4 label, field; uniform vec3 rule; uniform float ruled;
out vec4 o;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
float box(vec2 p, vec4 b) { vec2 d = abs(p - b.xy - b.zw * .5) - b.zw * .5; return max(d.x, d.y); }
vec2 place(vec2 p) {
  vec2 c = size * .5, q = p - c;
  if (lay == 1) q += vec2(sin(q.y / 92. + time * .55) * 15. + sin(q.y / 41. - time * .3) * 5., sin(q.x / 118. + time * .42) * 19. + sin((q.x + q.y) / 60. + time * .25) * 5.);
  if (lay == 2) { vec2 d = p - at; float R = min(size.x, size.y) * .46, r = length(d) / R; if (r < 1.) { float z = sqrt(1. - r * r); q = at + d * mix(1., .36 + .3 * r * r, smoothstep(0., .55, z)) * (1. + .0 * z) - c; q = mix(p - c, q, smoothstep(1., .9, r)); } }
  if (lay == 3) { float r = max(length(q), .5), a = atan(q.x, -q.y); return vec2(a / 6.2831853 * around + time * .035, -log(r / 220.) * around / 6.2831853 * high); }
  return inv * (q / k);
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
    vec3 e = min(ink[i] * (1. + (m - .5) * wear * .26), 1.); c = mix(c, e * c / bare, a);
  }
  if (ruled > 0.) {
    vec2 q = p + bend * .32; float d = box(q, label), l = max(clamp(.5 + (2. - abs(d + 11.)) * dpr, 0., 1.), clamp(.5 + (.55 - abs(d + 17.)) * dpr, 0., 1.));
    if (field.x > 0.) { float t = box(q, field); l = max(l, max(clamp(.5 + (1.7 - abs(t - 9.)) * dpr, 0., 1.), clamp(.5 + (.5 - abs(t - 15.)) * dpr, 0., 1.))); }
    c = mix(c, rule, l * ruled * (1. - clamp((fine + slow * .3 - (1.02 - wear * .3)) * 6., 0., .8)));
  }
  o = vec4(c, 1.);
}`;
const LAYS: Lay[] = ["flat", "ripple", "dome", "wheel"];
const MOST = 6;

/** The press. It cuts one repeat of a plate into a mask for each ink, then prints any page of it many times a second. */
export class Press {
  private gl: WebGL2RenderingContext; private prog: WebGLProgram; private at = new Map<string, WebGLUniformLocation | null>(); private held = ""; private lat: Grid["lat"] = [1, 0, 0, 1];
  private cv: { c: HTMLCanvasElement; x: CanvasRenderingContext2D }[] = []; private side = 0; private paths = new Map<string, Path2D>();
  readonly canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas; const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!gl) throw new Error("This browser has no WebGL 2, which the press needs."); this.gl = gl;
    const pr = (this.prog = gl.createProgram()!); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader"); gl.attachShader(pr, sh); }
    gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  }
  private u(n: string) { if (!this.at.has(n)) this.at.set(n, this.gl.getUniformLocation(this.prog, n)); return this.at.get(n)!; }
  /** Cuts the masks again, when the block or its step changed. */
  private cutPlate(p: Plate, L: Look, side: number) {
    const key = [p.id, L.step, L.turn, L.slip, L.drop, side].join(); if (key === this.held) return; this.held = key;
    const gl = this.gl, g = grid(p, L), [ax, ay, bx, by] = (this.lat = g.lat), D = ax * by - ay * bx, S = side, to: M = [(by / D) * S, (-ay / D) * S, (-bx / D) * S, (ax / D) * S, 0, 0], n = p.inks.length - 1;
    while (this.cv.length < n) { const c = document.createElement("canvas"); this.cv.push({ c, x: c.getContext("2d")! }); }
    const on = this.cv.slice(0, n); for (const { c, x } of on) { if (c.width !== S) c.width = c.height = S; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, S, S); x.fillStyle = x.strokeStyle = "#fff"; x.lineCap = x.lineJoin = "round"; }
    if (p.ground) on[p.ground - 1].x.fillRect(0, 0, S, S);
    // The cell is a slanted box, so the copies are the ones that touch its bounds.
    const xs = [0, ax, bx, ax + bx], ys = [0, ay, by, ay + by], box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }, all = copies(p, g, box).map((m) => mul(to, m));
    // Each cut goes down on every copy before the next one, so a block that leans over its edge is never hidden by its neighbor.
    for (const k of p.marks) {
      let q = this.paths.get(k.d); if (!q) this.paths.set(k.d, (q = new Path2D(k.d))); const ms = k.m ? all.map((m) => mul(m, k.m!)) : all;
      on.forEach(({ x }, i) => { if (i + 1 !== k.i && k.over) return; x.globalCompositeOperation = i + 1 === k.i ? "source-over" : "destination-out"; if (k.w) x.lineWidth = k.w; for (const m of ms) { x.setTransform(...m); if (k.w) x.stroke(q!); else x.fill(q!); } });
    }
    if (this.paths.size > 6000) this.paths.clear();
    if (this.side !== S) {
      this.side = S; gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture()); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(S) + 1, gl.R8, S, S, MOST);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension("EXT_texture_filter_anisotropic"); if (e) gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); on.forEach(({ c }, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RED, gl.UNSIGNED_BYTE, c)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  }
  print(p: Plate, L: Look, s: Shot, quick = false) {
    const gl = this.gl, w = Math.round(s.W * s.dpr), h = Math.round(s.H * s.dpr), k = scaleOf(p, L, s.W, s.H); if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const la = grid(p, L).lat, need = Math.max(Math.hypot(la[0], la[1]), Math.hypot(la[2], la[3])) * k * s.dpr * (L.lay === "wheel" || L.lay === "dome" ? 2 : 1.3);
    this.cutPlate(p, L, quick ? 512 : 2 ** Math.max(9, Math.min(11, Math.ceil(Math.log2(need)))));
    const [ax, ay, bx, by] = this.lat, D = ax * by - ay * bx, A = Math.hypot(ax, ay), n = p.inks.length, f = (c: string) => rgb(c).map((v) => v / 255), box = (b: Box | undefined, d: number[]) => (b ? [b.x, b.y, b.w, b.h] : d);
    gl.viewport(0, 0, w, h); gl.uniform2f(this.u("size"), s.W, s.H); gl.uniform2f(this.u("at"), ...s.at);
    const one = { dpr: s.dpr, k, unit: Math.max(0.3, Math.min(1.15, s.H / 900)), reg: L.reg, wear: L.wear, cut: L.cut, time: s.time, around: Math.max(3, Math.round((2 * Math.PI * 0.32 * Math.min(s.W, s.H)) / (k * A))), high: (A * A) / Math.abs(D), ruled: s.label ? 1 : 0 }; for (const [q, v] of Object.entries(one)) gl.uniform1f(this.u(q), v);
    gl.uniformMatrix2fv(this.u("inv"), false, [by / D, -ay / D, -bx / D, ax / D]); gl.uniform1i(this.u("count"), n); gl.uniform1i(this.u("lay"), LAYS.indexOf(L.lay));
    gl.uniform3fv(this.u("ink"), L.inks.flatMap(f)); gl.uniform1fv(this.u("pulled"), Array.from({ length: 7 }, (_, i) => s.pulled?.[i] ?? 1)); gl.uniform1fv(this.u("speck"), Array.from({ length: 7 }, (_, i) => p.speck?.[i] ?? -1));
    gl.uniform4fv(this.u("label"), box(s.label, [-999, -999, 1, 1])); gl.uniform4fv(this.u("field"), box(s.field, [-60, -60, s.W + 120, s.H + 120])); gl.uniform3fv(this.u("rule"), f(dark(L.inks)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** The clean drawing as SVG, flat and without wear, for a plotter, a cutter or a real press. */
export function svg(p: Plate, L: Look, W: number, H: number) {
  const k = scaleOf(p, L, W, H), g = grid(p, L), all = copies(p, g, { x: -W / 2 / k, y: -H / 2 / k, w: W / k, h: H / k }), f = (v: number) => +v.toFixed(3);
  const cut = (q: Mark, i: number) => `<path id="c${i}" d="${q.d}"${q.m ? ` transform="matrix(${q.m.map(f).join(" ")})"` : ""} ${q.w ? `fill="none" stroke="${L.inks[q.i]}" stroke-width="${q.w}" stroke-linecap="round" stroke-linejoin="round"` : `fill="${L.inks[q.i]}"`}/>`;
  const body = p.marks.map((q, i) => `<g${q.over ? ' style="mix-blend-mode:multiply"' : ""}>${all.map((m) => `<use href="#c${i}" transform="matrix(${m.map(f).join(" ")})"/>`).join("")}</g>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[-W / 2 / k, -H / 2 / k, W / k, H / k].map(f).join(" ")}" width="${W}" height="${H}"><defs>${p.marks.map(cut).join("")}</defs><rect x="${f(-W / 2 / k)}" y="${f(-H / 2 / k)}" width="${f(W / k)}" height="${f(H / k)}" fill="${L.inks[p.ground ?? 0]}"/>${body}</svg>`;
}
