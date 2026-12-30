import { createEffect, createSignal, For, on, onCleanup, onMount, Show, untrack } from "solid-js";
import { Label } from "./Label.tsx";
import { dark, grid, Press, scaleOf, svg, type Box } from "./press.ts";
import { book, go, look, plate, reink, run, setBook, setLook, setSetting, setting } from "./state.ts";

export const [spot, setSpot] = createSignal<[number, number]>([0, 0]); // how far the label was moved from the middle
export const LABEL = { w: 430, h: 498 };
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, ease = (t: number) => 1 - (1 - t) ** 3;
const [win, setWin] = createSignal({ W: innerWidth, H: innerHeight });

/** The label, and for a border the band of pattern around it. A border holds whole blocks where the repeat is a plain grid. */
export function set(): { label?: Box; field?: Box } {
  const { W, H } = win(), w = Math.min(LABEL.w, W - 28), h = Math.min(LABEL.h, H - 28);
  if (setting() === "sheet") return {};
  if (setting() === "border") { const m = 34, f = { x: m, y: m, w: W - 2 * m, h: H - 2 * m }, b = Math.max(40, Math.min(170, (H - h) / 2 - m, (W - w) / 2 - m)); return { field: f, label: { x: f.x + b, y: f.y + b, w: f.w - 2 * b, h: f.h - 2 * b } }; }
  const [x, y] = spot(), c = (v: number, a: number) => Math.max(8, Math.min(a - 8, v)); return { label: { x: c((W - w) / 2 + x, W - w), y: c((H - h) / 2 + y, H - h), w, h } };
}

export async function save(kind: "png" | "svg") {
  const p = plate(), { W, H } = untrack(win), a = document.createElement("a"), L = { ...look, inks: [...look.inks] }; let b: Blob;
  if (kind === "svg") b = new Blob([svg(p, L, W, H)], { type: "image/svg+xml" });
  else { const pr = new Press(document.createElement("canvas")); pr.print(p, L, { W, H, dpr: Math.min(3, 3600 / W), at: at, time: clock }); b = await new Promise((r) => pr.canvas.toBlob((o) => r(o!), "image/png")); }
  a.href = URL.createObjectURL(b); a.download = `${p.id}.${kind}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

let at: [number, number] = [innerWidth / 2, innerHeight / 2], clock = 0;
export function Sheet() {
  let cv!: HTMLCanvasElement, press: Press, frame = 0, last = 0, began = -1e9, spin: { from: number; to: number; t: number } | undefined, hold: { x: number; y: number; slip: number; drop: number; axis?: "x" | "y"; moved: boolean } | undefined; const [bad, setBad] = createSignal(""), [pulling, setPulling] = createSignal(false);
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
  function tick(t: number) {
    frame = 0; const moving = look.lay === "ripple" || look.lay === "wheel"; if (moving && !still) clock += Math.min(0.05, (t - last) / 1000); last = t;
    if (spin) { const u = still ? 1 : Math.min(1, (t - spin.t) / 420); setLook("turn", (spin.from + (spin.to - spin.from) * ease(u)) % 360); if (u === 1) spin = undefined; }
    const n = look.inks.length, each = 520, gap = 300, pulled = look.inks.map((_, i) => (still || !i ? 1 : ease(Math.max(0, Math.min(1, (t - began - (i - 1) * gap) / each))))), busy = t - began < (n - 2) * gap + each && !still, { W, H } = win();
    press.print(plate(), look, { W, H, dpr: Math.min(2, devicePixelRatio), at, time: clock, pulled, ...set() }, !!spin || !!hold?.moved);
    if ((busy || spin || (moving && !still)) && !book()) wake();
  }
  onMount(() => {
    try { press = new Press(cv); } catch (e) { return void setBad((e as Error).message); }
    createEffect(on(run, () => { began = performance.now(); wake(); }));
    createEffect(() => { void [look.step, look.turn, look.slip, look.drop, look.across, look.lay, look.reg, look.wear, look.cut, look.inks.join(), set(), book()]; wake(); });
    const size = () => { setWin({ W: innerWidth, H: innerHeight }); wake(); };
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("[role=slider],input")) return; const k = e.key;
      if (book()) { if (k === "Escape" || k === "b") setBook(false); return; }
      if (k === "ArrowRight") go(1); else if (k === "ArrowLeft") go(-1); else if (k === " ") { if ((e.target as HTMLElement).closest?.("button,a")) return; e.preventDefault(); reink(); } else if (k === "b") setBook(true); else if (k === "h") setSetting(setting() === "sheet" ? "cover" : "sheet");
    };
    addEventListener("resize", size); addEventListener("keydown", key); onCleanup(() => { removeEventListener("resize", size); removeEventListener("keydown", key); cancelAnimationFrame(frame); });
  });
  // Pull the sheet: the row under your hand goes with it and the middle row stays, so the rows slide out of step. Up and down does the same to the columns.
  const down = (e: PointerEvent) => { if (e.button) return; cv.setPointerCapture(e.pointerId); hold = { x: e.clientX, y: e.clientY, slip: look.slip, drop: look.drop, moved: false }; };
  const move = (e: PointerEvent) => {
    at = [e.clientX, e.clientY]; if (look.lay === "dome") wake(); if (!hold) return; const dx = e.clientX - hold.x, dy = e.clientY - hold.y; if (!hold.axis && Math.hypot(dx, dy) < 5) return;
    hold.axis ??= Math.abs(dx) >= Math.abs(dy) ? "x" : "y"; hold.moved = true; setPulling(true); const { W, H } = win(), k = scaleOf(plate(), look, W, H), la = grid(plate(), { ...look, slip: 0, drop: 0 }).lat, away = (v: number, s: number) => { const r = v / (s * k); return Math.sign(r || 1) * Math.max(1, Math.abs(r)); }, wrap = (v: number) => v - Math.round(v);
    if (hold.axis === "x") setLook("slip", wrap(hold.slip + dx / k / away(hold.y - H / 2, la[3]) / la[0])); else setLook("drop", Math.max(-0.95, Math.min(0.95, hold.drop + dy / k / away(hold.x - W / 2, la[0]) / la[3])));
  };
  const up = () => {
    if (!hold) return; const h = hold; hold = undefined; setPulling(false);
    if (!h.moved) { const to = Math.round((look.turn + 90) / 90) * 90; spin = { from: look.turn, to, t: performance.now() }; wake(); return; }
    const near = (v: number) => { const q = Math.round(v * 4) / 4; return Math.abs(v - q) < 0.035 ? q : v; }; setLook({ slip: near(look.slip), drop: near(look.drop) }); wake();
  };
  return <div class="page" style={{ "--ink": dark(look.inks), "--paper": look.inks[0] }}>
    <canvas ref={cv} class="sheet" classList={{ pulling: pulling() }} aria-label={`${plate().name}, printed over the whole page. Drag to pull the rows, scroll to change the size, click to turn the block.`}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { hold = undefined; setPulling(false); }} onWheel={(e) => { e.preventDefault(); setLook("across", Math.max(0.6, Math.min(30, look.across * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))))); }} />
    <Show when={!bad()} fallback={<p class="bad">{bad()}</p>}><Show when={set().label} fallback={<button class="tab" onClick={() => setSetting("cover")}><For each={look.inks.slice(1)}>{(c) => <i style={{ background: c }} />}</For>{plate().name}</button>}>{(b) => <Label box={b()} />}</Show></Show>
  </div>;
}
