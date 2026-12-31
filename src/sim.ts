// Snow crystal growth on the GPU, after Gravner and Griffeath, "Modeling snow crystal growth II" (Physica D, 2008).
// A crystal is one twelfth, mirrored. Texel (x, y) is the site x steps along an arm and y steps up, 0 <= 2y <= x.
// Neighbours are E W N S NE SW. r = vapor, g = quasi-liquid water, b = ice, a = 0 outside, else the tip radius when it froze.

export type Air = { rho: number; beta: number; alpha: number; theta: number; kappa: number; mu: number; gamma: number };
export type Weather = (radius: number) => Air;

export const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

// Spread, freeze, join and melt in one pass.
const STEP = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D S; uniform int far; uniform float rho, gain, now, beta, alpha, theta, kappa, mu, gamma; out vec4 o;
const ivec2 D[6] = ivec2[6](ivec2(1,0), ivec2(1,1), ivec2(0,1), ivec2(-1,0), ivec2(-1,-1), ivec2(0,-1));
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  if (2 * p.y > p.x) discard;
  vec4 s = texelFetch(S, p, 0);
  if (s.a > 0.) { o = s; return; }
  if (p.x >= far) { o = vec4(rho, 0., 0., 0.); return; }
  float sum = s.r, near = 0.; int n = 0;
  for (int i = 0; i < 6; i++) {
    ivec2 q = p + D[i];
    if (q.y < 0) q = ivec2(q.x - q.y, -q.y);
    if (2 * q.y > q.x) q.y = q.x - q.y;
    vec4 t = texelFetch(S, q, 0);
    if (t.a > 0.) { n++; sum += s.r; } else { sum += t.r; if (t.g == 0.) near += t.r; } // the vapor of an edge site is about to freeze
  }
  float d = sum / 7. * gain;
  if (n == 0) { o = vec4(d, 0., 0., 0.); return; }
  float b = s.g + (1. - kappa) * d, c = s.b + kappa * d;
  bool join = n >= 4 || (n == 3 ? (b >= 1. || (near < theta && b >= alpha)) : b >= beta);
  o = join ? vec4(0., 0., b + c, now) : vec4(mu * b + gamma * c, (1. - mu) * b, (1. - gamma) * c, 0.);
}`;

export const program = (gl: WebGL2RenderingContext, fs: string) => {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]] as const) {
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
type Leaf = { t: WebGLTexture; f: WebGLFramebuffer };
type Moment = Leaf & { radius: number; steps: number; rho: number };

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
    this.step = program(gl, STEP); this.row = new Float32Array(this.W * 4);
    this.leaf = [this.make(), this.make()]; this.ghost = this.make();
  }
  private make(): Leaf {
    const gl = this.gl, t = gl.createTexture()!, f = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.W, this.H);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f };
  }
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
      gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, Math.min(W, far + 14), Math.min(H, (far >> 1) + 9));
      gl.activeTexture(gl.TEXTURE0); gl.useProgram(this.step.p);
      gl.uniform1i(u.far, far); gl.uniform1f(u.now, this.radius); gl.uniform1f(u.gain, Math.pow(w.rho / this.rho, 1 / BATCH));
      for (const n of ["rho", "beta", "alpha", "theta", "kappa", "mu", "gamma"] as const) gl.uniform1f(u[n], w[n]);
      for (let i = 0; i < BATCH; i++) {
        gl.bindTexture(gl.TEXTURE_2D, this.leaf[this.at].t); this.at ^= 1;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.leaf[this.at].f); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.SCISSOR_TEST);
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

/** The texel that holds a point of the plane, in sites from the center. */
export const fold = (X: number, Y: number): [number, number] => {
  let a = Math.atan2(Y, X), r = Math.hypot(X, Y); a = Math.abs(a) % (Math.PI / 3); a = Math.min(a, Math.PI / 3 - a);
  const y = r * Math.sin(a) * 2 / Math.sqrt(3); return [r * Math.cos(a) + y / 2, y];
};
