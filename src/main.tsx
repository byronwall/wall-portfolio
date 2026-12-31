import { For, Show, createEffect, createMemo, createSignal, onMount, type JSX } from "solid-js";
import { render } from "solid-js/web";
import "./style.css";
import { AIRS, CRYSTALS, already, brush, chance, pack, says, unpack } from "./crystals";
import PAIRS from "./bentley/pairs.json";
import { LIGHTS, Painter, type Look } from "./render";
import { cutFile, film, give } from "./save";
import { Sim, fold } from "./sim";
import { N, clamp, snap, weather, type Sky } from "./weather";

const SIZE = 200, shots = Object.entries(import.meta.glob("./tray/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>).sort(([a], [b]) => a < b ? -1 : 1).map(([, u]) => u);
const faces = Object.values(import.meta.glob("./airs/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>);
const prints = import.meta.glob("./bentley/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>, print = (n: number, ours = "") => prints[`./bentley/${n}${ours}.webp`];
/** `photo` is the number of the Bentley photo that hangs beside the crystal, or 0. */
type State = { sky: Sky; light: number; photo: number };
const read = (): State => { const [k, l, n] = location.hash.slice(1).split("."), sky = unpack(k ?? ""); return sky ? { sky, light: clamp(+l || 0, 0, LIGHTS.length - 1) | 0, photo: PAIRS.some((q) => q.n === +n) ? +n : 0 } : { sky: CRYSTALS[3].sky, light: 0, photo: 0 }; };
const lightOf = (name: string) => LIGHTS.findIndex((l) => l.name === name);

const ICON: Record<string, string> = {
  dice: "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M20 13l-4 1 1 4M7 18l1-4-4-1M17 6l-1 4 4 1",
  photo: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v10M7.7 9.5l8.6 5M16.3 9.5l-8.6 5", again: "M20 12a8 8 0 1 1-2.6-5.9M20 3v4.5h-4.5", undo: "M4 9h10a6 6 0 0 1 0 12h-3M4 9l5-5M4 9l5 5", redo: "M20 9H10a6 6 0 0 0 0 12h3M20 9l-5-5M20 9l-5 5", play: "M7 4l13 8-13 8z",
  tray: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", save: "M12 3v12M7 10l5 5 5-5M4 20h16", link: "M9 15l6-6M10 6l2-2a5 5 0 0 1 7 7l-2 2M14 18l-2 2a5 5 0 0 1-7-7l2-2", done: "M4 12l6 6L20 6", close: "M5 5l14 14M19 5L5 19",
};
const Icon = (p: { of: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[p.of]} /></svg>;
const Btn = (p: { of: string; tip: string; on: () => void; off?: boolean; lit?: boolean; class?: string; children?: JSX.Element }) =>
  <button class={`btn ${p.class ?? ""}`} classList={{ lit: p.lit }} disabled={p.off} aria-label={p.tip} data-tip={p.children ? undefined : p.tip} onClick={p.on}><Icon of={p.of} />{p.children}</button>;

function App() {
  const start = read(), [state, setState] = createSignal<State>(start), [past, setPast] = createSignal<State[]>([]), [next, setNext] = createSignal<State[]>([]);
  const [ring, setRing] = createSignal(0), [open, setOpen] = createSignal<"" | "tray" | "photos" | "save">(""), [copied, setCopied] = createSignal(false), [filming, setFilming] = createSignal(false);
  const [ice, setIce] = createSignal(clamp(+(localStorage.getItem("snow-ice") ?? 3) | 0, 0, AIRS.length - 1)), [aim, setAim] = createSignal<[number, number] | null>(null), [draft, setDraft] = createSignal<Sky | null>(null), [fault, setFault] = createSignal("");
  const sky = () => state().sky, tray = createMemo(() => { const k = pack(sky()); return CRYSTALS.findIndex((c) => pack(c.sky) === k); });
  let canvas!: HTMLCanvasElement, slide!: HTMLElement, gl: WebGL2RenderingContext, sim: Sim, painter: Painter, asked = 0, done = false, until = 1e9, sun: [number, number] = [-.6, .8], playing = 0, melt = 0, tall = 0, turned = -1e9, quiet: [number, number] | null = null, showing = 0;

  // ——— picture ———
  const place = () => { // the crystal sits in the space over the slide
    const w = innerWidth, h = innerHeight, room = h - slide.offsetHeight - 26, m = Math.min(w, h), fit = Math.min(w, room) * .47;
    return { view: SIZE * m / 2 / fit, x: w / 2, y: room / 2 + 8, px: fit / SIZE, pan: [0, (h / 2 - (room / 2 + 8)) / (m / 2)] as [number, number] };
  };
  const look = (): Look => { const p = place(); return { light: LIGHTS[state().light], q: sky().branch, view: p.view, pan: p.pan, until, melt, ring: ring(), sun }; };
  /** While something moves, a very large window is drawn with fewer pixels, so that growth and pointer keep pace. */
  const MOST = 5.4e6; let still = true, calm = 0;
  const paint = () => {
    const most = still ? 1 : Math.sqrt(MOST / (innerWidth * innerHeight)) / Math.min(devicePixelRatio, 2), d = Math.min(devicePixelRatio, 2) * Math.min(1, most), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    painter.draw(sim, w, h, look());
  };
  // A change shows in two beats: the lost ice melts back to the ring, then the new ice grows out from it.
  const MELT = 320, GROW = 1000;
  const frame = () => {
    asked = 0; if (!done && sim.grow(weather(sky(), SIZE), 11)) { done = true; sim.file(pack(sky())); }
    if (filming()) return; let rest = true;
    if (!playing) { const t = performance.now() - turned, f = clamp(t / MELT), g = clamp((t - MELT * .8) / GROW); melt = f < 1 ? low + (tall - low) * (1 - f * f) : 0; until = g < 1 ? low + (SIZE + 4 - low) * g : 1e9; rest = done && g >= 1; }
    canvas.dataset.grown = rest && done ? "1" : ""; still = false; paint(); clearTimeout(calm); if (!rest || !done) ask(); else calm = window.setTimeout(() => { if (asked || filming() || playing) return; still = true; paint(); }, 160);
  };
  let low = 0;
  const ask = () => { asked ||= requestAnimationFrame(frame); };
  const regrow = (at: number) => {
    stop(); const rho = weather(sky(), SIZE)(2).rho, was = Math.min(sim.held > sim.radius ? SIZE : sim.radius, until);
    if (sim.recall(pack(sky()), at, rho)) turned = -1e9; else if (sim.turn(at, rho)) { turned = performance.now(); low = at; tall = was; }
    done = false; canvas.dataset.grown = ""; ask();
  };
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
  const fresh = () => change({ sky: chance(), photo: 0 });
  const undo = () => { const s = past().at(-1); if (!s) return; setNext((n) => [...n, state()]); setPast((p) => p.slice(0, -1)); put(s); };
  const redo = () => { const s = next().at(-1); if (!s) return; setPast((p) => [...p, state()]); setNext((n) => n.slice(0, -1)); put(s); };
  createEffect(() => { const s = state(); history.replaceState(null, "", `#${pack(s.sky)}.${s.light}${s.photo ? `.${s.photo}` : ""}`); });
  /** Lift one moment of a curve, and the moments beside it with it. */
  const lift = (base: number[], t: number, by: number, wide: number) => base.map((v, i) => { const d = (i / (N - 1) - t) / wide; return snap(v + by * Math.exp(-d * d)); });

  // ——— the crystal is its own timeline: pick an ice, then click where it starts ———
  const ringAt = (k: number) => k / (N - 1) * SIZE;
  /** The moment under a point, as a step of the curves. 0 is off the crystal. */
  const moment = (x: number, y: number) => {
    const p = place(), X = (x - p.x) / p.px, Y = (p.y - y) / p.px; if (Math.hypot(X, Y) > SIZE * 1.04) return 0;
    const a = Math.PI / 6, [u, v] = fold(X * Math.cos(a) + Y * Math.sin(a), -X * Math.sin(a) + Y * Math.cos(a)), i = Math.round(u);
    return clamp(Math.round((sim.froze(i, Math.min(Math.round(v), i >> 1)) || u) / SIZE * (N - 1)), 1, N - 3);
  };
  const point = (x: number, y: number) => { hush(); const k = moment(x, y); setRing(k && ringAt(k)); setAim(k ? [x, y] : null); ask(); return k; };
  const rest = () => { setRing(0); setAim(null); ask(); };
  const hush = () => { cancelAnimationFrame(showing); showing = 0; };
  const hover = (e: PointerEvent) => {
    if (filming() || playing || e.pointerType === "touch") return;
    if (quiet) { if (Math.hypot(e.clientX - quiet[0], e.clientY - quiet[1]) < (canvas.dataset.grown ? 10 : 40)) return; quiet = null; } // let a change be seen before the next one is offered
    if (!point(e.clientX, e.clientY)) sun = [clamp((e.clientX / innerWidth - .5) * 1.6, -.8, .8), .8 - e.clientY / innerHeight * .9];
  };
  const grab = (e: PointerEvent) => {
    if (e.button || filming()) return; if (open()) return void setOpen(""); stop(); let k = point(e.clientX, e.clientY); if (!k) return; quiet = null; canvas.setPointerCapture(e.pointerId);
    canvas.onpointermove = (f) => { k = point(f.clientX, f.clientY); };
    canvas.onpointerup = (f) => { let_(); quiet = [f.clientX, f.clientY]; if (k) change({ sky: brush(sky(), AIRS[ice()], k) }); };
    const let_ = canvas.onpointercancel = () => { canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null; rest(); };
  };
  /** Slides the ring in from the tips once, to show where an ice can start. */
  const show = () => {
    hush(); if (filming() || matchMedia("(prefers-reduced-motion: reduce)").matches) return; const t0 = performance.now();
    const go = (t: number) => { const f = clamp((t - t0) / 900), k = 20 - 11 * (1 - (1 - f) ** 3), p = place(), r = ringAt(k) * p.px; if (t - t0 > 1500 || playing) return rest(); setRing(ringAt(k)); setAim([p.x + r * Math.cos(Math.PI / 6), p.y - r * Math.sin(Math.PI / 6)]); ask(); showing = requestAnimationFrame(go); };
    showing = requestAnimationFrame(go);
  };
  const pick = (i: number) => { setIce(i); localStorage.setItem("snow-ice", String(i)); show(); };

  // ——— the same weather as two curves ———
  const W = 640;
  const Lane = (q: { of: "branch" | "web"; h: number; tip: string }) => {
    const y = (v: number) => q.h - 3 - v * (q.h - 6), line = createMemo(() => (draft() ?? sky())[q.of].map((v, i) => `${(i / (N - 1) * W).toFixed(1)} ${y(v).toFixed(1)}`).join("L"));
    let el!: SVGSVGElement;
    const when = (e: PointerEvent) => { const b = el.getBoundingClientRect(); return clamp((e.clientX - b.left) / b.width); };
    const down = (e: PointerEvent) => { // draw the curve. The crystal shows what will go, and changes on release
      if (e.button || filming()) return; hush(); setAim(null); el.setPointerCapture(e.pointerId); let last = -1;
      const move = (f: PointerEvent) => {
        const b = el.getBoundingClientRect(), v = clamp((b.bottom - 3 - f.clientY) / (b.height - 6)), i = Math.round(when(f) * (N - 1)), d = draft() ?? sky(), c = [...d[q.of]], from = last < 0 ? i : last, was = last < 0 ? v : c[from];
        for (let k = Math.min(from, i); k <= Math.max(from, i); k++) c[k] = snap(from === i ? v : was + (v - was) * (k - from) / (i - from));
        last = i; const to = { ...d, [q.of]: c }; setDraft(to); setRing(Math.max(4, differs(sky(), to))); ask();
      };
      const end = (on: boolean) => { const d = draft(); el.onpointermove = el.onpointerup = el.onpointercancel = null; setDraft(null); rest(); if (on && d && differs(sky(), d) >= 0) change({ sky: d }); };
      move(e); el.onpointermove = move; el.onpointerup = () => end(true); el.onpointercancel = () => end(false);
    };
    const over = (e: PointerEvent) => { if (!draft()) { hush(); setAim(null); setRing(Math.max(4, when(e) * SIZE)); ask(); } };
    return <svg ref={el} class={`lane ${q.of}`} viewBox={`0 0 ${W} ${q.h}`} preserveAspectRatio="none" style={{ height: `${q.h}px` }} tabindex="0" role="application" aria-label={`${q.tip}. Left and right pick a moment, up and down change it.`} onPointerDown={down}
      onKeyDown={(e) => { const x = { ArrowLeft: -1, ArrowRight: 1 }[e.key], v = { ArrowUp: .06, ArrowDown: -.06 }[e.key]; if ((!x && !v) || filming()) return; e.preventDefault(); const i = clamp(Math.round((ring() || SIZE / 2) / SIZE * (N - 1)) + (x ?? 0), 0, N - 1); setRing(Math.max(4, i / (N - 1) * SIZE)); if (v) change({ sky: { ...sky(), [q.of]: lift(sky()[q.of], i / (N - 1), v, .06) } }); else ask(); }} onPointerMove={over} onPointerLeave={() => { if (!draft()) rest(); }}>
      <path class="fill" d={`M0 ${q.h}L${line()}L${W} ${q.h}Z`} /><path class="line" d={`M${line()}`} />
      <Show when={ring()}><path class="now" d={`M${(ring() / SIZE * W).toFixed(1)} 0V${q.h}`} /></Show>
    </svg>;
  };

  // ——— files ———
  const name = () => (state().photo ? `after-bentley-${state().photo}` : tray() < 0 ? "snowflake" : CRYSTALS[tray()].name.toLowerCase().replaceAll(" ", "-"));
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
    sim.seed(weather(sky(), SIZE)(2).rho); turned = performance.now() - MELT; ask(); addEventListener("resize", ask);
    addEventListener("hashchange", () => { const s = read(); if (pack(s.sky) !== pack(sky()) || s.light !== state().light || s.photo !== state().photo) { keep(); put(s); } });
    addEventListener("keydown", (e) => {
      if (filming()) return; const z = e.key.toLowerCase() === "z" && (e.metaKey || e.ctrlKey);
      if (z) { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (e.key === "Escape") { setOpen(""); (document.activeElement as HTMLElement)?.blur(); } else if (e.key === " " && !(e.target as Element).closest("button")) { e.preventDefault(); fresh(); }
    });
    addEventListener("pointerdown", (e) => { if (open() === "save" && !(e.target as Element).closest(".saver")) setOpen(""); });
  });

  return <main style={{ "--back": LIGHTS[state().light].sky[1] }} classList={{ filming: filming() }}>
    <canvas ref={canvas} class="ice" classList={{ on: !!aim() }} aria-label={`A snow crystal: ${says(sky())}`} onPointerMove={hover} onPointerDown={grab} onPointerLeave={() => { if (!showing) rest(); }} />
    <Show when={fault()}><p class="fault">{fault()}</p></Show>
    <Show when={aim()}>{(a) => <div class="aim" classList={{ left: a()[0] > innerWidth - 150 }} style={{ transform: `translate(${a()[0]}px, ${a()[1]}px)` }} aria-hidden="true"><span><img src={faces[ice()]} alt="" />{AIRS[ice()].name}<Show when={already(sky(), AIRS[ice()], Math.round(ring() / SIZE * (N - 1)))}><Icon of="again" /></Show></span></div>}</Show>
    <Show when={state().photo}>{(n) => <figure class="print"><img src={print(n())} alt={`Photo of a snow crystal, No. ${n()}`} /><figcaption>Wilson Bentley’s No. {n()}<Btn of="close" tip="Take it down" on={() => change({ photo: 0 })} /></figcaption></figure>}</Show>
    <section class="slide" ref={slide} aria-label="Weather">
      <div class="label"><b>{state().photo ? `After No. ${state().photo}` : tray() < 0 ? "Snow study" : CRYSTALS[tray()].name}</b><span>{says(sky())}</span></div>
      <div class="airs" role="radiogroup" aria-label="Ice to start at a ring"><For each={AIRS}>{(a, i) => <button role="radio" aria-checked={ice() === i()} classList={{ lit: ice() === i() }} onClick={() => pick(i())}><img src={faces[i()]} alt="" width="56" height="56" />{a.name}</button>}</For></div>
      <div class="glass">
        <div class="ends"><span>fern</span><span>plate</span></div>
        <Lane of="branch" h={62} tip="How much it branches, from the center to the tips" />
        <div class="ends one"><span>web</span></div>
        <Lane of="web" h={24} tip="How much thin ice fills the gaps" />
        <span /><div class="axis"><span>center</span><span>tips</span></div>
      </div>
      <div class="tools">
        <Btn class="main" of="dice" tip="New snowflake (space)" on={fresh}>New</Btn>
        <Btn of="tray" tip="Tray of 48" lit={open() === "tray"} on={() => setOpen(open() === "tray" ? "" : "tray")} />
        <Btn of="photo" tip="Bentley's photos" lit={open() === "photos"} on={() => setOpen(open() === "photos" ? "" : "photos")} />
        <Btn of="play" tip="Watch it grow" on={() => { hush(); rest(); if (done) void replay(); }} />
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
      <div class="grid"><For each={CRYSTALS}>{(c, i) => <button classList={{ lit: tray() === i() }} onClick={() => { change({ sky: c.sky, light: lightOf(c.light), photo: 0 }); setOpen(""); }}><img src={shots[i()]} alt="" width="220" height="220" /><span>{c.name}</span></button>}</For></div></section></Show>
    <Show when={open() === "photos"}><section class="tray" aria-label="Bentley's photos"><Btn class="shut" of="close" tip="Close" on={() => setOpen("")} />
      <div class="grid pairs"><p><b>Wilson Bentley’s photos</b>, each with the nearest crystal that a search grew here.</p><For each={PAIRS}>{(q) => <button classList={{ lit: state().photo === q.n }} onClick={() => { change({ sky: unpack(q.sky)!, light: lightOf("Bentley"), photo: q.n }); setOpen(""); }}><img src={print(q.n)} alt="His photo" width="320" height="320" /><img src={print(q.n, "-ours")} alt="Grown here" width="320" height="320" /><span>No. {q.n}</span></button>}</For>
        <p class="credit">Nos. 889 to 900 are from a plate of 1902. The photos are from Wikimedia Commons, cut round and turned to match.</p></div></section></Show>
  </main>;
}
render(() => <App />, document.getElementById("app")!);
