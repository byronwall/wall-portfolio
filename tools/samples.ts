// Paints the bundled test images. Run: node tools/samples.ts
import { createCanvas, type Canvas } from "@napi-rs/canvas";
import { mkdirSync, writeFileSync } from "node:fs";
import { fromHex, lerp, mixLab, toLab, toRgb, type RGB } from "../src/color.ts";
import { between, fbm, noise, pick, rng, type Rng } from "../src/kit.ts";
import { Paint, vary, type Ctx } from "../src/paint.ts";

const W = 1200, H = 900, out = new URL("../public/samples/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const c = (h: string) => fromHex(h);
const mx = (a: string | RGB, b: string | RGB, t: number): RGB => toRgb(mixLab(toLab(...(typeof a === "string" ? c(a) : a)), toLab(...(typeof b === "string" ? c(b) : b)), Math.max(0, Math.min(1, t))));
const grad = (st: [number, string][], t: number): RGB => { for (let i = 1; i < st.length; i++) if (t <= st[i][0]) return mx(st[i - 1][1], st[i][1], (t - st[i - 1][0]) / (st[i][0] - st[i - 1][0])); return c(st.at(-1)![1]); };
type Scene = (x: number, y: number) => { rgb: RGB; ang: number; size?: number };

function save(name: string, cv: Canvas) { writeFileSync(out + name + ".jpg", cv.toBuffer("image/jpeg", 88)); console.log(name); }
function painted(name: string, scene: Scene, seed: number, extra?: (p: Paint, r: Rng) => void, w = W, h = H) {
  const cv = createCanvas(w, h), ctx = cv.getContext("2d") as unknown as Ctx, r = rng(seed), p = new Paint(w, h);
  for (const [n, size] of [[1500, 74], [4200, 38], [5200, 20]] as const) for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = scene(x / w, y / h), k = size * (s.size ?? 1) * between(r, 0.7, 1.3);
    p.stroke({ x, y, len: k * 2, wid: k * 0.62, ang: s.ang + between(r, -0.25, 0.25), rgb: vary(s.rgb, r, 0.035), dry: 0.2, bend: between(r, -0.05, 0.05), thick: 0.55 }, r);
  }
  extra?.(p, r);
  p.render(ctx, () => [120, 110, 100], 0.25);
  save(name, cv);
}

painted("harbor", (x, y) => {
  const hz = 0.56, sun = Math.hypot((x - 0.66) * 1.33, y - 0.45);
  if (y < hz) {
    if (sun < 0.06) return { rgb: c("#fff0b0"), ang: 0, size: 0.6 };
    if (y > 0.47 - fbm(x * 4, 1, 3) * 0.09 + (x > 0.5 ? 0.06 : 0)) return { rgb: mx("#4b3a6b", "#2b2a55", fbm(x * 9, y * 9)), ang: 0.1, size: 0.7 };
    const cl = fbm(x * 3, y * 9, 8);
    return { rgb: mx(grad([[0, "#2a4a8c"], [0.3, "#7b78b8"], [0.6, "#e58f8a"], [0.85, "#ffb35c"], [1, "#ffd884"]], y / hz), cl > 0.52 ? "#f06a5a" : "#ffc98a", Math.max(0, cl - 0.45) * 2.4), ang: 0.05 };
  }
  const d = (y - hz) / (1 - hz), gl = Math.abs(x - 0.66) < 0.03 + d * 0.09 && noise(x * 18, y * 60, 5) > 0.42;
  if (gl) return { rgb: c("#ffc25a"), ang: 0, size: 0.6 };
  return { rgb: mx(grad([[0, "#c9788a"], [0.3, "#5a6aa8"], [1, "#152a52"]], d), "#1c7f8c", noise(x * 7, y * 40, 2) * 0.6), ang: 0 };
}, 11, (p, r) => {
  for (const [x, y, s, a] of [[250, 610, 1.3, "#c8322c"], [480, 570, 0.8, "#f4efe0"], [930, 650, 1.5, "#0f6f6a"]] as const) {
    p.stroke({ x, y, len: 190 * s, wid: 34 * s, ang: 0, rgb: c(a), dry: 0, bend: -0.05, thick: 1 }, r);
    p.stroke({ x, y: y - 95 * s, len: 170 * s, wid: 7 * s, ang: 1.57, rgb: c("#2a2030"), dry: 0, thick: 1 }, r);
    p.stroke({ x: x + 34 * s, y: y - 88 * s, len: 120 * s, wid: 52 * s, ang: 1.45, rgb: c("#f7ead0"), second: c(a), dry: 0, thick: 1 }, r);
    p.stroke({ x, y: y + 44 * s, len: 150 * s, wid: 26 * s, ang: 0, rgb: c(a), dry: 1, thick: 0.5 }, r);
  }
});

const fruit: [number, number, number, string, string][] = [[0.34, 0.6, 0.12, "#e8641c", "#a83510"], [0.5, 0.66, 0.13, "#f2b01e", "#b8690c"], [0.64, 0.57, 0.11, "#c4262e", "#6d0f22"], [0.44, 0.46, 0.1, "#8fae2e", "#4a6a1c"], [0.77, 0.69, 0.085, "#5b2a6e", "#2b1240"], [0.2, 0.72, 0.09, "#f6d95a", "#c08a18"]];
painted("table", (x, y) => {
  for (const [fx, fy, fr, a, b] of [...fruit].reverse()) {
    const dx = (x - fx) * 1.33, dy = y - fy, q = Math.hypot(dx, dy) / fr;
    if (q < 1) return { rgb: mx(mx(a, "#fff3d0", Math.max(0, 0.75 - Math.hypot(dx / fr + 0.35, dy / fr + 0.4)) * 1.2), b, Math.max(0, (dx + dy) / fr) * 0.8), ang: Math.atan2(dy, dx) + 1.57, size: 0.6 };
  }
  if (y > 0.52 + x * 0.05) {
    const fold = Math.sin(x * 16 + y * 9 + fbm(x * 3, y * 3) * 7), sh = fruit.some(([fx, fy, fr]) => Math.hypot((x - fx - fr * 0.7) * 1.2, (y - fy - fr * 0.75) * 2.2) < fr);
    return { rgb: sh ? c("#1b2f66") : mx("#3f6fc0", "#a9c8ec", fold * 0.5 + 0.35), ang: 1 + fold * 0.3 };
  }
  return { rgb: mx("#c9a58a", "#8a5a4c", fbm(x * 3, y * 3, 4) + (x - 0.4) * 0.6), ang: 0.7 };
}, 5);

painted("night", (x, y) => {
  const b = Math.floor(x * 11), top = 0.22 + noise(b * 3.1, 2, 9) * 0.35;
  if (y > 0.76) {
    const col = pick(rng(b * 7 + 3), ["#ff3b6b", "#ffb52e", "#22c7d6", "#7a4cff"]);
    return { rgb: noise(x * 30, y * 14, 4) > 0.55 ? mx(col, "#0b0e22", (y - 0.76) * 2.4) : mx("#141a3a", "#0a0c1c", y), ang: 1.57, size: 0.8 };
  }
  if (y > top) {
    const wx = (x * 11 * 5) % 1, wy = (y * 26) % 1;
    if (wx > 0.3 && wx < 0.85 && wy > 0.3 && wy < 0.8 && noise(Math.floor(x * 55) * 3, Math.floor(y * 26) * 3, 6) > 0.52) return { rgb: c(noise(Math.floor(x * 55) * 5, Math.floor(y * 26) * 5, 7) > 0.35 ? "#ffcf6a" : "#8fe3ff"), ang: 0, size: 0.28 };
    if (Math.abs(y - 0.66) < 0.035 && b % 2) return { rgb: c(["#ff2f68", "#19d3c5", "#ff8a1f"][b % 3]), ang: 0, size: 0.6 };
    return { rgb: mx("#1a1f45", "#2e2457", noise(b * 5, 1, 2)), ang: 1.57, size: 0.6 };
  }
  return { rgb: mx("#0c1030", "#4a2a6a", y * 1.6 + fbm(x * 3, y * 4) * 0.4 - 0.1), ang: 0.3 };
}, 21);

painted("poppies", (x, y) => {
  if (y < 0.34) return { rgb: mx(mx("#6fa8dc", "#d8e8ee", y * 2.4), "#ffffff", Math.max(0, fbm(x * 3, y * 6, 2) - 0.5) * 3), ang: 0.1 };
  if (y < 0.42) return { rgb: mx("#3b5f45", "#6f8a5a", fbm(x * 12, y * 12)), ang: 1.4, size: 0.5 };
  const d = (y - 0.42) / 0.58, n = noise(x * (34 - d * 22), y * (60 - d * 40), 3);
  if (n > 0.66) return { rgb: mx("#e3281e", "#ff6a3c", noise(x * 50, y * 50, 1)), ang: 0.3, size: 0.35 + d * 0.5 };
  if (n < 0.13) return { rgb: c("#f5e9c8"), ang: 0.3, size: 0.3 + d * 0.3 };
  return { rgb: mx("#a8b84a", "#4f7a34", fbm(x * 9, y * 9, 7) * 1.3 - 0.1), ang: 1.3 + (noise(x * 4, y * 4) - 0.5), size: 0.7 };
}, 8);

painted("fog", (x, y) => {
  const layers = [0.42, 0.55, 0.7, 0.86], i = layers.findIndex((l, k) => y < l - fbm(x * (3 + k), k * 5, k + 2) * 0.22 + 0.1);
  return { rgb: mx(["#d9dbd9", "#bcc2c3", "#949da1", "#69757b", "#3f4a50"][i < 0 ? 4 : i], "#c9ccca", fbm(x * 2, y * 5, 1) * 0.3), ang: 0.1 };
}, 3);

painted("reef", (x, y) => {
  const n = fbm(x * 5, y * 5, 12), q = fbm(x * 8 + 4, y * 8, 5), low = y + n * 0.5;
  if (low < 0.62) return { rgb: mx(grad([[0, "#9fe8e0"], [0.4, "#1fa9bd"], [1, "#0a4f86"]], y * 1.5), "#e6fbf4", Math.max(0, Math.sin(x * 14 + y * 5 + n * 6) - 0.75) * 1.5), ang: 1.2 };
  return { rgb: c(q > 0.6 ? "#ff7a6b" : q > 0.52 ? "#f7b733" : q > 0.46 ? "#d14a8b" : q > 0.4 ? "#7a4fb0" : q > 0.33 ? "#2f8f6d" : "#163a5c"), ang: n * 12, size: 0.6 };
}, 14);

{ // A product dashboard: flat, mostly white, tiny accents
  const cv = createCanvas(W, H), x = cv.getContext("2d"), r = rng(2);
  const box = (a: number, b: number, w: number, h: number, f: string) => { x.fillStyle = f; x.beginPath(); x.roundRect(a, b, w, h, 6); x.fill(); };
  x.fillStyle = "#f7f8fa"; x.fillRect(0, 0, W, H); x.fillStyle = "#111827"; x.fillRect(0, 0, 210, H);
  for (let i = 0; i < 9; i++) box(24, 90 + i * 46, 90 + r() * 60, 12, i === 2 ? "#60a5fa" : "#4b5563");
  box(24, 28, 34, 34, "#2563eb");
  for (let i = 0; i < 4; i++) { box(240 + i * 236, 90, 216, 110, "#ffffff"); box(260 + i * 236, 112, 80, 10, "#9ca3af"); box(260 + i * 236, 138, 110, 24, "#1f2937"); box(260 + i * 236, 176, 44, 10, i === 3 ? "#dc2626" : "#16a34a"); }
  box(240, 224, 688, 380, "#ffffff"); box(948, 224, 216, 380, "#ffffff"); box(240, 628, 924, 240, "#ffffff");
  for (let i = 0; i < 22; i++) { const h = 60 + r() * 220; box(264 + i * 30, 580 - h, 18, h, "#2563eb"); box(264 + i * 30, 580 - h * 0.35, 18, h * 0.35, "#f59e0b"); }
  for (let i = 0; i < 7; i++) { box(970, 256 + i * 46, 60 + r() * 100, 10, "#6b7280"); box(970, 272 + i * 46, 170 * r(), 6, ["#2563eb", "#8b5cf6", "#f59e0b"][i % 3]); }
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) box(264 + j * 180, 656 + i * 40, 60 + r() * 80, 10, j === 4 ? (r() > 0.7 ? "#dc2626" : "#16a34a") : "#9ca3af");
  save("dashboard", cv);
}
{ // Two flat colors
  const cv = createCanvas(900, 900), x = cv.getContext("2d");
  x.fillStyle = "#ffd23f"; x.fillRect(0, 0, 900, 900); x.fillStyle = "#1d2b53";
  x.beginPath(); x.arc(450, 450, 270, 0.6, 5.7); x.lineWidth = 120; x.strokeStyle = "#1d2b53"; x.stroke(); x.beginPath(); x.arc(450, 450, 90, 0, 7); x.fill();
  save("logo", cv);
}
void lerp;
