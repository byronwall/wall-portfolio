import { For, Show, createEffect, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { Sim, fold, type Air, type Weather } from "./sim";
import { clamp } from "./weather";
import chartArt from "./chart.webp";
// How snow grows, in nine small scenes. Scenes 3 to 7 use the same model as the tool. The others are drawings. Sources: docs/science.md
const SIZE = 200, S = 600, TAU = Math.PI * 2;
/** Numbers that make shapes like the ones grown in laboratories at `C` degrees. The model itself has no thermometer. `damp` is 1 in a cloud with drops. */
export const cloud = (C: number, damp: number): Air => { const near = Math.exp(-(((C + 14.3) / 1.9) ** 2)); return { rho: .46 + .14 * damp, beta: 1.62 - .34 * near, mu: .095 - .04 * near, alpha: .08, theta: 0, kappa: .003, gamma: 5e-5 }; };
const AIR: Air = { rho: .55, beta: 1.3, mu: .07, alpha: .08, theta: 0, kappa: .003, gamma: 5e-5 };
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
  /** Vapor at a point of the picture, as a share of the vapor far away. -1 is ice. */
  probe(fx: number, fy: number) { const i = Math.floor(clamp(fy, 0, .999) * this.n) * this.n + Math.floor(clamp(fx, 0, .999) * this.n), q = this.at[i]; return !this.data.length ? 1 : this.data[q + 3] > 0 ? -1 : clamp(this.data[q] / this.air(this.sim.radius).rho); }
  end() { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}

type Point = { x: number; y: number; down: boolean };
type Scene = { title: string; text: string; hint?: string; model?: boolean; slide?: { name: string; ends: [string, string]; from: number; to: number; at: number }; toggle?: [string, string];
  /** `t` is seconds since the scene or its last change began. */
  draw: (g: G, t: number, k: { dish: Dish; p: Point; v: number; on: boolean; again: () => void }) => void; begin?: (dish: Dish, v: number) => void };

const drops = Array.from({ length: 30 }, (_, i) => ({ x: (i * 137.5) % S, y: (i * 211.3) % S, r: 5 + (i * 7) % 6 })); let frozen = -1, frozeAt = 0;
const path = [-11, -14.5, -14.5, -19, -16, -14], TX = (i: number) => 70 + i * 92, TY = (C: number) => 470 + (-C - 10) / 12 * 100; let held = -1, bent = false;
const chart = { C: -14.5, damp: 1 }, CX = (C: number) => 44 - C / 25 * 516, CY = (d: number) => 196 - (d - .4) / .8 * 150;
/** Small pictures of what grows at a place of the chart. The crystals are from the model (`chart` in src/lab-science.ts), the others are drawings. */
export const ART = { C: [-11.4, -14.3, -17.3, -20.4], damp: [1.06, .8, .54], n: 128 }; const art = new Image(); art.src = chartArt;
const pictures = (g: G) => {
  g.save(); g.globalAlpha = .38; ART.damp.forEach((d, j) => { ART.C.forEach((C, i) => { if (art.complete && art.naturalWidth) g.drawImage(art, i * ART.n, j * ART.n, ART.n, ART.n, CX(C) - 20, CY(d) - 20, 40, 40); }); });
  g.globalAlpha = .5; g.strokeStyle = "#6f8db0"; g.fillStyle = "#f6faff"; g.lineWidth = 1.2;
  ART.damp.forEach((d, j) => { const y = CY(d), r = [16, 13, 10][j]; hex(g, CX(-1.75), y, r, Math.PI / 6); g.fill(); g.stroke(); hex(g, CX(-1.75), y, r * .5, Math.PI / 6); g.stroke(); });
  g.globalAlpha = .55; ART.damp.forEach((d, j) => { const y = CY(d), L = [38, 30, 22][j]; needle(g, CX(-5.2), y, L, [4, 6, 11][j], -.6); needle(g, CX(-8.2), y, L * .7, [11, 12, 13][j], .5); needle(g, CX(-23.6), y, L * .72, 12, -.5); }); g.restore();
};
const arm = (g: G, x: number, y: number, a: number, L: number, w = 5) => { g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); for (let i = 1; i < 9; i++) { const r = i * 20, b = clamp((L - r) * .55, 0, 62 - i * 3); if (b > 2) for (const s of [-1, 1]) { g.moveTo(r, 0); g.lineTo(r + b * .5, s * b * .866); } } g.stroke(); g.restore(); };
const needle = (g: G, x: number, y: number, L: number, w: number, a: number) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = ICE; g.strokeStyle = EDGE; g.lineWidth = 1.5; g.beginPath(); g.roundRect(-L / 2, -w / 2, L, w, 2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-L / 2, -w / 6); g.lineTo(L / 2, -w / 6); g.moveTo(-L / 2, w / 5); g.lineTo(L / 2, w / 5); g.globalAlpha = .5; g.stroke(); g.restore(); };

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
  { title: "The air near the ice dries out", text: "The crystal grows by taking water vapor from the air. The dark area shows where the air has become dry. The corners stick out into damper air, so they grow faster than the sides.", hint: "Point at the air to measure its water vapor", model: true, begin: (d) => d.start(() => AIR),
    draw: (g, _, { dish, p }) => { dish.draw(g, 0, 0, S, 5200); if (p.x < 0) return; const v = dish.probe(p.x / S, p.y / S), t = v < 0 ? "Ice" : `${Math.round(v * 100)}% of the water vapor`; const x = clamp(p.x, 98, S - 98), y = p.y < 60 ? p.y + 40 : p.y - 18; g.fillStyle = "#f4f7fa"; g.beginPath(); g.roundRect(x - 92, y - 19, 184, 27, 5); g.fill(); label(g, t, x, y); g.strokeStyle = "#f4f7fa"; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 5, 0, TAU); g.stroke(); } },
  { title: "How an arm starts", text: "A corner that sticks out gets more water vapor, grows faster and then sticks out further. In damper air the same thing happens to small bumps on the arms, which grow into side branches.", model: true, slide: { name: "Water vapor in the air", ends: ["less", "more"], from: .45, to: .7, at: .5 }, begin: (d, v) => d.start(() => ({ ...AIR, beta: 1.45, mu: .08, rho: v })), draw: (g, _, { dish }) => dish.draw(g, 0, 0, S, 2600) },
  { title: "Why some sides stay flat", text: "Water molecules attach more easily in a notch than on a flat side. Notches fill in first, which keeps the side flat. Move the slider to change how hard it is to attach to a flat side.", model: true, slide: { name: "How hard it is to attach to a flat side", ends: ["easy", "hard"], from: 1.1, to: 1.65, at: 1.6 }, begin: (d, v) => d.start(() => ({ ...AIR, rho: .5, beta: v })), draw: (g, _, { dish }) => dish.draw(g, 0, 0, S, 2600) },
  { title: "Temperature and moisture", text: "Laboratory crystals are plates near −2 °C, needles near −5 and large stars near −15. Damper air adds branches. The reason is still being studied. From −10 to −22 the tool grows a crystal with settings chosen to look like the laboratory ones. Outside that range you see a drawing.", hint: "Move the point on the chart", begin: (d) => d.start(() => cloud(clamp(chart.C, -22, -10), chart.damp)),
    draw: (g, _, { dish, p, again }) => {
      if (p.down && p.y < 230) { const C = -clamp((p.x - 44) / 516 * 25, .5, 25), d = clamp(.4 + (196 - p.y) / 150 * .8, .4, 1.2); if (Math.abs(C - chart.C) > .25 || Math.abs(d - chart.damp) > .04) { chart.C = C; chart.damp = d; again(); } }
      sky(g); const live = chart.C <= -10 && chart.C >= -22; if (live) dish.draw(g, 125, 246, 350, 1500); else { const y = 420; if (chart.C > -3.5) { hex(g, 300, y, 78, Math.PI / 6); g.fillStyle = ICE; g.fill(); g.strokeStyle = EDGE; g.lineWidth = 2; g.stroke(); hex(g, 300, y, 40, Math.PI / 6); g.stroke(); } else if (chart.C > -10) { const thin = chart.C > -7; for (const [i, a] of [-.5, .3, 1.2].entries()) needle(g, 210 + i * 90, y + (i & 1) * 30, thin ? 190 : 100, thin ? 11 : 38, a); } else needle(g, 300, y, 130, 58, -.4); label(g, "Drawing", 300, 580, "#0d1624", 13); }
      g.fillStyle = "#f4f7fa"; g.fillRect(0, 0, S, 240); for (const [a, b, name, c] of [[0, 3.5, "plates", "#dce7f2"], [3.5, 10, "needles, columns", "#efe6da"], [10, 22, "plates and stars", "#c6d9ec"], [22, 25, "", "#efe6da"]] as const) { g.fillStyle = c; g.fillRect(CX(-a), 46, CX(-b) - CX(-a), 150); label(g, name, (CX(-a) + CX(-b)) / 2, 38, "#3a4759", 13); }
      pictures(g);
      for (const C of [0, -5, -10, -15, -20, -25]) label(g, `${C ? "−" : ""}${-C} °C`, CX(C), 216, "#3a4759", 13); g.save(); g.translate(20, 121); g.rotate(-Math.PI / 2); label(g, "damper →", 0, 0, "#3a4759", 13); g.restore();
      g.fillStyle = "#d07a10"; g.beginPath(); g.arc(CX(chart.C), CY(chart.damp), 9, 0, TAU); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2.5; g.stroke();
    } },
  { title: "How changing air shows in the ice", text: "The center of a crystal forms first and the tips form last. When the air changes during the fall, the ice that forms next has a different shape. Drag the points to change the temperature along the way.", hint: "Drag a point up or down", begin: (d) => { const c = [...path]; d.start((r) => { const u = clamp(r / SIZE) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(u)); return cloud(c[i] + (c[i + 1] - c[i]) * (u - i), 1); }); },
    draw: (g, _, { dish, p, again }) => {
      if (p.down && held < 0 && p.y > 440) held = clamp(Math.round((p.x - 70) / 92), 0, 5); if (p.down && held >= 0) { path[held] = -clamp(10 + (p.y - 470) / 100 * 12, 10, 22); bent = true; } if (!p.down && held >= 0) { held = -1; if (bent) { bent = false; again(); } }
      sky(g); dish.draw(g, 85, 6, 430, 3000); g.fillStyle = "#f4f7fa"; g.fillRect(0, 440, S, 160); g.fillStyle = "#c6d9ec"; g.fillRect(70, TY(-12.6), 460, TY(-16) - TY(-12.6)); label(g, "stars", 556, TY(-14), "#3a4759", 13); label(g, "plates", 558, TY(-19.5), "#3a4759", 13); label(g, "−10", 44, TY(-10) + 4, "#3a4759", 13); label(g, "−22 °C", 38, TY(-22) + 4, "#3a4759", 13); label(g, "center", 72, 594, "#3a4759", 13); label(g, "tips", 530, 594, "#3a4759", 13);
      g.strokeStyle = EDGE; g.lineWidth = 2.5; g.beginPath(); path.forEach((C, i) => g.lineTo(TX(i), TY(C))); g.stroke(); path.forEach((C, i) => { g.fillStyle = i === held ? "#d07a10" : EDGE; g.beginPath(); g.arc(TX(i), TY(C), 8, 0, TAU); g.fill(); });
    } },
  { title: "Why the arms match", text: "All six arms are in the same air at the same time, so they grow in the same way. If another crystal is close by, it uses the water vapor on that side, and the arm there stays short.", toggle: ["Add a crystal beside it", "Remove the other crystal"],
    draw: (g, t, { on }) => { sky(g); const L = 190 * clamp(t / 5) ** .8, x = on ? 205 : 300; g.strokeStyle = ICE; g.lineCap = "round"; for (let i = 0; i < 6; i++) arm(g, x, 300, i * TAU / 6, on && i === 0 ? Math.min(L, 84 + L * .1) : L); if (on) for (let i = 0; i < 6; i++) arm(g, 440, 300, i * TAU / 6, (i === 3 ? Math.min(L, 100) : L) * .72); label(g, "Drawing", 300, 586, "#0d1624", 13); } },
  { title: "What this tool leaves out", text: "The model is flat, and its six arms are exact copies. It has no temperature, wind or frozen drops. Most real crystals are uneven or broken. The notes beside a crystal name the air that makes such a shape in a laboratory; the model does not measure it.",
    draw: (g, t) => {
      sky(g); needle(g, 150, 150, 190, 13, -.5 + Math.sin(t * .4) * .05); needle(g, 190, 180, 130, 11, .7); label(g, "Needles", 150, 282);
      g.strokeStyle = ICE; for (let i = 0; i < 6; i++) arm(g, 450, 145, i * TAU / 6 + .2, 96, 5); for (let i = 0; i < 130; i++) { const a = Math.floor(i * 6 / 130) * TAU / 6 + .2 + Math.sin(i * 9.1) * .16, r = 14 + (i * 37) % 88; g.fillStyle = "#dfe9f4"; g.beginPath(); g.arc(450 + r * Math.cos(a), 145 + r * Math.sin(a), 3.6, 0, TAU); g.fill(); g.strokeStyle = "#7f9cbd"; g.lineWidth = .8; g.stroke(); } label(g, "Covered in frozen drops", 450, 282);
      g.strokeStyle = ICE; [100, 60, 92, 38, 78, 104].forEach((L, i) => arm(g, 150, 430, i * TAU / 6 + .1, L, 5)); label(g, "Uneven", 150, 572);
      g.fillStyle = ICE; g.strokeStyle = EDGE; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, r = 72 + 9 * Math.cos(a * 6); g.lineTo(450 + r * Math.cos(a), 430 + r * Math.sin(a)); } g.fill(); g.stroke(); label(g, "Rounded by dry air", 450, 572);
    } },
];

export function Science(q: { close: JSX.Element; at: number; on: (n: number) => void }) {
  let c!: HTMLCanvasElement, dish: Dish, t0 = 0, asked = 0; const p: Point = { x: -1, y: -1, down: false };
  const [n, setN] = createSignal(0), [v, setV] = createSignal(0), [on, setOn] = createSignal(false), [used, setUsed] = createSignal(false), s = () => SCENES[n()];
  const again = () => { t0 = performance.now(); s().begin?.(dish, v()); };
  const go = (i: number) => { if (i < 0 || i >= SCENES.length) return; setN(i); q.on(i); setV(SCENES[i].slide?.at ?? 0); setOn(false); setUsed(false); again(); };
  const key = (e: KeyboardEvent) => { if ((e.target as Element).matches?.("input")) return; if (e.key === "ArrowRight") go(n() + 1); else if (e.key === "ArrowLeft") go(n() - 1); };
  onMount(() => {
    dish = new Dish(); go(clamp(q.at, 0, SCENES.length - 1) | 0); addEventListener("keydown", key); const g = c.getContext("2d")!;
    const frame = () => { const d = Math.min(devicePixelRatio, 2) * c.clientWidth / S, w = Math.round(S * d); if (c.width !== w) c.width = c.height = w; g.setTransform(d, 0, 0, d, 0, 0); s().draw(g, (performance.now() - t0) / 1000, { dish, p, v: v(), on: on(), again }); asked = requestAnimationFrame(frame); }; asked = requestAnimationFrame(frame);
  });
  onCleanup(() => { cancelAnimationFrame(asked); removeEventListener("keydown", key); dish.end(); });
  createEffect(() => { n(); p.down = false; p.x = -1; });
  const track = (e: PointerEvent) => { const b = c.getBoundingClientRect(); p.x = (e.clientX - b.left) / b.width * S; p.y = (e.clientY - b.top) / b.height * S; };
  return <section class="science" aria-label="How snow grows">{q.close}
    <div class="stage"><canvas ref={c} classList={{ touch: !!s().hint }} aria-label={s().title} onPointerMove={track} onPointerDown={(e) => { c.setPointerCapture(e.pointerId); track(e); p.down = true; setUsed(true); }} onPointerUp={() => { p.down = false; }} onPointerCancel={() => { p.down = false; }} onPointerLeave={() => { p.x = -1; }} />
      <div class="words"><small>{n() + 1} of {SCENES.length}</small><h1>{s().title}</h1><p>{s().text}</p>
        <div class="play"><Show when={s().slide}>{(k) => <label><b>{k().name}</b><input type="range" min={k().from} max={k().to} step={(k().to - k().from) / 40} value={v()} onInput={(e) => { setV(+e.currentTarget.value); again(); }} /><span>{k().ends[0]}</span><span>{k().ends[1]}</span></label>}</Show>
          <Show when={s().toggle}>{(k) => <button class="pill" onClick={() => { setOn(!on()); again(); }}>{k()[on() ? 1 : 0]}</button>}</Show><Show when={s().hint}><em classList={{ gone: used() }}>{s().hint}</em></Show></div>
        <div class="steps"><button class="pill" disabled={!n()} onClick={() => go(n() - 1)}>Back</button><button class="pill main" disabled={n() === SCENES.length - 1} onClick={() => go(n() + 1)}>Next</button><button class="pill" onClick={again}>Again</button></div>
        <ol><For each={SCENES}>{(x, i) => <li><button classList={{ lit: i() === n() }} onClick={() => go(i())}>{x.title}</button></li>}</For></ol></div></div></section>;
}
