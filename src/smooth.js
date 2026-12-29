/**
 * Fills RGBA pixels with a smooth gradient that has one main form.
 * g: { shape, angle, bend, grain, phase, stops: [[hex, at], ...] }, with bend, grain and phase from 0 to 1.
 * shape: "edge", "silk", "horizon", "petals", "ring", "tubes", "strands" or "glass". Each phase is another composition.
 */
export function smoothGradient(data, w, h, g) {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const { sin, cos, exp, hypot, floor, abs, PI } = Math, bell = (x, s) => exp(-((x / s) ** 2));
  // Colors mix in OKLab, like "in oklab" in CSS.
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  const lab = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), n = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * n, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * n, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * n];
  };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], chroma = (c) => hypot(c[1], c[2]);
  /** A blend that goes around the color wheel. Straight across, two opposite hues would meet in brown or gray. */
  const blend = (a, b, t) => {
    const A = chroma(a), B = chroma(b), c = mix(a, b, t), k = ease(0.02, 0.06, Math.min(A, B)); if (!k) return c;
    const p = Math.atan2(a[2], a[1]); let d = Math.atan2(b[2], b[1]) - p; d -= 2 * PI * Math.round(d / 2 / PI); const q = (A + (B - A) * t) * (1 - 0.2 * sin(PI * t) * (abs(d) / PI)), e = p + d * t; return mix(c, [c[0], q * cos(e), q * sin(e)], k);
  };

  // The room a stop has on the line is the room its color gets in the form.
  const at = g.stops.map((s) => s[1]), all = g.stops.map(([hex], i) => ({ c: lab(hex), room: clamp(((at[i + 1] ?? 100) - (at[i - 1] ?? 0)) / 100, 0.14, 0.4) })).sort((a, b) => a.c[0] - b.c[0]);
  // A dull picture gets a little more color, so that its forms do not turn to mud.
  const most = Math.max(...all.map((q) => chroma(q.c))), lift = most > 0.025 ? clamp(0.14 / most, 1, 1.5) : 1; for (const q of all) q.c = [q.c[0], q.c[1] * lift, q.c[2] * lift];
  // Browns, olives and beiges stay, but in a small place.
  for (const q of all) if (all.length > 2 && chroma(q.c) < 0.08 && q.c[0] > 0.35 && q.c[0] < 0.8) q.room *= 0.35;
  // From dark to light, but two neighbors trade places when that keeps gray out of the blend between them.
  const gray = (a, b) => Math.max(0, (chroma(a.c) + chroma(b.c)) / 2 - chroma(mix(a.c, b.c, 0.5)));
  const cost = (l) => l.reduce((t, q, i) => (i ? t + 3 * gray(l[i - 1], q) + 1.2 * Math.max(0, l[i - 1].c[0] - q.c[0]) : 0), 0);
  for (let pass = 0; pass < 4; pass++) for (let i = 1; i < all.length - 2; i++) { const l = [...all]; [l[i], l[i + 1]] = [l[i + 1], l[i]]; if (cost(l) < cost(all) - 1e-6) all.splice(0, all.length, ...l); }
  // The ground is the darkest color, taken down almost to black. A pale picture gets a deep color instead. The light is the lightest color, taken up almost to white.
  const low = all[0].c, top = all[all.length - 1].c, pale = low[0] > 0.55, dark = pale ? [0.36, low[1] * 0.75, low[2] * 0.75] : [Math.min(low[0], 0.13), low[1] * 0.3, low[2] * 0.3], hot = [Math.max(top[0], 0.94), top[1] * 0.45, top[2] * 0.45];
  const body = all.filter((q, i) => pale || i || q.c[0] > 0.2 || all.length < 3);

  // Colors as a table, blurred so that no stop shows as a line. l: [place, color], in order.
  const N = 1024, ramp = (l, blur = 0.04) => {
    const raw = Array.from({ length: N }, (_, i) => { const t = i / (N - 1), j = l.findIndex(([p]) => p >= t); return j < 0 ? l[l.length - 1][1] : j ? blend(l[j - 1][1], l[j][1], (t - l[j - 1][0]) / (l[j][0] - l[j - 1][0] || 1)) : l[0][1]; });
    const R = Math.round(blur * 2.5 * N), k = Array.from({ length: 2 * R + 1 }, (_, i) => bell((i - R) / N, blur * 1.414)), total = k.reduce((a, b) => a + b);
    return raw.map((_, i) => { const o = [0, 0, 0]; for (let j = -R; j <= R; j++) { const q = raw[clamp(i + j, 0, N - 1)], f = k[j + R] / total; o[0] += q[0] * f; o[1] += q[1] * f; o[2] += q[2] * f; } return o; });
  };
  const read = (table, t) => table[Math.round(clamp(t) * (N - 1))];
  /** The body colors, spread from a to b by their room. */
  const spread = (l, a, b) => { const sum = l.reduce((t, q) => t + q.room, 0); let x = 0; return l.map((q) => { const p = a + ((b - a) * (x + q.room / 2)) / sum; x += q.room; return [p, q.c]; }); };
  /** What a color becomes in low light. Orange and yellow turn to red on the way down, not to brown. */
  const deep = (c) => { const q = chroma(c), a = Math.atan2(c[2], c[1]), e = a > 0.5 && a < 2 ? a - 0.55 * ease(0.5, 0.9, a) : a, k = Math.min(q * 0.95, 0.15); return [Math.min(c[0] * 0.55, 0.36), k * cos(e), k * sin(e)]; };
  /** Ground, colors, light: the ramp that most forms are lit with. */
  const glow = ramp([[0, dark], [0.07, dark], [0.17, deep(body[0].c)], ...spread(body, 0.2, 0.92), [1, hot]]), colors = ramp(spread(body, 0, 1), 0.06);

  const { bend, phase } = g, T = PI * 2, size = Math.sqrt(w * h), px = 1 / size, grain = g.grain * 0.4, rnd = (i) => { const v = sin((floor(phase * 100) + 1) * 12.9898 + i * 78.233) * 43758.5453; return v - floor(v); }, turn = (i) => rnd(i) * T;
  const hash = (i, k) => { const v = sin(i * 127.1 + k * 311.7 + phase * 74.7) * 43758.5453; return v - floor(v); }, wave = (x, k) => { const i = floor(x), t = x - i, s = t * t * t * (t * (t * 6 - 15) + 10); return hash(i, k) * (1 - s) + hash(i + 1, k) * s; };
  /** Slow, smooth bends. */
  const [p1, p2, p3, p4] = [1, 2, 3, 4].map(turn), sway = (u, v) => bend * (0.3 * sin(v * 2.6 + u * 1.1 + p1) + 0.1 * sin(v * 5.1 - u * 2.3 + p2));

  const forms = {
    /** A hot edge: light at a line that goes in and out of focus, a long fade through every color, then black. */
    edge: () => {
      const table = ramp([[0, hot], [0.05, body[body.length - 1].c], ...spread([...body].reverse(), 0.07, 0.6), [0.66, deep(body[0].c)], [0.8, dark], [1, dark]], 0.022), back = colors[floor(N * 0.12)], n = 1.05;
      return (u, v, noise) => {
        const f = (u + sway(u, v) + 0.12 * bend * sin(u * 5 + v * 3.2 + p3)) * n + 1.05 + 0.3 * (rnd(9) - 0.5), i = floor(f), t = f - i, d = 1 - t, soft = 0.012 + 0.1 * ease(-0.3, 1, sin(v * 2.9 + p4 + i));
        const c = read(table, t + noise * grain * 0.9 * ease(0.02, 0.4, t)), near = (d) => mix(dark, back, 0.9 * exp(-d / 0.06) * clamp(1 + noise * grain * 1.5)); return t < soft ? mix(near(0), c, ease(0, soft, t)) : t > 0.7 ? mix(c, near(d), ease(0.7, 0.8, t)) : c;
      };
    },
    /** Cloth in low light: folds of many widths, each sharp on one side and soft on the other, some lit and some not. */
    silk: () => (u, v, noise) => {
      const x = u + 0.8 * sway(u, v), q = x * 2.6 + 0.5 * sin(x * 3.1 + v * 0.9 + p3) + rnd(5) * 3, i = floor(q), t = q - i, s = 0.05 + 0.3 * wave(v * 1.3 + i * 7, 3), lit = 0.42 + 0.62 * wave(v * 1.1 + i * 3.7, 1);
      const fold = t ** 1.4 * (1 - ease(1 - s, 1, t)) * 1.25, q2 = q * 2.3 + 0.6 * sin(v * 1.7 + p4), j = floor(q2), t2 = q2 - j, fine = t2 ** 2 * (1 - ease(0.7, 1, t2)) * wave(v * 1.6 + j * 5.3, 2);
      const k = 0.06 + fold * lit + 0.2 * fine * (0.3 + fold); return read(glow, k + noise * grain * 0.55 * ease(0, 0.5, k) * (1.1 - k));
    },
    /** The edge of a planet: a thin bright rim, air that fades up through every color, and stars. */
    horizon: () => {
      const R = 2.4 - 1.7 * bend, off = 0.12 * (rnd(3) - 0.5), lean = 0.5 * (rnd(4) - 0.5), rim = 0.4 * (rnd(5) - 0.5), air = ramp([[0, dark], [0.05, dark], [0.14, deep(body[0].c)], ...spread(body, 0.17, 0.86), [1, hot]], 0.035), under = colors[floor(N * 0.3)];
      return (u, v, noise, x, y) => {
        const d = hypot(u + R + off, v - lean) - R, m = 0.35 + 0.65 * bell(v - rim, 0.55); if (d < 0) { const c = mix(dark, under, 0.75 * m * exp(d / 0.16) * clamp(1 + noise * grain * 2.2)); return mix(c, hot, m * exp(d / 0.012)); }
        const t = 0.72 * m * exp(-d / 0.4) + 0.3 * m * exp(-d / 0.06), c = read(air, t + noise * grain * 0.8 * ease(0, 0.3, t) * (1.05 - t)), star = t < 0.35 && hash(floor(x / dot), floor(y / dot) + 0.5) > 0.9993; return star && !pale ? mix(c, hot, 0.3 + 0.6 * hash(x, y)) : c;
      };
    },
    /** Big leaves from one root. Each has its own color, a lit edge that goes in and out of focus, and the shadow of the leaf above it. */
    petals: () => {
      const n = 3.3, X = -1.05, Y = -0.8 + 0.5 * rnd(6), l = [...body].sort((a, b) => chroma(b.c) - chroma(a.c)).slice(0, 3), hero = 9 + floor(rnd(8) * 3), pairs = l.map((q, i) => ({ c: q.c, low: deep(q.c), next: ramp([[0, q.c], [1, l[(i + 1) % l.length].c]], 0.01) }));
      return (u, v, noise) => {
        const a = u - X, b = v - Y, r = hypot(a, b), z = (Math.atan2(b, a) + bend * 0.5 * sin(r * 1.9 + p2)) * n + 9, q = z + 0.36 * sin(z * 2.3 + p4), i = floor(q), t = q - i, w = r / n, edge = (1 - t) * w, soft = 0.004 + 0.05 * ease(0, 1, sin(r * 3.1 + i * 2 + p3));
        const lit = (i, t) => { const k = clamp(ease(-0.1, 0.95, t) * (0.72 + 0.28 * sin(r * 2.2 + i * 2.6 + p1)) + noise * grain * 0.4 * t * (1 - t) * 2 + 0.05), { c, low, next } = pairs[((i % l.length) + l.length) % l.length]; return k < 0.3 ? mix(dark, low, ease(0, 0.3, k)) : k < 0.65 ? mix(low, c, ease(0.3, 0.65, k)) : read(next, 0.75 * ease(0.65, 1.05, k)); };
        const first = i % 3 === hero % 3 ? 1 : 0.3, o = mix(lit(i, t), hot, first * (0.85 * exp(-abs(edge - soft) / (0.007 + soft * 0.5)) + 0.4 * exp(-edge / 0.1)) * (0.3 + 0.7 * wave(r * 2.1 + i * 3, 4))); return edge < soft ? mix(lit(i + 1, 0), o, ease(0, soft, edge)) : o;
      };
    },
    /** A thick ring of light with a black middle, bright on one side. */
    ring: () => {
      const cx = (rnd(6) < 0.5 ? -1 : 1) * (0.3 + 0.16 * rnd(3)), cy = 0.7 * (rnd(4) - 0.5), R = 0.66 - 0.24 * bend, side = turn(5);
      return (u, v, noise) => {
        const a = u - cx, b = (v - cy) * 0.85, th = Math.atan2(b, a), r = hypot(a, b) + 0.05 * bend * sin(th * 2 + p1), d = r - R, m = 0.5 + 0.5 * cos(th - side), W = 0.12 + 0.12 * m;
        const inner = ease(-0.012 - 0.4 * (1 - m), 0.012 + 0.03 * (1 - m), d + 0.03), t = inner * exp(-((Math.max(0, d) / (W * 1.35)) ** 1.5)) * (0.42 + 0.56 * m), far = 0.16 * exp(-(((r - R * 2.25) / 0.13) ** 2)) * (1 - 0.6 * m), crest = 0.4 * m ** 3 * bell(d + 0.005, 0.022), k = Math.max(t, far) + crest; return read(glow, k + noise * grain * 0.8 * ease(0, 0.4, k) * (1.05 - k));
      };
    },
    /** Thick glossy tubes. The colors change along each one, and the light falls across it. */
    tubes: () => {
      const loop = ramp(spread([...body, ...[...body].reverse()], 0, 1), 0.06), lows = loop.map(deep), list = [{ R: 0.24, tilt: 0.75, t: p1, x: 0.05, far: 0.45 + 0.3 * rnd(7) }, { R: 0.21, tilt: -0.55, t: p2, x: -0.05, far: rnd(8) * 0.3 }], A = 0.2 * bend, K = 2.6, ground = deep(body[0].c);
      return (u, v, noise) => {
        let c = mix(dark, ground, 0.4 * bell(hypot(u, v), 0.6)), on = 0; for (const { R, tilt, t, x, far } of list) {
          const s = sin(tilt), k = cos(tilt), a = v * k + u * s, b = u * k - v * s - x; if (abs(b) > R + 1.7 * A + 0.35) continue; const f = (q) => A * (sin(q * K + t) - sin(t) * 0.6), slope = (q) => A * K * cos(q * K + t); let q = a; for (let i = 0; i < 3; i++) q -= (q - a + (f(q) - b) * slope(q)) / (1 + slope(q) ** 2);
          const d = Math.sign(b - f(a)) * hypot(a - q, b - f(q)), e = d / R, soft = px + 0.02 * ease(0, 1, sin(q * 2 + p3)), shade = 1 - 0.8 * on * exp(-Math.max(0, abs(d) - R) / 0.09); c = [c[0] * shade, c[1] * shade, c[2] * shade]; if (abs(d) > R) continue;
          const at = far + q * 0.42 + 0.08 * e, m = abs(((at % 2) + 2) % 2 - 1), body = read(loop, m), low = read(lows, m), side = clamp(0.5 - 0.62 * (e - 0.05) + noise * grain * 0.35), l = 0.12 + 0.95 * side * Math.sqrt(Math.max(0, 1 - e * e * 0.96)) ** 0.7;
          let o = l < 0.4 ? mix(dark, low, ease(0, 0.4, l)) : mix(low, body, ease(0.4, 0.8, l)); o = mix(o, hot, 0.8 * bell(e + 0.5, 0.16) * (0.35 + 0.65 * wave(q * 2.2 + far * 9, 5)) + 0.2 * bell(e + 0.45, 0.35)); o = mix(o, body, 0.45 * bell(e - 0.93, 0.07)); const cover = 1 - ease(R - soft - px, R, abs(d)); c = mix(c, o, cover); on = Math.max(on, cover);
        } return c;
      };
    },
    /** Hair or water: hundreds of fine lines that follow one bend. */
    strands: () => (u, v, noise) => {
      const x = u + 1.1 * sway(u * 0.6, v) + 0.12 * v, y = v + 0.3 * u, s = x + 0.03 * sin(y * 3 + x * 9 + p3), band = exp(-(((s + 0.02) / (0.3 + 0.07 * sin(y * 2 + p4))) ** 4));
      const big = wave(s * 4.5 + 0.3 * sin(y * 2.2), 1) ** 1.5 * 1.2, light = 0.3 + 0.75 * bell(s + 0.05 * sin(y * 1.9 + p2) - 0.12 * (rnd(7) - 0.5), 0.13) * (0.55 + 0.45 * sin(y * 2.4 + p1)), mid = wave(s * 26 + 0.5 * sin(y * 1.7 + 2), 2), fine = wave(s * 95 + 0.4 * sin(y * 2.7), 3), k = band * (0.14 + 0.36 * big + 0.62 * light * (0.55 + 0.75 * mid) + 0.24 * (fine - 0.5) * (0.35 + light)); return read(glow, k * 1.12 + 0.02 + noise * grain * 0.25 * band);
    },
    /** A soft glow seen through ribbed glass. */
    glass: () => {
      const n = 4.6, look = (u, v) => { const q = u + 0.9 * sway(v * 0.5, u * 0.8) + 0.16 * sin(v * 2.4 + p3); return 0.95 * bell(q - 0.02, 0.26) + 0.4 * bell(q + 0.6, 0.2); };
      return (u, v, noise) => {
        const z = v * n + 0.5 + bend * (0.9 * u * u + 0.35 * sin(u * 2.4 + p2)), q = z + 0.24 * sin(z * 2.1 + p4) + 0.1 * sin(z * 5.3 + p1), i = floor(q), t = q - i, k0 = 0.7 + 0.6 * wave(i * 1.7, 6), pull = t * t * t, k = look(u + (0.34 * pull - 0.08) * k0 * (0.4 + bend) + 0.05 * sin(i * 2.4 + p2), v + 0.05 * t) * (0.6 + 0.55 * wave(i * 2.3, 7));
        const seam = (1 - t) / n, start = t / n, shade = (1 - 0.8 * exp(-seam / 0.03)) * (1 - 0.4 * exp(-start / 0.006)) * (1 - 0.25 * ease(0.45, 1, t)), c = read(glow, k * shade + noise * grain * 0.35 * ease(0, 0.4, k)), lip = 0.8 * ease(0.2, 0.6, wave(i * 3.1 + u * 1.5, 8));
        return mix(c, hot, lip * bell(start - 0.012, 0.006) * ease(0.1, 0.8, k) + 0.1 * bell(t - 0.3, 0.12) * k);
      };
    },
  };

  const dot = Math.max(1, Math.round(size / 1000)), color = forms[g.shape](), a = (g.angle * PI) / 180, s = sin(a), c = cos(a);
  const random = (x, y) => { let e = Math.imul(x + 101, 374761393) + Math.imul(y + 57, 668265263); e = Math.imul(e ^ (e >>> 13), 1274126177); return ((e ^ (e >>> 16)) >>> 0) / 4294967296; };
  // Film grain: each cell shares some of its value with its neighbors, so it clumps and does not look like sand.
  const W = Math.ceil(w / dot) + 2, row = (y) => { const l = new Float32Array(W), o = new Float32Array(W); for (let x = 0; x < W; x++) l[x] = random(x, y) + random(x, y + 5003) - 1; for (let x = 0; x < W; x++) o[x] = 0.62 * l[x] + 0.3 * ((l[x - 1] ?? 0) + (l[x + 1] ?? 0)); return o; }; let rows = [];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const gx = floor(x / dot) + 1, gy = floor(y / dot); if (!x && !(y % dot)) rows = [rows[1] ?? row(gy), rows[2] ?? row(gy + 1), row(gy + 2)];
    const noise = 1.15 * (0.62 * rows[1][gx] + 0.3 * (rows[0][gx] + rows[2][gx])), X = (x + 0.5 - w / 2) / size, Y = (y + 0.5 - h / 2) / size, [L, A, B] = color(X * s - Y * c, X * c + Y * s, noise, x, y), v = L + noise * g.grain * 0.09 * (0.15 + 3.4 * L * (1 - L)) + (random(x, y + 9001) - 0.5) * 0.008;
    const l = (v + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (v - 0.1055613458 * A - 0.0638541728 * B) ** 3, n = (v - 0.0894841775 * A - 1.291485548 * B) ** 3;
    data[i] = gam(clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * n)); data[i + 1] = gam(clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * n)); data[i + 2] = gam(clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * n)); data[i + 3] = 255;
  }
}
