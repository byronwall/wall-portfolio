/**
 * Fills RGBA pixels with a smooth gradient that has one main form: sheet, silk, petals, crescent or tubes.
 * g: { shape, angle, bend, grain, phase, stops: [[hex, at], ...] }, with bend, grain and phase from 0 to 1.
 */
export function smoothGradient(data, w, h, g) {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  // Colors mix in OKLab, like "in oklab" in CSS.
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  const lab = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), n = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * n, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * n, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * n];
  };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const chroma = (c) => Math.hypot(c[1], c[2]), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  // The room a stop has on the line is the room its color gets in the form.
  const at = g.stops.map((s) => s[1]), room = (i) => clamp(((at[i + 1] ?? 100) - (at[i - 1] ?? 0)) / 100, 0.12, 0.5);
  const all = g.stops.map(([hex], i) => ({ c: lab(hex), room: room(i) })).sort((a, b) => a.c[0] - b.c[0]);
  // From dark to light, but two neighbors trade places when that keeps gray out of the blend between them.
  const gray = (a, b) => Math.max(0, (chroma(a.c) + chroma(b.c)) / 2 - chroma(mix(a.c, b.c, 0.5)));
  const cost = (l) => l.reduce((t, q, i) => (i ? t + 3 * gray(l[i - 1], q) + 1.2 * Math.max(0, l[i - 1].c[0] - q.c[0]) : 0), 0);
  for (let pass = 0; pass < 4; pass++) for (let i = 1; i < all.length - 2; i++) { const l = [...all]; [l[i], l[i + 1]] = [l[i + 1], l[i]]; if (cost(l) < cost(all) - 1e-6) all.splice(0, all.length, ...l); }

  /** A blend that keeps its color: two opposite hues would meet in brown or gray. */
  const blend = (a, b, t) => { const c = mix(a, b, t), now = chroma(c), want = chroma(a) + (chroma(b) - chroma(a)) * t, k = now > 0.004 ? Math.min(2.2, 1 + 0.75 * (want / now - 1)) : 1; return [c[0], c[1] * k, c[2] * k]; };
  // A list of colors as a table, blurred so that no stop shows as a line.
  const N = 1024, ramp = (l, blur = 0.045) => {
    const sum = l.reduce((t, q) => t + q.room, 0); let x = 0; const p = l.map((q) => { const v = (x + q.room / 2) / sum; x += q.room; return v; }), table = [];
    const raw = Array.from({ length: N }, (_, i) => { const t = i / (N - 1), j = p.findIndex((v) => v >= t); return j < 0 ? l[l.length - 1].c : j ? blend(l[j - 1].c, l[j].c, (t - p[j - 1]) / (p[j] - p[j - 1])) : l[0].c; });
    const R = Math.round(blur * 2.5 * N), k = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-(((i - R) / (blur * N)) ** 2) / 2)), total = k.reduce((a, b) => a + b);
    for (let i = 0; i < N; i++) { const o = [0, 0, 0]; for (let j = -R; j <= R; j++) { const q = raw[clamp(i + j, 0, N - 1)], f = k[j + R] / total; o[0] += q[0] * f; o[1] += q[1] * f; o[2] += q[2] * f; } table.push(o); }
    return table;
  };
  const read = (table, t) => table[Math.round(clamp(t) * (N - 1))];
  const deep = ({ c, room }) => ({ c: [Math.min(c[0], 0.13), c[1] * 0.25, c[2] * 0.25], room }), dark = deep(all[0]).c;
  const { bend, phase } = g, T = Math.PI * 2, size = Math.max(w, h), px = 1 / size, grain = g.grain * 0.36;

  /** Sheets one behind another. Each fades up from its darkest color and stops at a crisp, light edge. */
  const sheets = (ramps, n, amp) => {
    const field = (u, v) => (u + 0.9 * bend * amp * (v - 0.1) ** 2 + 0.2 * bend * Math.sin(v * 5.2 + u * 1.6 + phase * T)) * n + phase + 0.5;
    return (u, v, noise) => {
      const f = field(u, v), i = Math.floor(f), t = f - i, edge = 1.6 * Math.hypot(field(u + px, v) - f, field(u, v + px) - f), of = (k) => ramps[((k % ramps.length) + ramps.length) % ramps.length], c = read(of(i), t + noise * grain * Math.sin(Math.PI * t) ** 0.8);
      return t > 1 - edge ? mix(c, read(of(i + 1), 0), (t - 1 + edge) / edge) : c;
    };
  };
  const forms = {
    sheet: () => sheets([ramp(all)], 1.6, 1),
    petals: () => { const l = all.length > 3 && all[0].c[0] < 0.45 ? all.slice(1) : all; return sheets(l.length > 2 ? [ramp(l.slice(0, -1), 0.07), ramp(l.slice(1), 0.07)] : [ramp(l, 0.07)], 1.8, -1); },
    /** Folds that lie over each other and let some light through. */
    silk: () => {
      const table = ramp([...all].reverse()), folds = [[-0.44, -0.12], [-0.17, 0.24], [0.07, -0.2], [0.3, 0.2]].map(([x, lean], i) => ({ x: x + (phase - 0.5) * 0.12, lean, turn: i * 0.7 + phase * T }));
      return (u, v, noise) => {
        let c = read(table, 1); for (const { x, lean, turn } of folds) { const d = (u - x - lean * v - 0.13 * bend * Math.sin(v * 3.4 + turn)) / Math.hypot(1, lean), on = ease(-px, px, d); if (!on) continue; const t = d / 0.42, q = read(table, t + noise * grain * ease(0, 0.3, t)); c = mix(c, [Math.max(q[0], c[0] * 0.5 + q[0] * 0.55), q[1] * 0.9 + c[1] * 0.1, q[2] * 0.9 + c[2] * 0.1], on * 0.97 * (1 - ease(0.3, 1.05, t))); } return c;
      };
    },
    /** A great ball lit from one side: a thin rim in the odd color out, then light to dark. */
    crescent: () => {
      const l = [...all].reverse(), odd = l.slice(0, -1).map((q) => ({ q, d: chroma(q.c) + l.reduce((t, o) => t + far(q.c, o.c), 0) / l.length })).reduce((a, b) => (b.d > a.d ? b : a)).q, rest = l.length > 2 ? l.filter((q) => q !== odd) : l;
      const table = ramp([{ c: odd.c, room: 0.1 }, ...rest, { c: dark, room: 0.25 }], 0.028), R = 1.05 - 0.75 * bend, edge = 0.1 + 0.16 * (phase - 0.5);
      return (u, v, noise) => { const e = Math.hypot(u - edge + R, v) - R, t = -(Math.hypot(u - edge + R + 0.2, v - 0.08) - R - 0.21) / 0.72; return mix(read(table, t + noise * grain * ease(0.04, 0.4, t)), dark, ease(-px, px, e)); };
    },
    /** Two thick round tubes, the cool colors under the warm ones. */
    tubes: () => {
      const l = [...all].sort((a, b) => a.c[2] - b.c[2]), n = Math.ceil(l.length / 2), order = (q) => { const o = q.sort((a, b) => a.c[0] - b.c[0]); return ramp(o.length > 1 ? o : [{ c: mix(dark, o[0].c, 0.5), room: 0.2 }, o[0]], 0.06); };
      const tubes = [{ table: order(l.slice(0, n)), R: 0.105, tilt: 0.7, turn: phase * T }, { table: order(l.slice(n)), R: 0.095, tilt: -0.6, turn: phase * T + 2 }], A = 0.17 * bend, K = 4.2;
      return (u, v, noise) => {
        let c = dark; for (const { table, R, tilt, turn } of tubes) {
          const s = Math.sin(tilt), k = Math.cos(tilt), a = v * k + u * s, b = u * k - v * s, f = (q) => A * (Math.sin(q * K + turn) - Math.sin(turn)), slope = (q) => A * K * Math.cos(q * K + turn); let q = a; for (let i = 0; i < 4; i++) q -= ((q - a) + (f(q) - b) * slope(q)) / (1 + slope(q) ** 2);
          const d = Math.sign(b - f(a)) * Math.hypot(a - q, b - f(q)), shade = 1 - 0.6 * Math.exp(-Math.max(0, Math.abs(d) - R) / 0.03); c = mix(read(table, d / R / 2 + 0.5 + noise * grain * 0.2), c.map((x) => x * shade), ease(R - px, R + px, Math.abs(d)));
        } return c;
      };
    },
  };

  const color = forms[g.shape](), a = (g.angle * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), dot = Math.max(1, Math.round(size / 1000));
  const random = (x, y, k) => { let e = Math.imul(x + k * 101, 374761393) + Math.imul(y + k * 57, 668265263); e = Math.imul(e ^ (e >>> 13), 1274126177); return ((e ^ (e >>> 16)) >>> 0) / 4294967296; };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const X = (x + 0.5 - w / 2) / size, Y = (y + 0.5 - h / 2) / size, gx = Math.floor(x / dot), gy = Math.floor(y / dot), [L, A, B] = color(X * s - Y * c, X * c + Y * s, random(gx, gy, 1) + random(gx, gy, 2) - 1), v = L + (random(x, y, 3) - 0.5) * 0.012;
    const l = (v + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (v - 0.1055613458 * A - 0.0638541728 * B) ** 3, n = (v - 0.0894841775 * A - 1.291485548 * B) ** 3;
    data[i] = gam(clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * n)); data[i + 1] = gam(clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * n)); data[i + 2] = gam(clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * n)); data[i + 3] = 255;
  }
}
