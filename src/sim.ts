// Snow crystal growth on the GPU, after Gravner and Griffeath, "Modeling snow crystal growth II" (Physica D, 2008).
// A crystal is one twelfth, mirrored. Texel (x, y) is the site x steps along an arm and y steps up, 0 <= 2y <= x.
// Neighbours are E W N S NE SW. r = vapor, g = quasi-liquid water, b = ice, a = 0 outside, else the tip radius when it froze.

export type Air = { rho: number; beta: number; alpha: number; theta: number; kappa: number; mu: number; gamma: number };
export type Weather = (radius: number) => Air;

export const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

/** Many crystals grow in one picture, each in its own plot. One draw steps them all. */
export const MOST = 48;
const PLOT = `#version 300 es
uniform vec4 T[${MOST * 3}]; uniform vec2 room; uniform float wide; flat out vec4 a, b, c;
void main(){
  a = T[gl_InstanceID * 3]; b = T[gl_InstanceID * 3 + 1]; c = T[gl_InstanceID * 3 + 2];
  float x = gl_VertexID == 1 || gl_VertexID == 2 ? min(a.z + 14., wide) : 0.; vec2 p = vec2(x, gl_VertexID < 2 ? 0. : x * .5 + 1.); // the twelfth is a triangle
  gl_Position = vec4((a.xy + p) / room * 2. - 1., 0., 1.);
}`;
// Spread, freeze, join and melt in one pass.
const STEP = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D S; flat in vec4 a, b, c; out vec4 o;
const ivec2 D[6] = ivec2[6](ivec2(1,0), ivec2(1,1), ivec2(0,1), ivec2(-1,0), ivec2(-1,-1), ivec2(0,-1));
void main(){
  ivec2 O = ivec2(a.xy), p = ivec2(gl_FragCoord.xy) - O; int far = int(a.z);
  float now = a.w, rho = b.x, gain = b.y, beta = b.z, alpha = b.w, theta = c.x, kappa = c.y, mu = c.z, gamma = c.w;
  if (2 * p.y > p.x) discard;
  vec4 s = texelFetch(S, p + O, 0);
  if (s.a > 0.) { o = s; return; }
  if (p.x >= far) { o = vec4(rho, 0., 0., 0.); return; }
  float sum = s.r, near = 0.; int n = 0;
  for (int i = 0; i < 6; i++) {
    ivec2 q = p + D[i];
    if (q.y < 0) q = ivec2(q.x - q.y, -q.y);
    if (2 * q.y > q.x) q.y = q.x - q.y;
    vec4 t = texelFetch(S, q + O, 0);
    if (t.a > 0.) { n++; sum += s.r; } else { sum += t.r; if (t.g == 0.) near += t.r; } // the vapor of an edge site is about to freeze
  }
  float d = sum / 7. * gain;
  if (n == 0) { o = vec4(d, 0., 0., 0.); return; }
  float m = s.g + (1. - kappa) * d, h = s.b + kappa * d;
  bool join = n >= 4 || (n == 3 ? (m >= 1. || (near < theta && m >= alpha)) : m >= beta);
  o = join ? vec4(0., 0., m + h, now) : vec4(mu * m + gamma * h, (1. - mu) * m, (1. - gamma) * h, 0.);
}`;

export const program = (gl: WebGL2RenderingContext, fs: string, vs = VS) => {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
  const u: Record<string, WebGLUniformLocation> = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n)!; }
  return { p, u };
};

/** Steps between two looks at the tip. Fixed, so that one weather always grows one crystal. */
const BATCH = 24;
/** Vapor is followed this far out from the tip. Beyond it the air is as damp as the weather says. */
const REACH = 1.3, ROOM = 16;
export type Leaf = { t: WebGLTexture; f: WebGLFramebuffer };
export type Moment = Leaf & { radius: number; steps: number; rho: number };

const plot = (x: number, y: number, far: number, radius: number, was: number, w: Air) => [x, y, far, radius, w.rho, Math.pow(w.rho / was, 1 / BATCH), w.beta, w.alpha, w.theta, w.kappa, w.mu, w.gamma];
const leafOf = (gl: WebGL2RenderingContext, W: number, H: number): Leaf => {
  const t = gl.createTexture()!, f = gl.createFramebuffer()!;
  gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return { t, f };
};

export class Sim {
  readonly gl: WebGL2RenderingContext; readonly size: number; readonly W: number; readonly H: number;
  leaf: Leaf[]; at = 0; steps = 0; radius = 2; rho = 0;
  /** The crystal at even radii, so that a change regrows only what came after it. */
  moments: Moment[] = [];
  /** The crystal before its last change. Its ice up to `held` is also the new crystal's, so it stays on show until the growth is there again. */
  ghost: Leaf; held = 0;
  /** Finished crystals by name, so that an undo is there at once. */
  private album = new Map<string, Leaf>();
  private spare: Leaf[] = []; private step; private row: Float32Array;
  constructor(gl: WebGL2RenderingContext, size: number) {
    if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("This browser cannot draw to float textures.");
    this.gl = gl; this.size = size; this.W = Math.ceil(size * REACH + ROOM) + 4; this.H = (this.W >> 1) + 1;
    this.step = program(gl, STEP, PLOT); this.row = new Float32Array(this.W * 4);
    this.leaf = [this.make(), this.make()]; this.ghost = this.make();
  }
  make() { return leafOf(this.gl, this.W, this.H); }
  get texture() { return this.leaf[this.at].t; }
  seed(rho: number) {
    const { gl, W, H } = this, a = new Float32Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (x <= 2) { a[i + 2] = 1; a[i + 3] = 1; } else a[i] = rho; }
    for (const l of this.leaf) { gl.bindTexture(gl.TEXTURE_2D, l.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.FLOAT, a); }
    this.at = 0; this.steps = 0; this.radius = 2; this.rho = rho; this.spare.push(...this.moments.splice(0));
  }
  private copy(from: Leaf, to: Leaf) {
    const { gl, W, H } = this;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.f);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  /** The weather changed after `at`. Returns false when nothing that has grown is lost. */
  turn(at: number, rho: number) {
    if (this.radius >= this.held) { if (at >= this.radius) return false; this.copy(this.leaf[this.at], this.ghost); this.held = at; }
    else { if (at >= this.held) return false; this.held = at; }
    if (this.radius > at) this.rewind(at, rho);
    return true;
  }
  /** Show a crystal that was finished before, and grow it again out of sight. */
  recall(name: string, at: number, rho: number) {
    const l = this.album.get(name); if (!l) return false;
    this.copy(l, this.ghost); this.held = Infinity; this.rewind(at, rho); return true;
  }
  file(name: string) {
    this.held = 0; let l = this.album.get(name); this.album.delete(name);
    if (!l) { const old = this.album.size >= 24 ? this.album.keys().next().value! : ""; l = old ? this.album.get(old)! : this.make(); this.album.delete(old); }
    this.copy(this.leaf[this.at], l); this.album.set(name, l);
  }
  /** Take a finished crystal that was grown somewhere else. */
  lend(name: string, l: Leaf) { if (this.album.has(name)) return; const held = this.held, at = this.leaf[this.at]; this.leaf[this.at] = l; this.file(name); this.leaf[this.at] = at; this.held = held; }
  /** Go on with a crystal that another bed has grown this far. */
  take(s: Seedling) { for (const l of this.leaf) this.copy(s.leaf, l); this.spare.push(...this.moments.splice(0)); this.at = 0; this.steps = 0; this.held = 0; this.radius = s.radius; this.rho = s.rho; }
  /** The last kept moment before the tip was at `radius`. */
  before(radius: number) { return this.moments.findLast((m) => m.radius <= radius); }
  /** When the ice at a texel froze, or 0. */
  froze(x: number, y: number) {
    const { gl } = this, hit = new Float32Array(4), get = (l: Leaf) => { gl.bindFramebuffer(gl.FRAMEBUFFER, l.f); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, hit); return hit[3]; };
    return get(this.leaf[this.at]) || (this.held && get(this.ghost) <= this.held ? hit[3] : 0);
  }
  /** Go back to the last kept moment before the tip was at `radius`. */
  rewind(radius: number, rho: number) {
    while (this.moments.length && this.moments.at(-1)!.radius > radius) this.spare.push(this.moments.pop()!);
    const m = this.moments.at(-1);
    if (!m) return this.seed(rho);
    this.copy(m, this.leaf[0]); this.copy(m, this.leaf[1]);
    this.at = 0; this.radius = m.radius; this.steps = m.steps; this.rho = m.rho;
  }
  /** Grow until the tip reaches `size`, or for about `ms`. Returns true when the crystal is done. */
  grow(weather: Weather, ms = Infinity, end = this.size, most = Infinity) {
    const { gl, W, H } = this, t0 = performance.now(), u = this.step.u, gap = this.size / 32;
    while (this.radius < end && this.steps < most) {
      if (performance.now() - t0 > ms) return false;
      const w = weather(this.radius), far = Math.min(W - 3, Math.ceil(this.radius * REACH + ROOM));
      gl.viewport(0, 0, W, H); gl.activeTexture(gl.TEXTURE0); gl.useProgram(this.step.p);
      gl.uniform2f(u.room, W, H); gl.uniform1f(u.wide, W); gl.uniform4fv(u["T[0]"], plot(0, 0, far, this.radius, this.rho, w));
      for (let i = 0; i < BATCH; i++) {
        gl.bindTexture(gl.TEXTURE_2D, this.leaf[this.at].t); this.at ^= 1;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.leaf[this.at].f); gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
      }
      this.rho = w.rho; this.steps += BATCH;
      gl.readPixels(0, 0, far, 1, gl.RGBA, gl.FLOAT, this.row);
      let r = this.radius; while (r + 1 < far && this.row[(r + 1) * 4 + 3] > 0) r++;
      this.radius = r;
      if (r >= (this.moments.at(-1)?.radius ?? 0) + gap) {
        const l = this.spare.pop() ?? this.make(); this.copy(this.leaf[this.at], l);
        this.moments.push({ ...l, radius: r, steps: this.steps, rho: this.rho });
      }
    }
    return true;
  }
  read() {
    const { gl, W, H } = this, a = new Float32Array(W * H * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.leaf[this.at].f); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, a);
    return a;
  }
}

// Finds each tip: one texel for each plot.
const TIPS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D S; uniform vec4 T[${MOST}]; out vec4 o;
void main(){ vec4 a = T[int(gl_FragCoord.x)]; int r = int(a.w); if (a.z > 0.) while (r + 1 < int(a.z) && texelFetch(S, ivec2(a.xy) + ivec2(r + 1, 0), 0).a > 0.) r++; o = vec4(float(r)); }`;

/** A crystal that grows in a bed. `leaf` is its own picture of the ice, there to draw while it grows and when it is done. */
export type Seedling = { weather: Weather; leaf: Leaf; radius: number; rho: number; done: boolean; x: number; y: number };
/** Grows up to 48 crystals at the same time, site for site as `Sim` grows one. */
export class Bed {
  readonly W: number; readonly H: number; private gl; private size; private step; private tips; private tip: Leaf; private sheet: Leaf[]; private at = 0; private seeds: (Seedling | null)[] = Array(MOST).fill(null);
  private across = 8; private blank = new Map<number, Leaf>(); private spare: Leaf[] = [];
  constructor(gl: WebGL2RenderingContext, size: number) {
    if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("This browser cannot draw to float textures.");
    this.gl = gl; this.size = size; this.W = Math.ceil(size * REACH + ROOM) + 4; this.H = (this.W >> 1) + 1;
    this.step = program(gl, STEP, PLOT); this.tips = program(gl, TIPS); this.tip = leafOf(gl, MOST, 1);
    const big = [this.W * this.across, this.H * MOST / this.across] as const; this.sheet = [leafOf(gl, ...big), leafOf(gl, ...big)];
  }
  get busy() { return this.seeds.some(Boolean); }
  get room() { return this.seeds.filter((s) => !s).length; }
  private copy(from: Leaf, x0: number, y0: number, to: Leaf, x1: number, y1: number) {
    const { gl, W, H } = this; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.f);
    gl.blitFramebuffer(x0, y0, x0 + W, y0 + H, x1, y1, x1 + W, y1 + H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  private empty(rho: number) { // still air around a seed
    let l = this.blank.get(rho); if (l) return l; const { gl, W, H } = this, a = new Float32Array(W * H * 4); l = leafOf(gl, W, H);
    for (let i = 0; i < W * H; i++) if (i % W <= 2) { a[i * 4 + 2] = 1; a[i * 4 + 3] = 1; } else a[i * 4] = rho;
    gl.bindTexture(gl.TEXTURE_2D, l.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.FLOAT, a); this.blank.set(rho, l); return l;
  }
  /** Plant a seed, or a crystal as it was at one moment. Returns null when every plot is in use. */
  plant(weather: Weather, from?: Moment): Seedling | null {
    const i = this.seeds.indexOf(null); if (i < 0) return null;
    const rho = from?.rho ?? weather(2).rho, x = (i % this.across) * this.W, y = Math.floor(i / this.across) * this.H, src = from ?? this.empty(rho), leaf = this.spare.pop() ?? leafOf(this.gl, this.W, this.H);
    for (const l of this.sheet) this.copy(src, 0, 0, l, x, y); this.copy(src, 0, 0, leaf, 0, 0);
    return this.seeds[i] = { weather, leaf, radius: from?.radius ?? 2, rho, done: false, x, y };
  }
  /** Stop a crystal that nobody will see. */
  pull(s: Seedling) { const i = this.seeds.indexOf(s); if (i >= 0) this.seeds[i] = null; }
  /** A finished crystal that was grown somewhere else. */
  adopt(weather: Weather, l: Leaf): Seedling { const leaf = this.spare.pop() ?? leafOf(this.gl, this.W, this.H); this.copy(l, 0, 0, leaf, 0, 0); return { weather, leaf, radius: this.size, rho: 0, done: true, x: 0, y: 0 }; }
  /** Give a picture back for reuse. */
  free(s: Seedling) { this.pull(s); this.spare.push(s.leaf); }
  /** Bring `leaf` up to date. */
  show(s: Seedling) { if (!s.done) this.copy(this.sheet[this.at], s.x, s.y, s.leaf, 0, 0); }
  grow(ms = Infinity) {
    const { gl } = this, t0 = performance.now(), u = this.step.u, back = new Float32Array(MOST * 4);
    for (let live = this.seeds.filter((s) => s !== null); live.length && performance.now() - t0 < ms; live = live.filter((s) => !s.done)) {
      const T = live.flatMap((s) => { const w = s.weather(s.radius), a = plot(s.x, s.y, Math.min(this.W - 3, Math.ceil(s.radius * REACH + ROOM)), s.radius, s.rho, w); s.rho = w.rho; return a; });
      gl.viewport(0, 0, this.W * this.across, this.H * MOST / this.across); gl.activeTexture(gl.TEXTURE0); gl.useProgram(this.step.p);
      gl.uniform2f(u.room, this.W * this.across, this.H * MOST / this.across); gl.uniform1f(u.wide, this.W); gl.uniform4fv(u["T[0]"], T);
      for (let i = 0; i < BATCH; i++) { gl.bindTexture(gl.TEXTURE_2D, this.sheet[this.at].t); this.at ^= 1; gl.bindFramebuffer(gl.FRAMEBUFFER, this.sheet[this.at].f); gl.drawArraysInstanced(gl.TRIANGLE_FAN, 0, 4, live.length); }
      gl.useProgram(this.tips.p); gl.uniform4fv(this.tips.u["T[0]"], live.flatMap((_, i) => T.slice(i * 12, i * 12 + 4))); gl.viewport(0, 0, live.length, 1);
      gl.bindTexture(gl.TEXTURE_2D, this.sheet[this.at].t); gl.bindFramebuffer(gl.FRAMEBUFFER, this.tip.f); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, live.length, 1, gl.RGBA, gl.FLOAT, back);
      live.forEach((s, i) => { s.radius = back[i * 4]; if (s.radius >= this.size) { this.show(s); s.done = true; this.seeds[this.seeds.indexOf(s)] = null; } });
    }
  }
}

/** The texel that holds a point of the plane, in sites from the center. */
export const fold = (X: number, Y: number): [number, number] => {
  let a = Math.atan2(Y, X), r = Math.hypot(X, Y); a = Math.abs(a) % (Math.PI / 3); a = Math.min(a, Math.PI / 3 - a);
  const y = r * Math.sin(a) * 2 / Math.sqrt(3); return [r * Math.cos(a) + y / 2, y];
};
