import { For, Show, createEffect, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { Sim, fold, type Weather } from "./sim";
import { clamp, type Sky } from "./weather";
import { AIR, GRIDS, picture, skyAt, type Axis, type Grid } from "./grids";
// How snow grows, in nine small scenes. Scenes 3 to 7 use the same model as the tool. The others are drawings. Sources: docs/science.md
const SIZE = 200, S = 600, TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;
const hex = (g: G, x: number, y: number, r: number, turn = 0) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + r * Math.cos(turn + i * TAU / 6), y + r * Math.sin(turn + i * TAU / 6)); g.closePath(); };
const ICE = "#f6faff", EDGE = "#31537d", DAMP = [128, 166, 208], DRY = [38, 56, 88];
const sky = (g: G) => { g.fillStyle = `rgb(${DAMP})`; g.fillRect(0, 0, S, S); };
const label = (g: G, t: string, x: number, y: number, color = "#0d1624", size = 15) => { g.fillStyle = color; g.font = `${size}px system-ui, sans-serif`; g.textAlign = "center"; g.fillText(t, x, y); };
/** Many crystals never reach the end in very dry air, so growth stops here. */
const MOST = 60000;

/** One crystal of the real model, drawn with the vapor around it. */
class Dish {
  private gl = document.createElement("canvas").getContext("webgl2")!; private sim = new Sim(this.gl, SIZE); private n = 520; private im = new ImageData(this.n, this.n); private c = document.createElement("canvas"); private at = new Int32Array(this.n * this.n);
  private air: Weather = () => AIR; private t0 = 0; private data = new Float32Array(); done = false;
  constructor() { const { n, sim } = this; this.c.width = this.c.height = n; const R = SIZE * 1.16, c = Math.cos(Math.PI / 6), s = .5; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = (i / n * 2 - 1) * R, Y = (1 - j / n * 2) * R, [u, v] = fold(X * c + Y * s, -X * s + Y * c), x = Math.min(sim.W - 1, Math.round(u)); this.at[j * n + i] = (Math.min(Math.round(v), x >> 1) * sim.W + x) * 4; } }
  start(air: Weather) { this.air = air; this.sim.seed(air(2).rho); this.t0 = performance.now(); this.done = false; }
  /** Grow for one frame, so that a crystal takes about `ms`, and draw it. */
  draw(g: G, x: number, y: number, size: number, ms = 3200) {
    const { im, at, sim } = this;
    if (!this.done) { const to = Math.min(SIZE, 4 + (performance.now() - this.t0) / ms * SIZE); sim.grow(this.air, 7, to, MOST); this.done = sim.radius >= SIZE || sim.steps >= MOST; this.data = sim.read(); const a = this.data, rho = this.air(sim.radius).rho, d = im.data;
      for (let i = 0, k = 0; i < at.length; i++, k += 4) { const q = at[i]; if (a[q + 3] > 0) { const m = 206 + 44 * clamp(a[q + 2] / 1.6); d[k] = m - 4; d[k + 1] = m + 2; d[k + 2] = 255; } else { const f = clamp(a[q] / rho) ** .8; for (let j = 0; j < 3; j++) d[k + j] = DRY[j] + (DAMP[j] - DRY[j]) * f; } d[k + 3] = 255; }
      this.c.getContext("2d")!.putImageData(im, 0, 0); }
    g.imageSmoothingQuality = "high"; g.drawImage(this.c, x, y, size, size);
  }
  end() { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}

type Point = { x: number; y: number; down: boolean };
type Scene = { title: string; text: string; hint?: string; grid?: Grid;
  /** `t` is seconds since the scene or its last change began. */
  draw?: (g: G, t: number, k: { dish: Dish; p: Point; ink: number }) => void; begin?: (dish: Dish) => void };

const drops = Array.from({ length: 30 }, (_, i) => ({ x: (i * 137.5) % S, y: (i * 211.3) % S, r: 5 + (i * 7) % 6 })); let frozen = -1, frozeAt = 0;
const arm = (g: G, x: number, y: number, a: number, L: number, w = 5) => { g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); for (let i = 1; i < 9; i++) { const r = i * 20, b = clamp((L - r) * .55, 0, 62 - i * 3); if (b > 2) for (const s of [-1, 1]) { g.moveTo(r, 0); g.lineTo(r + b * .5, s * b * .866); } } g.stroke(); g.restore(); };
const needle = (g: G, x: number, y: number, L: number, w: number, a: number) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = ICE; g.strokeStyle = EDGE; g.lineWidth = 1.5; g.beginPath(); g.roundRect(-L / 2, -w / 2, L, w, 2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-L / 2, -w / 6); g.lineTo(L / 2, -w / 6); g.moveTo(-L / 2, w / 5); g.lineTo(L / 2, w / 5); g.globalAlpha = .5; g.stroke(); g.restore(); };

/** What grows outside the range of the model. */
const drawing = (g: G, C: number, damp: number, x: number, y: number, z: number) => { if (C > -3.5) for (const k of [1, .5]) { hex(g, x, y, z * (.24 + .12 * damp) * k, Math.PI / 6); g.fillStyle = ICE; if (k === 1) g.fill(); g.strokeStyle = EDGE; g.lineWidth = 1.3; g.stroke(); } else { const L = z * (.42 + .36 * damp), w = z * (.2 - .11 * damp); needle(g, x, y, L, w, -.6); } };
const LEFT = 66, FILL = "#8fb0d4", WARM = "#b8480f", COLD = "#2a5ea6", topOf = (q: Grid) => q.turns ? 82 : 54;
/** The name of an axis on a line from `a` to `b`, with an arrow head at the end that it grows to. */
const axis = (g: G, q: Axis, a: number, b: number, y: number, size: number) => {
  const m = (a + b) / 2; label(g, q.name, m, y + size * .35, "#1d2838", size); if (!q.way) return; const w = g.measureText(q.name).width / 2 + 10, e = q.way > 0 ? b - 3 : a + 3, s = q.way * size * .5;
  g.strokeStyle = "#1d2838"; g.lineWidth = 1.6; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(a + 3, y); g.lineTo(m - w, y); g.moveTo(m + w, y); g.lineTo(b - 3, y); g.moveTo(e - s, y - size * .36); g.lineTo(e, y); g.lineTo(e - s, y + size * .36); g.stroke(); };
/** How the air changes: time goes to the right, and up is warmer. */
const bend = (g: G, x: number, y: number, by: number) => { const h = -by * 2.3, a = Math.atan2(h, 20); g.strokeStyle = by > 0 ? WARM : by < 0 ? COLD : "#3a4759"; g.lineWidth = 2.2; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(x - 24, y); g.lineTo(x, y); g.lineTo(x + 20, y + h); for (const s of [-1, 1]) { g.moveTo(x + 20, y + h); g.lineTo(x + 20 - 6 * Math.cos(a + s * .6), y + h - 6 * Math.sin(a + s * .6)); } g.stroke(); };
/** Every setting at once. The crystals grow together, and a click opens one of them. */
const table = (g: G, t: number, q: Grid, p: Point, dish: Dish, open: [number, number] | null, d: number, ink: number) => {
  const TOP = topOf(q), nx = q.cols.length, ny = q.rows.length, w = (S - LEFT) / nx, h = (S - TOP) / ny, z = Math.min(w, h) - 4, i0 = Math.floor((p.x - LEFT) / w), j0 = Math.floor((p.y - TOP) / h), on = p.x >= LEFT && p.y >= TOP && i0 < nx && j0 < ny ? [i0, j0] as [number, number] : null, soft = "#3a4759";
  g.clearRect(0, 0, S, S); axis(g, q.x, LEFT, S, 12, ink * 1.08); q.cols.forEach((n, i) => { const by = q.turns?.[i]; label(g, n, LEFT + (i + .5) * w, 42, by ? by > 0 ? WARM : COLD : soft, ink); if (by !== undefined) bend(g, LEFT + (i + .5) * w, 62, by); });
  g.save(); g.translate(14, 0); g.rotate(-Math.PI / 2); axis(g, { ...q.y }, -S, -TOP, 0, ink * 1.08); g.restore(); q.rows.forEach((n, j) => { g.save(); g.translate(LEFT - 14, TOP + (j + .5) * h); g.rotate(-Math.PI / 2); label(g, n, 0, 0, soft, ink); g.restore(); });
  if (open) { const air = q.air(...open), W = S - LEFT; g.fillStyle = `rgb(${DAMP})`; g.fillRect(LEFT, TOP, W, S - TOP); if (air) dish.draw(g, LEFT, TOP + 6, W, 2600); else drawing(g, q.warm![open[0]], 1 - open[1] / (ny - 1), LEFT + W / 2, TOP + W / 2, W * .7);
    g.fillStyle = "#d07a10"; g.fillRect(LEFT + open[0] * w + 4, TOP - 7, w - 8, 3); g.fillRect(LEFT - 8, TOP + open[1] * h + 4, 3, h - 8); return; }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = LEFT + i * w, y = TOP + j * h, to = q.stage?.[i] ?? SIZE, lit = on && on[0] === i && on[1] === j; g.fillStyle = lit ? "#a9c4e0" : FILL; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 3); g.fill();
    if (q.air(i, j)) { const n = Math.min(400, Math.round(z * d * 1.4)); g.drawImage(picture(q.first + q.tile(i, j), j * nx + i + q.first * 100, Math.min(to, 3 + t / 2.6 * SIZE), n, fold), x + (w - z) / 2, y + (h - z) / 2, z, z); } else drawing(g, q.warm![i], 1 - j / (ny - 1), x + w / 2, y + h / 2, z); }
  if (q.still !== undefined) { g.strokeStyle = "#1d2838"; g.lineWidth = 2; g.beginPath(); g.roundRect(LEFT + q.still * w + 1, TOP + 1, w - 2, S - TOP - 2, 4); g.stroke(); }
};

let labeled = 0;
/** Words on a picture, with a line to the thing that they name. */
const note = (g: G, lines: string[], x: number, y: number, to: [[number, number], [number, number]] | null, size: number) => { g.fillStyle = "#0d1624"; g.font = `600 ${size}px system-ui, sans-serif`; g.textAlign = "left"; lines.forEach((l, i) => g.fillText(l, x, y + i * size * 1.3)); if (!to) return;
  const [a, b] = to; g.strokeStyle = "#0d1624"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.fillStyle = "#d07a10"; g.strokeStyle = "#fff"; g.beginPath(); g.arc(...b, 5, 0, TAU); g.fill(); g.stroke(); };
/** What the colors mean. */
const key = (g: G, size: number) => { const x = 14, w = size * 9.4, y = S - size * 2.9, f = g.createLinearGradient(x, 0, x + w, 0), text = (t: string, X: number, Y: number, side: CanvasTextAlign = "left") => { g.fillStyle = "#0d1624"; g.font = `${size}px system-ui, sans-serif`; g.textAlign = side; g.fillText(t, X, Y); };
  f.addColorStop(0, `rgb(${DRY})`); f.addColorStop(1, `rgb(${DAMP})`); text("Water vapor in the air", x, y - 8); g.fillStyle = f; g.fillRect(x, y, w, 13); g.strokeStyle = "#0d1624"; g.lineWidth = 1; g.strokeRect(x, y, w, 13); text("little", x, y + 15 + size); text("much", x + w, y + 15 + size, "right");
  g.fillStyle = ICE; g.fillRect(S - 36 - size * 1.5, y, 16, 13); g.strokeRect(S - 36 - size * 1.5, y, 16, 13); text("Ice", S - 14, y + 12, "right"); };

const SCENES: Scene[] = [
  { title: "How a crystal starts", text: "A cloud holds tiny water drops that are below freezing but still liquid. When one of them touches a speck of dust, it can freeze. The ice then takes water vapor from the air, and the drops around it shrink.", hint: "Tap a drop to freeze it",
    draw: (g, t, { p }) => {
      sky(g); if (t < .05) frozen = -1; const at = (d: typeof drops[0]) => [(d.x + Math.sin(t * .5 + d.y) * 9 + S) % S, (d.y + t * 7) % S] as const;
      if (frozen < 0 && (p.down || t > 4)) { let best = 1e9; drops.forEach((d, i) => { const [x, y] = at(d), e = Math.hypot(x - (p.down ? p.x : 300), y - (p.down ? p.y : 300)); if (e < best) { best = e; frozen = i; } }); frozeAt = t; }
      const f = frozen < 0 ? null : at(drops[frozen]), grow = f ? clamp((t - frozeAt) / 9) : 0;
      drops.forEach((d, i) => { const [x, y] = at(d); if (i === frozen) return; const near = f ? clamp(1 - Math.hypot(x - f[0], y - f[1]) / 330) : 0, r = d.r * Math.sqrt(1 - clamp(grow * near * 2.4)); g.fillStyle = "#e8f1fbcc"; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .25, 0, TAU); g.fill(); });
      if (f) { hex(g, f[0], f[1], 8 + 56 * Math.sqrt(grow), Math.PI / 6); g.fillStyle = ICE; g.fill(); g.strokeStyle = EDGE; g.lineWidth = 2; g.stroke(); g.fillStyle = "#7a5a3a"; g.beginPath(); g.arc(f[0], f[1], 3, 0, TAU); g.fill(); }
    } },
  { title: "Why it has six sides", text: "Water molecules freeze into rings of six. As more rings join, the crystal keeps six sides, even when it is large enough to see.",
    draw: (g, t) => {
      sky(g); const n = Math.min(13, t * 1.6), z = 250 / (1.2 + n * 1.72), full = Math.floor(n), w = clamp(z / 22, 1.6, 4);
      for (let q = -full - 1; q <= full + 1; q++) for (let r = -full - 1; r <= full + 1; r++) { const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)); if (d > full + 1) continue; g.globalAlpha = d <= full ? 1 : n - full; const x = 300 + z * 1.732 * (q + r / 2), y = 300 + z * 1.5 * r; hex(g, x, y, z, Math.PI / 6); g.fillStyle = `rgba(246, 250, 255, ${.5 * clamp((n - 3) / 9)})`; g.fill(); g.strokeStyle = "#f6faff"; g.lineWidth = w; g.stroke(); if (z > 17) for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * TAU / 6; g.fillStyle = EDGE; g.beginPath(); g.arc(x + z * Math.cos(a), y + z * Math.sin(a), z * .15, 0, TAU); g.fill(); } } g.globalAlpha = 1;
    } },
  { title: "The air near the ice dries out", text: "The crystal grows by taking water vapor from the air, so the air around it becomes dry. The corners stick out into damper air, so they grow faster than the sides.", begin: (d) => { labeled = 0; d.start(() => AIR); },
    draw: (g, t, { dish, ink }) => { dish.draw(g, 0, 0, S, 3600); key(g, ink); if (!dish.done) return; labeled ||= t; g.globalAlpha = clamp((t - labeled) / .6);
      note(g, ["Damp air,", "far from the ice"], 14, 52, null, ink); note(g, ["The tip reaches damp air,", "so it grows fastest"], 366, 52, [[360, 48], [312, 48]], ink); note(g, ["Dry air. The ice", "took its vapor"], 462, 296, [[456, 300], [392, 300]], ink); note(g, ["These branches", "in dry air", "grow slowly"], 14, 284, [[ink * 7.7 + 18, 280], [186, 283]], ink); g.globalAlpha = 1; } },
  { title: "How an arm starts", grid: GRIDS.arm, text: "Each row is one crystal, from its start at the left to its end at the right. A corner that sticks out gets more water vapor, grows faster and then sticks out further. In the middle rows the same thing happens to small bumps on the arms, which grow into side branches. The numbers are settings of the model." },
  { title: "Why some sides stay flat", grid: GRIDS.flat, text: "Water molecules attach more easily in a notch than on a flat side. Notches fill in first, which keeps the side flat. The effect is strongest at the bottom right, where it is hard to attach to a flat side and the air is dry. The numbers are settings of the model." },
  { title: "Temperature and moisture", grid: GRIDS.lab, text: "Laboratory crystals are plates near −2 °C, needles near −5 and large stars near −15. Damper air makes larger and more open crystals. The reason is still being studied. The model has no temperature, so its settings were chosen to look like the laboratory crystals. The plates at −2 and the needles at −5 are drawings." },
  { title: "How changing air shows in the ice", grid: GRIDS.turn, text: "The center of a crystal forms first and the tips form last. All crystals in a row start in the same air, so their centers match. Halfway through the fall the air changes, and the ice that forms next has a different shape. In the outlined column the air stays the same." },
  { title: "Why the arms match", text: "All six arms are in the same air at the same time, so they grow in the same way. If another crystal is close by, it uses the water vapor on that side, and the arm there stays short.",
    draw: (g, t) => { sky(g); const L = 190 * clamp(t / 5) ** .8, short = Math.min(L, 84 + L * .1), one = (x: number, y: number, near = -1) => { g.save(); g.translate(x, y); g.scale(.68, .68); for (let i = 0; i < 6; i++) arm(g, 0, 0, i * TAU / 6, i === near ? short : L); g.restore(); };
      g.strokeStyle = ICE; g.lineCap = "round"; one(300, 150); one(212, 440, 0); one(388, 440, 3); label(g, "Alone", 60, 34); label(g, "Two close together", 92, 320); label(g, "Drawing", 560, 586, "#0d1624", 13); } },
  { title: "What this tool leaves out", text: "The model is flat, and its six arms are exact copies. It has no temperature, wind or frozen drops. Most real crystals are uneven or broken. The notes beside a crystal name the air that makes such a shape in a laboratory; the model does not measure it.",
    draw: (g, t) => {
      sky(g); needle(g, 150, 150, 190, 13, -.5 + Math.sin(t * .4) * .05); needle(g, 190, 180, 130, 11, .7); label(g, "Needles", 150, 282);
      g.strokeStyle = ICE; for (let i = 0; i < 6; i++) arm(g, 450, 145, i * TAU / 6 + .2, 96, 5); for (let i = 0; i < 130; i++) { const a = Math.floor(i * 6 / 130) * TAU / 6 + .2 + Math.sin(i * 9.1) * .16, r = 14 + (i * 37) % 88; g.fillStyle = "#dfe9f4"; g.beginPath(); g.arc(450 + r * Math.cos(a), 145 + r * Math.sin(a), 3.6, 0, TAU); g.fill(); g.strokeStyle = "#7f9cbd"; g.lineWidth = .8; g.stroke(); } label(g, "Covered in frozen drops", 450, 282);
      g.strokeStyle = ICE; [100, 60, 92, 38, 78, 104].forEach((L, i) => arm(g, 150, 430, i * TAU / 6 + .1, L, 5)); label(g, "Uneven", 150, 572);
      g.fillStyle = ICE; g.strokeStyle = EDGE; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, r = 72 + 9 * Math.cos(a * 6); g.lineTo(450 + r * Math.cos(a), 430 + r * Math.sin(a)); } g.fill(); g.stroke(); label(g, "Rounded by dry air", 450, 572);
    } },
];

export function Science(q: { close: JSX.Element; at: number; on: (n: number) => void; enter: (k: Sky) => void }) {
  let c!: HTMLCanvasElement, dish: Dish, t0 = 0, asked = 0; const p: Point = { x: -1, y: -1, down: false };
  const [n, setN] = createSignal(0), [open, setOpen] = createSignal<[number, number] | null>(null), [used, setUsed] = createSignal(false), s = () => SCENES[n()];
  const again = () => { t0 = performance.now(); const o = open(), air = o && s().grid?.air(...o); if (air) dish.start(air); else s().begin?.(dish); };
  const go = (i: number) => { if (i < 0 || i >= SCENES.length) return; setN(i); q.on(i); setOpen(null); setUsed(false); again(); };
  const press = (e: KeyboardEvent) => { if ((e.target as Element).matches?.("input")) return; if (e.key === "ArrowRight") go(n() + 1); else if (e.key === "ArrowLeft") go(n() - 1); };
  onMount(() => {
    dish = new Dish(); go(clamp(q.at, 0, SCENES.length - 1) | 0); addEventListener("keydown", press); const g = c.getContext("2d")!;
    const frame = () => { const d = Math.min(devicePixelRatio, 2) * c.clientWidth / S, w = Math.round(S * d); if (c.width !== w) c.width = c.height = w; g.setTransform(d, 0, 0, d, 0, 0); const t = (performance.now() - t0) / 1000, k = s().grid, ink = Math.max(13, 11 * S / c.clientWidth); if (k) table(g, t, k, p, dish, open(), d, ink); else s().draw?.(g, t, { dish, p, ink }); asked = requestAnimationFrame(frame); }; asked = requestAnimationFrame(frame);
  });
  onCleanup(() => { cancelAnimationFrame(asked); removeEventListener("keydown", press); dish.end(); });
  createEffect(() => { n(); p.down = false; p.x = -1; });
  /** Opens the crystal under the pointer, or goes back to all of them. */
  const pick = (e: MouseEvent) => { const k = s().grid; if (!k) return; const b = c.getBoundingClientRect(), i = Math.floor(((e.clientX - b.left) / b.width * S - LEFT) / (S - LEFT) * k.cols.length), j = Math.floor(((e.clientY - b.top) / b.height * S - topOf(k)) / (S - topOf(k)) * k.rows.length); if (open()) { setOpen(null); t0 = -1e9; } else if (i >= 0 && j >= 0) { setOpen([i, j]); again(); } };
  const track = (e: PointerEvent) => { const b = c.getBoundingClientRect(); p.x = (e.clientX - b.left) / b.width * S; p.y = (e.clientY - b.top) / b.height * S; };
  return <section class="science" aria-label="How snow grows">{q.close}
    <div class="stage"><canvas ref={c} classList={{ touch: !!s().hint, grid: !!s().grid }} onClick={pick} aria-label={s().title} onPointerMove={track} onPointerDown={(e) => { c.setPointerCapture(e.pointerId); track(e); p.down = true; setUsed(true); }} onPointerUp={() => { p.down = false; }} onPointerCancel={() => { p.down = false; }} onPointerLeave={() => { p.x = -1; }} />
      <div class="ends"><Show when={s().grid}>{(k) => <For each={k().ends}>{([a, b], i) => <p classList={{ gone: !!open() }} style={{ top: `${(i() ? S - (S - topOf(k())) / k().rows.length / 2 : topOf(k()) + (S - topOf(k())) / k().rows.length / 2) / S * 100}%` }}><svg viewBox="0 0 30 10"><path d="M29 5H2M7 1L2 5l5 4" /></svg><span><i>{i() ? "Bottom right: " : "Top right: "}</i><b>{a}</b>{b}</span></p>}</For>}</Show></div>
      <div class="words"><small>{n() + 1} of {SCENES.length}</small><h1>{s().title}</h1><p>{s().text}</p>
        <div class="play"><Show when={s().grid}>{(k) => <div class="two" classList={{ gone: !open() }}><button class="pill" onClick={() => { setOpen(null); t0 = -1e9; }}>Show all</button><button class="pill" disabled={!open() || !k().air(...open()!)} onClick={() => { const o = open(), a = o && skyAt(k(), ...o); if (a) q.enter(a); }}>Change its settings</button></div>}</Show><Show when={s().grid}><em classList={{ gone: !!open() }}>Click a crystal to enlarge it</em></Show><Show when={s().hint}><em classList={{ gone: used() }}>{s().hint}</em></Show></div>
        <div class="steps"><button class="pill" disabled={!n()} onClick={() => go(n() - 1)}>Back</button><button class="pill main" disabled={n() === SCENES.length - 1} onClick={() => go(n() + 1)}>Next</button><button class="pill" onClick={again}>Again</button></div>
        <ol><For each={SCENES}>{(x, i) => <li><button classList={{ lit: i() === n() }} onClick={() => go(i())}>{x.title}</button></li>}</For></ol></div></div></section>;
}
