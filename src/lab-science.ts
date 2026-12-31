import { ART } from "./science";
// Lab only: grows crystals from the model's own numbers, one number changed at a time, and measures them.
import { Bed, fold, type Air } from "./sim";
import { air } from "./weather";
const gl = document.createElement("canvas").getContext("webgl2")!, SIZE = 200, S = 190;
const bed = new Bed(gl, SIZE);
export type Job = { label: string; air: Air | ((q: number) => Air) };
type Row = { name: string; jobs: Job[] };
/** Grows the jobs together. A crystal that needs more than `most` steps is stopped, and counts as not finished. */
const grow = async (jobs: Job[], most: number) => {
  const steps = jobs.map(() => 0), seeds = jobs.map((j, i) => bed.plant((r) => { steps[i] += 24; return typeof j.air === "function" ? j.air(r / SIZE) : j.air; })!);
  while (seeds.some((s, i) => !s.done && steps[i] < most)) {
    bed.grow(60); seeds.forEach((s, i) => { if (!s.done && steps[i] >= most) { bed.show(s); bed.pull(s); } }); await new Promise((r) => setTimeout(r));
    if (seeds.every((s, i) => s.done || steps[i] >= most)) break;
  }
  return seeds.map((s, i) => {
    const a = new Float32Array(bed.W * bed.H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, s.leaf.f); gl.readPixels(0, 0, bed.W, bed.H, gl.RGBA, gl.FLOAT, a);
    // Ice as a share of the hexagon that the six tips span, and how far the ice reaches beyond that hexagon.
    let ice = 0, all = 0, far = 0;
    for (let y = 0; y < bed.H; y++) for (let x = 2 * y; x < bed.W; x++) { const on = a[(y * bed.W + x) * 4 + 3] > 0, k = y === 0 || 2 * y === x ? 1 : 2; if (x <= s.radius) { all += k; if (on) ice += k; } if (on) far = Math.max(far, x); }
    const out = { a, radius: s.radius, steps: steps[i], done: s.done, fill: +(ice / all).toFixed(2), over: far - s.radius }; bed.free(s); return out;
  });
};
const paint = (g: CanvasRenderingContext2D, a: Float32Array, radius: number, X: number, Y: number) => {
  const im = g.createImageData(S, S), R = Math.max(radius * 1.12, 12);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const [u, v] = fold((i / S * 2 - 1) * R, (j / S * 2 - 1) * R), y = Math.min(Math.round(v), Math.round(u) >> 1), k = (y * bed.W + Math.min(bed.W - 1, Math.round(u))) * 4;
    if (a[k + 3] > 0) { const c = 95 + 90 * Math.min(a[k + 2], 1.8); im.data.set([c * .95, c * .98, c, 255], (j * S + i) * 4); }
    else im.data.set([10, 18 + 40 * a[k], 30 + 110 * a[k], 255], (j * S + i) * 4); // the vapor that is left
  }
  g.putImageData(im, X, Y);
};
/** One row of pictures for each row of jobs. Returns the sheet and the numbers. */
const sheet = async (rows: Row[], most = 60000) => {
  const c = document.createElement("canvas"), cols = Math.max(...rows.map((r) => r.jobs.length)), t0 = performance.now(); c.width = 170 + cols * (S + 6); c.height = rows.length * (S + 34);
  const g = c.getContext("2d")!, flat = rows.flatMap((r, y) => r.jobs.map((job, x) => ({ job, x, y }))), data: object[] = []; g.fillStyle = "#0b0b0d"; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < flat.length; i += 48) {
    const part = flat.slice(i, i + 48), got = await grow(part.map((p) => p.job), most);
    got.forEach((o, k) => { const { job, x, y } = part[k], X = 170 + x * (S + 6), Y = y * (S + 34) + 26; paint(g, o.a, o.radius, X, Y);
      g.font = "14px system-ui"; g.fillStyle = o.done ? "#eee" : "#ff8a70"; g.fillText(`${job.label}  ${o.done ? `${(o.steps / 1000).toFixed(1)}k` : `stopped at ${o.radius}`}  ${Math.round(o.fill * 100)}%`, X, Y - 8);
      data.push({ row: rows[y].name, label: job.label, done: o.done, radius: o.radius, steps: o.steps, fill: o.fill, over: o.over }); });
  }
  rows.forEach((r, y) => { g.fillStyle = "#fff"; g.font = "600 18px system-ui"; r.name.split("|").forEach((t, k) => g.fillText(t, 10, y * (S + 34) + 60 + k * 24)); });
  return { url: c.toDataURL("image/png"), ms: Math.round(performance.now() - t0), data };
};
/** How damp a cloud is over ice, in percent, when droplets are present. After Murphy and Koop (2005). */
const overIce = (C: number) => { const T = C + 273.15, l = Math.log, ice = 9.550426 - 5723.265 / T + 3.53068 * l(T) - .00728332 * T;
  return (Math.exp(54.842763 - 6763.22 / T - 4.21 * l(T) + .000367 * T + Math.tanh(.0415 * (T - 218.8)) * (53.878 - 1331.22 / T - 9.44523 * l(T) + .014025 * T) - ice) - 1) * 100; };
/** An analogy, not physics: numbers that make the model look like the snow crystal chart from -10 to -22 C. `damp` is 0 at ice saturation and 1 in a cloud of droplets. */
export const cloud = (C: number, damp: number): Air => {
  const near = Math.exp(-(((C + 14.3) / 1.9) ** 2)); // the narrow band where plates are thin and branch (Takahashi 2014: ferns at -14.2)
  return { rho: .46 + .14 * damp, beta: 1.62 - .34 * near, mu: .095 - .04 * near, alpha: .08, theta: 0, kappa: .003, gamma: 5e-5 };
};
Object.assign(window, { sheet, air, cloud, overIce });
document.title = "ready";

/** The small pictures for the chart of temperature and moisture, as one sheet with no background: a column for each temperature, a row for each moisture. */
const chart = async () => {
  const { C, damp, n } = ART, c = document.createElement("canvas"); c.width = C.length * n; c.height = damp.length * n; const g = c.getContext("2d")!, all = damp.flatMap((d) => C.map((t) => ({ label: "", air: cloud(t, d) })));
  (await grow(all, 60000)).forEach((o, i) => {
    const im = g.createImageData(n, n), R = o.radius * 1.04, a = Math.PI / 6;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let on = 0; for (let k = 0; k < 9; k++) { const X = ((x + (k % 3 + .5) / 3) / n * 2 - 1) * R, Y = (1 - (y + (Math.floor(k / 3) + .5) / 3) / n * 2) * R, [u, v] = fold(X * Math.cos(a) + Y * Math.sin(a), -X * Math.sin(a) + Y * Math.cos(a)), q = Math.min(bed.W - 1, Math.round(u)); if (o.a[(Math.min(Math.round(v), q >> 1) * bed.W + q) * 4 + 3] > 0) on++; } im.data.set([74, 112, 156, on / 9 * 255], (y * n + x) * 4); }
    g.putImageData(im, i % C.length * n, Math.floor(i / C.length) * n);
  });
  return c.toDataURL("image/webp", .9);
};
Object.assign(window, { chart });
