import { For, Show, createEffect, createMemo, createSignal, onMount, type JSX } from "solid-js";
import { render } from "solid-js/web";
import "./style.css";
import { CRYSTALS, chance, pack, says, unpack } from "./crystals";
import { LIGHTS, Painter, type Look } from "./render";
import { cutFile, film, give } from "./save";
import { Sim, fold } from "./sim";
import { N, clamp, snap, weather, type Sky } from "./weather";

const SIZE = 200, shots = Object.entries(import.meta.glob("./tray/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>).sort(([a], [b]) => a < b ? -1 : 1).map(([, u]) => u);
type State = { sky: Sky; light: number };
const read = (): State => { const [k, l] = location.hash.slice(1).split("."), sky = unpack(k ?? ""); return sky ? { sky, light: clamp(+l || 0, 0, LIGHTS.length - 1) | 0 } : { sky: CRYSTALS[3].sky, light: 0 }; };
const lightOf = (name: string) => LIGHTS.findIndex((l) => l.name === name);

const ICON: Record<string, string> = {
  dice: "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M20 13l-4 1 1 4M7 18l1-4-4-1M17 6l-1 4 4 1",
  undo: "M4 9h10a6 6 0 0 1 0 12h-3M4 9l5-5M4 9l5 5", redo: "M20 9H10a6 6 0 0 0 0 12h3M20 9l-5-5M20 9l-5 5", play: "M7 4l13 8-13 8z",
  tray: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", save: "M12 3v12M7 10l5 5 5-5M4 20h16", link: "M9 15l6-6M10 6l2-2a5 5 0 0 1 7 7l-2 2M14 18l-2 2a5 5 0 0 1-7-7l2-2", done: "M4 12l6 6L20 6", close: "M5 5l14 14M19 5L5 19",
};
const Icon = (p: { of: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[p.of]} /></svg>;
const Btn = (p: { of: string; tip: string; on: () => void; off?: boolean; lit?: boolean; class?: string; children?: JSX.Element }) =>
  <button class={`btn ${p.class ?? ""}`} classList={{ lit: p.lit }} disabled={p.off} aria-label={p.tip} data-tip={p.children ? undefined : p.tip} onClick={p.on}><Icon of={p.of} />{p.children}</button>;

function App() {
  const start = read(), [state, setState] = createSignal<State>(start), [past, setPast] = createSignal<State[]>([]), [next, setNext] = createSignal<State[]>([]);
  const [ring, setRing] = createSignal(0), [open, setOpen] = createSignal<"" | "tray" | "save">(""), [copied, setCopied] = createSignal(false), [filming, setFilming] = createSignal(false), [held, setHeld] = createSignal(false);
  const [taught, setTaught] = createSignal(!!localStorage.getItem("snow-taught")), [fault, setFault] = createSignal("");
  const sky = () => state().sky, tray = createMemo(() => { const k = pack(sky()); return CRYSTALS.findIndex((c) => pack(c.sky) === k); });
  let canvas!: HTMLCanvasElement, slide!: HTMLElement, gl: WebGL2RenderingContext, sim: Sim, painter: Painter, asked = 0, done = false, until = 1e9, sun: [number, number] = [-.6, .8], playing = 0, from = 0, late = -1;
  const [size, setWindow] = createSignal(0);

  // ——— picture ———
  const place = () => { // the crystal sits in the space over the slide
    const w = innerWidth, h = innerHeight, room = h - slide.offsetHeight - 26, m = Math.min(w, h), fit = Math.min(w, room) * .47;
    return { view: SIZE * m / 2 / fit, x: w / 2, y: room / 2 + 8, px: fit / SIZE, pan: [0, (h / 2 - (room / 2 + 8)) / (m / 2)] as [number, number] };
  };
  const look = (): Look => { const p = place(); return { light: LIGHTS[state().light], q: sky().branch, view: p.view, pan: p.pan, until, ghost: !done && from > 8, ring: ring(), band: SIZE / N * 1.3, sun }; };
  const paint = () => {
    const d = Math.min(devicePixelRatio, 2) * (done && !held() ? 1 : .6), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    painter.draw(sim, w, h, look());
  };
  const frame = () => { asked = 0; if (!done && late >= 0 && sim.radius > from + 24) { sim.rewind(late, weather(sky(), SIZE)(2).rho); from = Math.min(from, late); late = -1; }
    if (!done) { done = sim.grow(weather(sky(), SIZE), held() ? 14 : 11); if (done && late >= 0) { done = false; sim.rewind(late, weather(sky(), SIZE)(2).rho); late = -1; } canvas.dataset.grown = done ? "1" : ""; } if (!filming()) paint(); if (!done) ask(); };
  const ask = () => { asked ||= requestAnimationFrame(frame); };
  // While a hand still moves, a regrowth first gets far enough to be seen. Then the newest weather takes over.
  const regrow = (at: number) => {
    if (!done && held() && sim.radius < from + 24) late = late < 0 ? at : Math.min(late, at);
    else { sim.rewind(at, weather(sky(), SIZE)(2).rho); from = done ? at : Math.min(from, at); late = -1; }
    done = false; canvas.dataset.grown = ""; stop(); ask();
  };
  const settle = () => { if (late >= 0) { sim.rewind(late, weather(sky(), SIZE)(2).rho); late = -1; done = false; canvas.dataset.grown = ""; } };
  const stop = () => { if (playing) cancelAnimationFrame(playing); playing = 0; until = 1e9; };
  const replay = (ms = 4200, each?: () => void) => new Promise<void>((ok) => {
    stop(); const t0 = performance.now();
    const go = (t: number) => { const f = (t - t0) / ms; until = f >= 1 ? 1e9 : 3 + Math.max(0, f) ** .8 * SIZE; each ? each() : paint(); if (f < 1) playing = requestAnimationFrame(go); else { playing = 0; ok(); } };
    playing = requestAnimationFrame(go);
  });

  // ——— state ———
  const differs = (a: Sky, b: Sky) => { for (let i = 0; i < N; i++) if (a.branch[i] !== b.branch[i] || a.web[i] !== b.web[i]) return Math.max(0, i - 1) / (N - 1) * SIZE; return -1; };
  const put = (s: State) => { const from = differs(state().sky, s.sky); setState(s); if (from >= 0) regrow(from); else ask(); };
  const keep = () => { setPast((p) => [...p.slice(-99), state()]); setNext([]); };
  const change = (s: Partial<State>) => { keep(); put({ ...state(), ...s }); };
  const undo = () => { const s = past().at(-1); if (!s) return; setNext((n) => [...n, state()]); setPast((p) => p.slice(0, -1)); put(s); };
  const redo = () => { const s = next().at(-1); if (!s) return; setPast((p) => [...p, state()]); setNext((n) => n.slice(0, -1)); put(s); };
  createEffect(() => { const s = state(); if (!held()) history.replaceState(null, "", `#${pack(s.sky)}.${s.light}`); });
  /** Lift one moment of a curve, and the moments beside it with it. */
  const lift = (base: number[], t: number, by: number, wide: number) => base.map((v, i) => { const d = (i / (N - 1) - t) / wide; return snap(v + by * Math.exp(-d * d)); });

  // ——— the crystal is its own timeline ———
  const moment = (e: PointerEvent) => {
    const p = place(), X = (e.clientX - p.x) / p.px, Y = (p.y - e.clientY) / p.px, r = Math.hypot(X, Y); if (r > SIZE * 1.12) return 0;
    const a = Math.PI / 6, [u, v] = fold(X * Math.cos(a) + Y * Math.sin(a), -X * Math.sin(a) + Y * Math.cos(a)), hit = new Float32Array(4);
    if (u < sim.W && done) { gl.bindFramebuffer(gl.FRAMEBUFFER, sim.leaf[sim.at].f); gl.readPixels(Math.round(u), Math.min(Math.round(v), Math.round(u) >> 1), 1, 1, gl.RGBA, gl.FLOAT, hit); }
    return hit[3] > 0 ? Math.max(4, hit[3]) : clamp(u, 4, SIZE);
  };
  const hover = (e: PointerEvent) => { if (held() || filming()) return; sun = [clamp((e.clientX / innerWidth - .5) * 1.6, -.8, .8), .8 - e.clientY / innerHeight * .9]; setRing(playing || e.pointerType === "touch" ? 0 : moment(e)); ask(); };
  const grab = (e: PointerEvent) => {
    if (e.button || filming()) return; setOpen(""); const m = moment(e); if (!m) return; canvas.setPointerCapture(e.pointerId);
    const p = place(), base = sky(), r0 = Math.hypot(e.clientX - p.x, e.clientY - p.y); let moved = false; setRing(m);
    canvas.onpointermove = (f) => {
      const by = (Math.hypot(f.clientX - p.x, f.clientY - p.y) - r0) / 150; if (!moved && Math.abs(by) < .02) return;
      if (!moved) { moved = true; keep(); setHeld(true); setTaught(true); localStorage.setItem("snow-taught", "1"); }
      put({ ...state(), sky: { ...base, branch: lift(base.branch, m / SIZE, by, .085) } });
    };
    canvas.onpointerup = canvas.onpointercancel = () => { canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null; setHeld(false); settle(); if (e.pointerType === "touch") setRing(0); ask(); };
  };

  // ——— the same weather as two curves ———
  const W = 640;
  const Lane = (q: { of: "branch" | "web"; h: number; tip: string }) => {
    const y = (v: number) => q.h - 3 - v * (q.h - 6), line = createMemo(() => sky()[q.of].map((v, i) => `${(i / (N - 1) * W).toFixed(1)} ${y(v).toFixed(1)}`).join("L"));
    let el!: SVGSVGElement;
    const when = (e: PointerEvent) => { const b = el.getBoundingClientRect(); return clamp((e.clientX - b.left) / b.width); };
    const down = (e: PointerEvent) => {
      if (e.button || filming()) return; el.setPointerCapture(e.pointerId); keep(); setHeld(true); let last = -1;
      const move = (f: PointerEvent) => { // draw the curve itself
        const b = el.getBoundingClientRect(), v = clamp((b.bottom - 3 - f.clientY) / (b.height - 6)), t = when(f), i = Math.round(t * (N - 1)), c = [...sky()[q.of]], from = last < 0 ? i : last, was = last < 0 ? v : c[from];
        for (let k = Math.min(from, i); k <= Math.max(from, i); k++) c[k] = snap(from === i ? v : was + (v - was) * (k - from) / (i - from));
        last = i; setRing(Math.max(4, t * SIZE)); put({ ...state(), sky: { ...sky(), [q.of]: c } });
      };
      move(e); el.onpointermove = move; el.onpointerup = el.onpointercancel = () => { el.onpointermove = (f) => over(f); el.onpointerup = el.onpointercancel = null; setHeld(false); settle(); ask(); };
    };
    const over = (e: PointerEvent) => { if (!held()) { setRing(Math.max(4, when(e) * SIZE)); ask(); } };
    return <svg ref={el} class={`lane ${q.of}`} viewBox={`0 0 ${W} ${q.h}`} preserveAspectRatio="none" style={{ height: `${q.h}px` }} tabindex="0" role="application" aria-label={`${q.tip}. Left and right pick a moment, up and down change it.`} onPointerDown={down}
      onKeyDown={(e) => { const x = { ArrowLeft: -1, ArrowRight: 1 }[e.key], v = { ArrowUp: .06, ArrowDown: -.06 }[e.key]; if ((!x && !v) || filming()) return; e.preventDefault(); const i = clamp(Math.round((ring() || SIZE / 2) / SIZE * (N - 1)) + (x ?? 0), 0, N - 1); setRing(Math.max(4, i / (N - 1) * SIZE)); if (v) change({ sky: { ...sky(), [q.of]: lift(sky()[q.of], i / (N - 1), v, .06) } }); else ask(); }} onPointerMove={over} onPointerLeave={() => { if (!held()) { setRing(0); ask(); } }}>
      <path class="fill" d={`M0 ${q.h}L${line()}L${W} ${q.h}Z`} /><path class="line" d={`M${line()}`} />
      <Show when={ring()}><path class="now" d={`M${(ring() / SIZE * W).toFixed(1)} 0V${q.h}`} /></Show>
    </svg>;
  };

  // ——— files ———
  const name = () => (tray() < 0 ? "snowflake" : CRYSTALS[tray()].name.toLowerCase().replaceAll(" ", "-"));
  const square = (n: number, k: Partial<Look>) => { canvas.width = canvas.height = n; painter.draw(sim, n, n, { light: LIGHTS[state().light], q: sky().branch, view: SIZE * 1.14, ...k }); };
  const picture = (alpha: boolean) => { square(3000, { alpha, view: SIZE * (alpha ? 1.03 : 1.14) }); canvas.toBlob((b) => { if (b) give(b, `${name()}${alpha ? "-clear" : ""}.png`); ask(); }); setOpen(""); };
  const cut = () => { square(1600, { view: SIZE * 1.03 }); give(new Blob([cutFile(painter.fields(), 1600, SIZE)], { type: "image/svg+xml" }), `${name()}.svg`); setOpen(""); ask(); };
  const movie = async () => {
    setOpen(""); setRing(0); setFilming(true); const n = 1080, k = {}; until = 3; square(n, { until: 3 });
    const end = film(canvas); await replay(4200, () => painter.draw(sim, n, n, { light: LIGHTS[state().light], q: sky().branch, view: SIZE * 1.14, until, ...k }));
    const t0 = performance.now(); await new Promise<void>((ok) => { const hold = (t: number) => { painter.draw(sim, n, n, { light: LIGHTS[state().light], q: sky().branch, view: SIZE * 1.14 }); t - t0 < 1400 ? requestAnimationFrame(hold) : ok(); }; requestAnimationFrame(hold); });
    const [b, x] = await end(); give(b, `${name()}.${x}`); setFilming(false); ask();
  };
  const copy = async () => { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 1400); };

  onMount(() => {
    try { gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" })!; if (!gl) throw new Error("This browser has no WebGL 2, so it cannot grow a crystal."); sim = new Sim(gl, SIZE); painter = new Painter(gl); }
    catch (e) { setFault((e as Error).message); return; }
    if (import.meta.env.DEV) (window as any).ice = () => { const a = sim.read(); let h = 0; for (let i = 0; i < a.length; i++) h = (Math.imul(h, 31) + Math.round(a[i] * 1e6)) | 0; return `${sim.steps}:${h}`; };
    sim.seed(weather(sky(), SIZE)(2).rho); ask(); setWindow(1); addEventListener("resize", () => { setWindow((v) => v + 1); ask(); });
    addEventListener("hashchange", () => { const s = read(); if (pack(s.sky) !== pack(sky()) || s.light !== state().light) { keep(); put(s); } });
    addEventListener("keydown", (e) => {
      if (filming()) return; const z = e.key.toLowerCase() === "z" && (e.metaKey || e.ctrlKey);
      if (z) { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (e.key === "Escape") setOpen(""); else if (e.key === " " && !(e.target as Element).closest("button")) { e.preventDefault(); change({ sky: chance() }); }
    });
    addEventListener("pointerdown", (e) => { if (open() === "save" && !(e.target as Element).closest(".saver")) setOpen(""); });
  });

  return <main style={{ "--back": LIGHTS[state().light].sky[1] }} classList={{ filming: filming() }}>
    <canvas ref={canvas} class="ice" classList={{ on: ring() > 0, held: held() }} aria-label={`A snow crystal: ${says(sky())}`} onPointerMove={hover} onPointerDown={grab} onPointerLeave={() => { if (!held()) { setRing(0); ask(); } }} />
    <Show when={fault()}><p class="fault">{fault()}</p></Show>
    <Show when={size() && !taught() && !open()}><div class="hint" style={(() => { size(); const p = place(), a = p.px * SIZE; return { left: `${p.x}px`, top: `${p.y}px`, "--x0": `${a * .3}px`, "--y0": `${a * -.173}px`, "--x1": `${a * .62}px`, "--y1": `${a * -.358}px` }; })()} aria-hidden="true"><i /></div></Show>
    <section class="slide" ref={slide} aria-label="Weather">
      <div class="label"><b>{tray() < 0 ? "Snow study" : CRYSTALS[tray()].name}</b><span>{says(sky())}</span></div>
      <div class="glass">
        <div class="ends"><svg viewBox="0 0 24 24"><path d={ICON.dice} /></svg><svg viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /></svg></div>
        <Lane of="branch" h={62} tip="How much it branches, from the center to the tips" />
        <div class="ends one" data-tip="Thin ice between the arms"><svg viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 8l4 2v4l-4 2-4-2v-4z" /></svg></div>
        <Lane of="web" h={24} tip="How much thin ice fills the gaps" />
        <span /><div class="axis"><span>center</span><span>tips</span></div>
      </div>
      <div class="tools">
        <Btn class="main" of="dice" tip="New snowflake (space)" on={() => change({ sky: chance() })}>New</Btn>
        <Btn of="tray" tip="Tray of 48" lit={open() === "tray"} on={() => setOpen(open() === "tray" ? "" : "tray")} />
        <Btn of="play" tip="Watch it grow" on={() => { setRing(0); if (done) void replay(); }} />
        <Btn of="undo" tip="Undo" off={!past().length} on={undo} /><Btn of="redo" tip="Redo" off={!next().length} on={redo} />
        <div class="saver"><Btn of="save" tip="Save" lit={open() === "save"} on={() => setOpen(open() === "save" ? "" : "save")} />
          <Show when={open() === "save"}><div class="menu">
            <button onClick={() => picture(false)}>Picture <i>PNG</i></button><button onClick={() => picture(true)}>No background <i>PNG</i></button><button onClick={cut}>Cut file <i>SVG</i></button><button onClick={() => void movie()}>Film of it growing <i>video</i></button>
          </div></Show></div>
        <Btn of={copied() ? "done" : "link"} tip="Copy link" on={() => void copy()} />
        <div class="lights"><For each={LIGHTS}>{(l, i) => <button class="light" classList={{ lit: state().light === i() }} aria-label={`${l.name} light`} data-tip={l.name} style={{ background: `linear-gradient(135deg, ${l.ice[2]} 0 32%, ${l.sky[1]} 32% 60%, ${l.sky[0]} 60%)` }} onClick={() => { if (state().light !== i()) change({ light: i() }); }} />}</For></div>
      </div>
    </section>
    <Show when={open() === "tray"}><section class="tray" aria-label="Tray of 48 crystals"><Btn class="shut" of="close" tip="Close" on={() => setOpen("")} />
      <div class="grid"><For each={CRYSTALS}>{(c, i) => <button classList={{ lit: tray() === i() }} onClick={() => { change({ sky: c.sky, light: lightOf(c.light) }); setOpen(""); }}><img src={shots[i()]} alt="" width="220" height="220" /><span>{c.name}</span></button>}</For></div></section></Show>
  </main>;
}
render(() => <App />, document.getElementById("app")!);
