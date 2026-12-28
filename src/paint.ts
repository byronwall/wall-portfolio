import { clamp, lerp, pigment, shade, type RGB } from "./color.ts";
import { between, fbm, noise, smooth, type Rng } from "./kit.ts";

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type Dab = {
  x: number; y: number; len: number; wid: number; ang: number; rgb: RGB;
  second?: RGB; // streaked in, not fully mixed
  bend?: number; thick?: number; dry?: number; // dry 0-1: bristles run out of paint
};

/** A paint surface with height. Lay paint down, then light it once. */
export class Paint {
  col: Float32Array; hgt: Float32Array; wet: Float32Array;
  w: number; h: number;
  constructor(w: number, h: number) {
    this.w = w | 0; this.h = h | 0;
    const n = this.w * this.h;
    this.col = new Float32Array(n * 3); this.hgt = new Float32Array(n); this.wet = new Float32Array(n);
  }
  private put(i: number, c: RGB, a: number, z: number) {
    const w = this.wet[i], k = a / (a + w * (1 - a) || 1), j = i * 3;
    this.col[j] = lerp(this.col[j], c[0], k); this.col[j + 1] = lerp(this.col[j + 1], c[1], k); this.col[j + 2] = lerp(this.col[j + 2], c[2], k);
    this.wet[i] = a + w * (1 - a);
    this.hgt[i] = lerp(this.hgt[i], this.hgt[i] * 0.35 + z, a);
  }
  /** One loaded brush or knife stroke. */
  stroke(d: Dab, r: Rng) {
    const s = (r() * 1e6) | 0, { len, wid } = d, bend = d.bend ?? 0, thick = d.thick ?? 1, dry = d.dry ?? 0.15;
    const ca = Math.cos(d.ang), sa = Math.sin(d.ang), R = Math.hypot(len / 2, wid / 2) + Math.abs(bend) * len + 4;
    const x0 = Math.max(0, (d.x - R) | 0), x1 = Math.min(this.w - 1, (d.x + R) | 0), y0 = Math.max(0, (d.y - R) | 0), y1 = Math.min(this.h - 1, (d.y + R) | 0);
    const steps = 24, mix = Array.from({ length: steps }, (_, i) => (d.second ? pigment([[d.rgb, 1 - (i / steps) * 0.85], [d.second, (i / steps) * 0.85]]) : d.rgb));
    const bris = 26 + wid * 0.12, freq = bris / wid;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x - d.x, dy = y - d.y;
      const u = (dx * ca + dy * sa) / (len / 2);
      if (u < -1.2 || u > 1.2) continue;
      const v = (-dx * sa + dy * ca) / (wid / 2) - bend * (u * u - 0.4) * (len / wid);
      if (v < -1.2 || v > 1.2) continue;
      const line = noise(v * wid * 0.5 * freq + 50, u * 1.6 + 9, s); // one bristle, nearly constant along the stroke
      const edge = 1 - Math.abs(v) ** 2.6 + (fbm(u * 2.2 + 5, v + 5, s + 1, 3) - 0.5) * 0.5;
      const tip = u > 0 ? 1.02 - 0.32 * line * (0.4 + dry * 2) + (noise(v * 5 + 9, 3, s + 2) - 0.5) * 0.25 : 0.98 + (noise(v * 3 + 9, 7, s + 3) - 0.5) * 0.3;
      const end = smooth(0, 0.07, tip - Math.abs(u));
      let a = smooth(0.0, 0.16, edge) * end;
      if (a <= 0) continue;
      const run = smooth(0.1, 1, (u + 1) / 2) * dry;
      a *= 1 - smooth(0.42, 0.7, line + run * 0.75 - 0.25) * clamp(run * 1.7);
      if (a <= 0.01) continue;
      const lip = Math.exp(-((edge - 0.2) ** 2) / 0.02) * 0.5 + Math.exp(-((tip - Math.abs(u) - 0.09) ** 2) / 0.006) * (u > 0 ? 0.9 : 0.25);
      const z = thick * (0.35 + line * 0.85 + lip) * (1 - run * 0.5);
      const m = d.second ? clamp(fbm(v * 3 + 4, u * 0.7 + 4, s + 5, 3) * 1.9 - 0.55) : 0;
      this.put(y * this.w + x, mix[Math.min(steps - 1, (m * steps) | 0)], a, z);
    }
  }
  /** A squeezed blob from the tube: a mound with a curl on top. */
  mound(x: number, y: number, rad: number, rgb: RGB, r: Rng, thick = 3) {
    const s = (r() * 1e6) | 0, turn = r() * 6.28;
    const R = rad * 1.35;
    for (let yy = Math.max(0, (y - R) | 0); yy <= Math.min(this.h - 1, y + R); yy++) for (let xx = Math.max(0, (x - R) | 0); xx <= Math.min(this.w - 1, x + R); xx++) {
      const dx = (xx - x) / rad, dy = (yy - y) / rad, a = Math.atan2(dy, dx), q = Math.hypot(dx, dy);
      const lim = 1 + (fbm(Math.cos(a) * 1.4 + 3, Math.sin(a) * 1.4 + 3, s, 3) - 0.5) * 0.55;
      const t = q / lim;
      if (t > 1.05) continue;
      const swirl = Math.sin(a + q * 8 + turn) * 0.13 * smooth(0, 0.25, q) * (1 - t);
      const z = thick * (Math.sqrt(Math.max(0, 1 - t * t)) + swirl + (fbm(dx * 2.4 + 9, dy * 2.4 + 9, s + 4, 2) - 0.5) * 0.3);
      this.put(yy * this.w + xx, rgb, smooth(1.03, 0.94, t), z);
    }
  }
  /** Drag a clean-ish knife through what is there: colors pull and mix. */
  smear(x: number, y: number, len: number, wid: number, ang: number, r: Rng) {
    const s = (r() * 1e6) | 0, ca = Math.cos(ang), sa = Math.sin(ang), sub = 0.62, n = Math.ceil(wid / sub), N = Math.ceil(len / sub);
    const carry: { c: RGB; a: number }[] = Array.from({ length: n }, () => ({ c: [0, 0, 0], a: 0 }));
    const done = new Int32Array(this.w * this.h).fill(-1);
    for (let k = 0; k < N; k++) for (let j = 0; j < n; j++) {
      const u = k * sub - len / 2, v = j * sub - wid / 2 + Math.sin(k * 0.008 + s) * wid * 0.12;
      const X = Math.round(x + u * ca - v * sa), Y = Math.round(y + u * sa + v * ca);
      if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue;
      const i = Y * this.w + X, q = carry[j];
      if (done[i] >= 0) continue;
      done[i] = 1;
      if (this.wet[i] > 0.3) {
        const under: RGB = [this.col[i * 3], this.col[i * 3 + 1], this.col[i * 3 + 2]];
        // Two paints meet on the blade: mix as pigment now and then, blend in between.
        if (!q.a) q.c = under;
        else if (k % 9 === j % 9) q.c = pigment([[q.c, 0.8], [under, 0.2]]);
        q.a = lerp(q.a, 1, 0.2);
      } else q.a *= 0.995;
      const b = noise(j * 0.22, k * 0.006, s);
      const a = q.a * smooth(0.2, 0.42, b + 0.42 * (1 - k / N)) * smooth(0, 5, Math.min(j, n - j)) * 0.95;
      if (a > 0.02) this.put(i, q.c, a, 0.25 + b * 0.9);
    }
  }
  /** Light from the top left; paint throws a short shadow. `ground` fills bare pixels. */
  render(ctx: Ctx, ground: (x: number, y: number) => RGB, gloss = 0.5) {
    const { w, h, hgt, wet, col } = this, im = ctx.createImageData(w, h), d = im.data, k = 1000 / Math.max(w, h);
    const off = Math.max(2, Math.round(4 / k)), up = new Float64Array(w * h), H = (x: number, y: number) => up[(y < 0 ? 0 : y >= h ? h - 1 : y) * w + (x < 0 ? 0 : x >= w ? w - 1 : x)]; for (let i = 0; i < up.length; i++) up[i] = hgt[i] * wet[i];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, a = wet[i], g = ground(x, y);
      let sh = 0;
      for (let q = 1; q <= 3; q++) sh += Math.max(0, H(x - off * q * 0.6 | 0, y - off * q | 0) - H(x, y) - 0.12 * q);
      const dark = 1 - Math.min(0.42, sh * 0.13);
      let R = g[0], G = g[1], B = g[2];
      if (a > 0.004) {
        const nx = (H(x - 1, y) - H(x + 1, y)) * 0.9, ny = (H(x, y - 1) - H(x, y + 1)) * 0.9;
        const l = -(nx * 0.55 + ny * 0.83), len = Math.sqrt(nx * nx + ny * ny + 1);
        const diff = clamp(l / len, -0.75, 0.75), spec = Math.max(0, (l * 0.62 + 0.78) / len - 0.86) * 5 * gloss;
        const f = 1 + diff * (diff < 0 ? 0.62 : 0.3), sp = Math.min(0.62, spec) * 215;
        const j = i * 3;
        R = lerp(R, clamp(col[j] * f + sp, 0, 255), a); G = lerp(G, clamp(col[j + 1] * f + sp, 0, 255), a); B = lerp(B, clamp(col[j + 2] * f + sp, 0, 255), a);
      }
      d[i * 4] = R * dark; d[i * 4 + 1] = G * dark; d[i * 4 + 2] = B * dark; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }
}

/** Slightly uneven hand-mixed version of a color. */
export const vary = (c: RGB, r: Rng, k = 0.03): RGB => shade(c, between(r, -k, k), between(r, 0.92, 1.06));
