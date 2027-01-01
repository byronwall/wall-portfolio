// Snow crystal growth on the GPU, after Gravner and Griffeath, "Modeling snow crystal growth II" (Physica D, 2008).
// A crystal is one twelfth, mirrored. Texel (x, y) is the site x steps along an arm and y steps up, 0 <= 2y <= x.
// Neighbours are E W N S NE SW. r = vapor, g = quasi-liquid water, b = ice, a = 0 outside, else the tip radius when it froze.

export type Air = { rho: number; beta: number; alpha: number; theta: number; kappa: number; mu: number; gamma: number };
export type Weather = (radius: number) => Air;

export const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

/** Many crystals grow in one picture, each in its own plot. One draw steps them all. */
export const MOST = 48;
/** Steps between two looks at the tip. Fixed, so that one weather always grows one crystal. */
const BATCH = 24;
/** Vapor is followed this far out from the tip. Beyond it the air is as damp as the weather says. */
const REACH = 1.3, ROOM = 16;
/** Batches in each ms while a person watches, and the most in one go. */
const PACE = .36, MOST_RUN = 14;
/** Rows of a plot in the table of its air: two of numbers, seven of gains. */
const ROWS = 9;
// The GPU keeps the tip of each plot (R: radius, radius one batch before, batches, 1 when in use) and the air at each radius (A).
// So it grows with no word from the page, and the page never waits for it.
const PLOT = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D R, A; uniform int P[${MOST}]; uniform ivec3 lot; uniform vec2 room, ends; flat out vec4 a, b, c; flat out float rest;
void main(){
  int i = P[gl_InstanceID]; vec4 t = texelFetch(R, ivec2(i, 0), 0); int r = int(t.r), d = min(r - int(t.g), ${BATCH});
  vec4 e = texelFetch(A, ivec2(r, i * ${ROWS}), 0); c = texelFetch(A, ivec2(r, i * ${ROWS} + 1), 0);
  a = vec4((i % lot.z) * lot.x, (i / lot.z) * lot.y, e.x, t.r); b = vec4(e.y, texelFetch(A, ivec2(r, i * ${ROWS} + 2 + d / 4), 0)[d % 4], e.zw);
  rest = t.r >= ends.x || t.b >= ends.y ? 1. : 0.; // grown: the ice stays as it is
  float x = gl_VertexID == 1 || gl_VertexID == 2 ? min(a.z + 14., float(lot.x)) : 0.; vec2 p = vec2(x, gl_VertexID < 2 ? 0. : x * .5 + 1.); // the twelfth is a triangle
  gl_Position = vec4((a.xy + p) / room * 2. - 1., 0., 1.);
}`;
// Spread, freeze, join and melt in one pass.
const STEP = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D S; flat in vec4 a, b, c; flat in float rest; out vec4 o;
const ivec2 D[6] = ivec2[6](ivec2(1,0), ivec2(1,1), ivec2(0,1), ivec2(-1,0), ivec2(-1,-1), ivec2(0,-1));
void main(){
  ivec2 O = ivec2(a.xy), p = ivec2(gl_FragCoord.xy) - O; int far = int(a.z);
  float now = a.w, rho = b.x, gain = b.y, beta = b.z, alpha = b.w, theta = c.x, kappa = c.y, mu = c.z, gamma = c.w;
  if (2 * p.y > p.x) discard;
  vec4 s = texelFetch(S, p + O, 0);
  if (s.a > 0. || rest > 0.) { o = s; return; }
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
// Finds each tip after a batch: one texel for each plot. 2 in the last number says that the tip ran further than the table of gains goes.
const TIPS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D S, R, A; uniform ivec3 lot; uniform vec2 ends; out vec4 o;
void main(){
  int i = int(gl_FragCoord.x); vec4 t = texelFetch(R, ivec2(i, 0), 0); o = t; if (t.a == 0. || t.r >= ends.x || t.b >= ends.y) return;
  int r = int(t.r), far = int(texelFetch(A, ivec2(r, i * ${ROWS}), 0).x); ivec2 O = ivec2((i % lot.z) * lot.x, (i / lot.z) * lot.y);
  while (r + 1 < far && texelFetch(S, O + ivec2(r + 1, 0), 0).a > 0.) r++;
  o = vec4(float(r), t.r, t.b + 1., float(r) - t.r > ${BATCH}. ? 2. : t.a);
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

/** In very dry air a crystal can stop short of its full size. After this many steps it counts as done. */
export const LONGEST = 80000;
export type Leaf = { t: WebGLTexture; f: WebGLFramebuffer };
/** A crystal at one moment: its ice, its tip, the tip one batch before, and its steps. */
export type Moment = Leaf & { radius: number; was: number; steps: number };
export const leafOf = (gl: WebGL2RenderingContext, W: number, H: number): Leaf => {
  const t = gl.createTexture()!, f = gl.createFramebuffer()!;
  gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return { t, f };
};

/** A crystal that grows in a bed. `leaf` is its own picture of the ice, there to draw while it grows and when it is done. `radius` is the tip as it was last read. */
export type Seedling = { weather: Weather; leaf: Leaf; radius: number; steps: number; done: boolean; i: number; bed: Bed };
/** Grows up to 48 crystals at the same time, each in its plot of one sheet. */
export class Bed {
  readonly W: number; readonly H: number; readonly sheet: Leaf[]; at = 0; readonly tip: Leaf[]; k = 0; ends: [number, number];
  private gl; private n; private across; private step; private tips; private air: Leaf; private seeds: (Seedling | null)[]; private blank = new Map<number, Leaf>(); private spare: Leaf[] = [];
  private pbo; private back; private wait: WebGLSync | null = null; private sent: (Seedling | null)[] = []; private then = 0; private owed = 0; private cap = MOST_RUN; private askedAt = 0;
  constructor(gl: WebGL2RenderingContext, size: number, n = MOST, across = 8) {
    if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("This browser cannot draw to float textures.");
    this.gl = gl; this.n = n; this.across = across; this.W = Math.ceil(size * REACH + ROOM) + 4; this.H = (this.W >> 1) + 1; this.ends = [size, Math.ceil(LONGEST / BATCH)]; this.seeds = Array(n).fill(null);
    const big = [this.W * across, this.H * Math.ceil(n / across)] as const; this.sheet = [leafOf(gl, ...big), leafOf(gl, ...big)]; this.tip = [leafOf(gl, n, 1), leafOf(gl, n, 1)]; this.air = leafOf(gl, this.W, ROWS * n);
    this.step = program(gl, STEP, PLOT); this.tips = program(gl, TIPS); this.back = new Float32Array(n * 4);
    this.pbo = gl.createBuffer()!; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, n * 16, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    for (const q of [this.step, this.tips]) { gl.useProgram(q.p); gl.uniform1i(q.u.S, 0); gl.uniform1i(q.u.R, 1); gl.uniform1i(q.u.A, 2); gl.uniform3i(q.u.lot, this.W, this.H, across); }
    gl.useProgram(this.step.p); gl.uniform2f(this.step.u.room, ...big);
  }
  get busy() { return this.seeds.some(Boolean); }
  get room() { return this.seeds.filter((s) => !s).length; }
  /** Tips were asked for, and are not here yet. */
  get waits() { return !!this.wait; }
  private copy(from: Leaf, x0: number, y0: number, to: Leaf, x1: number, y1: number) {
    const { gl, W, H } = this; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.f);
    gl.blitFramebuffer(x0, y0, x0 + W, y0 + H, x1, y1, x1 + W, y1 + H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  private empty(rho: number) { // still air around a seed
    let l = this.blank.get(rho); if (l) return l; const { gl, W, H } = this, a = new Float32Array(W * H * 4); l = leafOf(gl, W, H);
    for (let i = 0; i < W * H; i++) if (i % W <= 2) { a[i * 4 + 2] = 1; a[i * 4 + 3] = 1; } else a[i * 4] = rho;
    gl.bindTexture(gl.TEXTURE_2D, l.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.FLOAT, a); this.blank.set(rho, l); return l;
  }
  private spot(i: number) { return [(i % this.across) * this.W, Math.floor(i / this.across) * this.H] as const; }
  /** Tell the GPU the air of a plot at each radius, and how the vapor changes when the tip goes from one radius to another. Nothing is sent when it has `old` and that is the same. */
  tell(i: number, weather: Weather, old?: Float32Array) {
    const { gl, W } = this, a = new Float32Array(W * ROWS * 4), rho: number[] = [];
    for (let r = 0; r < W; r++) { const w = weather(r); rho.push(w.rho); a.set([Math.min(W - 3, Math.ceil(r * REACH + ROOM)), w.rho, w.beta, w.alpha], r * 4); a.set([w.theta, w.kappa, w.mu, w.gamma], (W + r) * 4); }
    if (old && a.subarray(0, W * 8).every((v, j) => v === old[j])) return old;
    for (let r = 0; r < W; r++) for (let d = 0; d <= BATCH; d++) a[((2 + (d >> 2)) * W + r) * 4 + (d & 3)] = Math.pow(rho[r] / rho[Math.max(0, r - d)], 1 / BATCH);
    gl.bindTexture(gl.TEXTURE_2D, this.air.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i * ROWS, W, ROWS, gl.RGBA, gl.FLOAT, a); return a;
  }
  /** Set the tip of a plot. `on` 0 leaves the plot out. */
  mark(i: number, radius: number, was: number, steps: number, on = 1) {
    const { gl } = this, a = new Float32Array([radius, was, steps / BATCH, on]);
    for (const l of this.tip) { gl.bindTexture(gl.TEXTURE_2D, l.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, i, 0, 1, 1, gl.RGBA, gl.FLOAT, a); }
  }
  /** Plant a seed, or a crystal as it was at one moment. Returns null when every plot is in use. */
  plant(weather: Weather, from?: Moment): Seedling | null {
    const i = this.seeds.indexOf(null); if (i < 0) return null;
    const src = from ?? this.empty(weather(2).rho), leaf = this.spare.pop() ?? leafOf(this.gl, this.W, this.H);
    for (const l of this.sheet) this.copy(src, 0, 0, l, ...this.spot(i)); this.copy(src, 0, 0, leaf, 0, 0); this.tell(i, weather); this.mark(i, from?.radius ?? 2, from?.was ?? 2, from?.steps ?? 0);
    return this.seeds[i] = { weather, leaf, radius: from?.radius ?? 2, steps: from?.steps ?? 0, done: false, i, bed: this };
  }
  /** Stop a crystal that nobody will see. */
  pull(s: Seedling) { if (this.seeds[s.i] === s) { this.seeds[s.i] = null; this.mark(s.i, 0, 0, 0, 0); } }
  /** A finished crystal that was grown somewhere else. */
  adopt(weather: Weather, l: Leaf): Seedling { const leaf = this.spare.pop() ?? leafOf(this.gl, this.W, this.H); this.copy(l, 0, 0, leaf, 0, 0); return { weather, leaf, radius: this.ends[0], steps: 0, done: true, i: -1, bed: this }; }
  /** Give a picture back for reuse. */
  free(s: Seedling) { this.pull(s); this.spare.push(s.leaf); }
  /** Bring `leaf` up to date. */
  show(s: Seedling) { if (!s.done) this.copy(this.sheet[this.at], ...this.spot(s.i), s.leaf, 0, 0); }
  /** `n` batches of the plots in `live`. Nothing is read: the GPU finds each tip, and stops a crystal that is grown. */
  run(n: number, live = this.seeds.flatMap((s) => s ? [s.i] : [])) {
    const { gl, step, tips } = this; if (!live.length || n <= 0) return;
    for (const q of [step, tips]) { gl.useProgram(q.p); gl.uniform2f(q.u.ends, ...this.ends); } gl.useProgram(step.p); gl.uniform1iv(step.u["P[0]"], live);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.air.t);
    for (let b = 0; b < n; b++) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tip[this.k].t); gl.activeTexture(gl.TEXTURE0);
      gl.useProgram(step.p); gl.viewport(0, 0, this.W * this.across, this.H * Math.ceil(this.n / this.across));
      for (let i = 0; i < BATCH; i++) { gl.bindTexture(gl.TEXTURE_2D, this.sheet[this.at].t); this.at ^= 1; gl.bindFramebuffer(gl.FRAMEBUFFER, this.sheet[this.at].f); gl.drawArraysInstanced(gl.TRIANGLE_FAN, 0, 4, live.length); }
      gl.useProgram(tips.p); gl.viewport(0, 0, this.n, 1); gl.bindTexture(gl.TEXTURE_2D, this.sheet[this.at].t); this.k ^= 1; gl.bindFramebuffer(gl.FRAMEBUFFER, this.tip[this.k].f); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  }
  /** How many batches the time since the last call is worth. None while the GPU still works on the last ones: a queue there makes every read wait. A slow GPU gets fewer at a time. */
  due() { if (this.wait) return 0; const t = performance.now(); this.owed += Math.min(40, t - this.then) * PACE; this.then = t; const n = Math.min(this.cap, Math.floor(this.owed)); this.owed = Math.min(1, this.owed - n); return n; }
  /** Ask for the tips as they are now. They come in a later frame, so that nothing waits. */
  ask() {
    const { gl } = this; if (this.wait) return; gl.bindFramebuffer(gl.FRAMEBUFFER, this.tip[this.k].f); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.readPixels(0, 0, this.n, 1, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.wait = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); this.sent = [...this.seeds]; this.askedAt = performance.now();
  }
  /** Forget what was asked for: the tips have been set since. */
  drop() { if (this.wait) this.gl.deleteSync(this.wait); this.wait = null; }
  /** The tips that were asked for, four numbers for each plot, or null when they are not here yet. `now` waits for the GPU and reads them as they are. */
  read(now = false) {
    const { gl } = this;
    if (now) { this.drop(); this.sent = [...this.seeds]; gl.bindFramebuffer(gl.FRAMEBUFFER, this.tip[this.k].f); gl.readPixels(0, 0, this.n, 1, gl.RGBA, gl.FLOAT, this.back); }
    else { if (!this.wait || gl.clientWaitSync(this.wait, 0, 0) === gl.TIMEOUT_EXPIRED) return null; const lag = performance.now() - this.askedAt; this.cap = lag > 70 ? Math.max(3, Math.floor(this.cap * .7)) : lag < 50 ? Math.min(MOST_RUN, this.cap + 1) : this.cap; this.drop(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.back); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); }
    for (let i = 3; i < this.back.length; i += 4) if (this.back[i] > 1) console.error("A tip ran further in one batch than the table of gains goes.");
    return this.back;
  }
  private look(now = false) {
    const b = this.read(now); if (b) this.sent.forEach((s, i) => { if (!s || s !== this.seeds[i]) return; s.radius = b[i * 4]; s.steps = b[i * 4 + 2] * BATCH; if (s.radius >= this.ends[0] || b[i * 4 + 2] >= this.ends[1]) { this.show(s); s.done = true; this.pull(s); } });
  }
  /** Grow for the time since the last call, with no wait for the GPU. When not `paced`, grow all to the end, and wait. */
  grow(paced = false) {
    if (!paced) { while (this.busy) { this.run(16); this.look(true); } return; }
    this.look(); this.run(this.due()); if (this.busy) this.ask();
  }
}

export class Sim {
  readonly gl: WebGL2RenderingContext; readonly size: number; readonly W: number; readonly H: number;
  /** The tip, the tip one batch before, and the steps, as they were last read. */
  steps = 0; radius = 2; was = 2;
  /** The crystal at even radii, so that a change regrows only what came after it. */
  moments: Moment[] = [];
  /** The crystal before its last change. Its ice up to `held` is also the new crystal's, so it stays on show until the growth is there again. */
  ghost: Leaf; held = 0;
  /** Finished crystals by name, so that an undo is there at once. */
  private album = new Map<string, Leaf>();
  private spare: Leaf[] = []; private bed: Bed; private air?: Float32Array; private draft: Leaf;
  /** The finished ice, read once, so that a pointer over it does not wait for the GPU. */
  private ice: Float32Array | null = null; private still = false;
  constructor(gl: WebGL2RenderingContext, size: number) {
    this.gl = gl; this.size = size; this.bed = new Bed(gl, size, 1, 1); this.W = this.bed.W; this.H = this.bed.H; this.ghost = this.make(); this.draft = this.make();
  }
  make() { return leafOf(this.gl, this.W, this.H); }
  get leaf() { return this.bed.sheet; }
  get at() { return this.bed.at; }
  get texture() { return this.leaf[this.at].t; }
  /** Where the GPU keeps the tip. */
  get tip() { return { t: this.bed.tip[this.bed.k].t, i: 0 }; }
  private set(radius: number, was: number, steps: number) { this.ice = null; this.still = false; this.radius = radius; this.was = was; this.steps = steps; this.bed.mark(0, radius, was, steps); this.bed.drop(); }
  seed(rho: number) {
    const { gl, W, H } = this, a = new Float32Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (x <= 2) { a[i + 2] = 1; a[i + 3] = 1; } else a[i] = rho; }
    for (const l of this.leaf) { gl.bindTexture(gl.TEXTURE_2D, l.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.FLOAT, a); }
    this.set(2, 2, 0); this.spare.push(...this.moments.splice(0));
  }
  private copy(from: Leaf, to: Leaf) {
    const { gl, W, H } = this;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.f);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  /** Read the tip as it is now. This waits for the GPU. */
  private know() { const b = this.bed.read(true)!; this.radius = b[0]; this.was = b[1]; this.steps = b[2] * BATCH; }
  /** The weather changed after `at`. Returns false when nothing that has grown is lost. */
  turn(at: number, rho: number) {
    this.know();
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
  file(name: string, from = this.leaf[this.at]) {
    this.held = 0; let l = this.album.get(name); this.album.delete(name);
    if (!l) { const old = this.album.size >= 24 ? this.album.keys().next().value! : ""; l = old ? this.album.get(old)! : this.make(); this.album.delete(old); }
    this.copy(from, l); this.album.set(name, l);
  }
  /** Take a finished crystal that was grown somewhere else. */
  lend(name: string, l: Leaf) { if (this.album.has(name)) return; const held = this.held; this.file(name, l); this.held = held; }
  /** Go on with a crystal that a bed has grown this far. Its tip comes over on the GPU. */
  take(s: Seedling) {
    const { gl } = this; this.ice = null; this.still = false; s.bed.show(s); for (const l of this.leaf) this.copy(s.leaf, l); this.spare.push(...this.moments.splice(0)); this.held = 0; this.radius = this.was = s.radius; this.steps = 0; this.bed.drop();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.bed.tip[s.bed.k].f); for (const l of this.bed.tip) { gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, l.f); gl.blitFramebuffer(s.i, 0, s.i + 1, 1, 0, 0, 1, 1, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
  }
  /** The last kept moment before the tip was at `radius`. */
  before(radius: number) { return this.moments.findLast((m) => m.radius <= radius); }
  /** When the ice at a texel froze, or 0. */
  froze(x: number, y: number) {
    if (this.still && !this.held) return (this.ice ??= this.read())[(y * this.W + x) * 4 + 3] || 0;
    const { gl } = this, hit = new Float32Array(4), get = (l: Leaf) => { gl.bindFramebuffer(gl.FRAMEBUFFER, l.f); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, hit); return hit[3]; };
    return get(this.leaf[this.at]) || (this.held && get(this.ghost) <= this.held ? hit[3] : 0);
  }
  /** Go back to the last kept moment before the tip was at `radius`. */
  rewind(radius: number, rho: number) {
    while (this.moments.length && this.moments.at(-1)!.radius > radius) this.spare.push(this.moments.pop()!);
    const m = this.moments.at(-1);
    if (!m) return this.seed(rho);
    this.copy(m, this.leaf[0]); this.copy(m, this.leaf[1]); this.set(m.radius, m.was, m.steps);
  }
  /** Grow until the tip reaches `end`. With a finite `ms`, grow for the time since the last call and do not wait for the GPU. Returns true when the crystal is done. */
  grow(weather: Weather, ms = Infinity, end = this.size, most = LONGEST) {
    const { bed } = this, gap = this.size / 32, done = () => this.radius >= end || this.steps >= most;
    const learn = (b: Float32Array | null) => { // the tip, and the ice as it was when the tip was asked for
      if (!b) return; this.radius = b[0]; this.was = b[1]; this.steps = b[2] * BATCH; if (this.radius < (this.moments.at(-1)?.radius ?? 0) + gap) return;
      this.moments.push({ ...this.draft, radius: this.radius, was: this.was, steps: this.steps }); this.draft = this.spare.pop() ?? this.make();
    };
    this.air = bed.tell(0, weather, this.air); bed.ends = [end, Math.ceil(most / BATCH)];
    if (ms === Infinity) { while (!done()) { bed.run(16, [0]); this.copy(this.leaf[this.at], this.draft); learn(bed.read(true)); } return true; }
    learn(bed.read()); if (done()) return this.still = true; this.still = false; this.ice = null;
    bed.run(bed.due(), [0]); if (!bed.waits) { this.copy(this.leaf[this.at], this.draft); bed.ask(); } return false;
  }
  read() {
    const { gl, W, H } = this, a = new Float32Array(W * H * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.leaf[this.at].f); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, a);
    return a;
  }
}

/** The texel that holds a point of the plane, in sites from the center. */
export const fold = (X: number, Y: number): [number, number] => {
  let a = Math.atan2(Y, X), r = Math.hypot(X, Y); a = Math.abs(a) % (Math.PI / 3); a = Math.min(a, Math.PI / 3 - a);
  const y = r * Math.sin(a) * 2 / Math.sqrt(3); return [r * Math.cos(a) + y / 2, y];
};
