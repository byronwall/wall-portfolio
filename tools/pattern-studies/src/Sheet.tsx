import { createEffect, createSignal, For, on, onCleanup, onMount, Show, untrack } from "solid-js";
import { Dock } from "./Dock.tsx";
import { Label } from "./Label.tsx";
import { pulled as pullOf, rest, slid, take, type Slide } from "./slide.ts";
import { bench, Block, cutting, down as cutDown, move as cutMove, moved, over, point, setOver, tool, up as cutUp, wheel as cutWheel } from "./Block.tsx";
import { Press, scaleOf, type Box, type Look } from "./press.ts";
import { away, go, keep, kept, look, plate, reink, run, setAway, setLook, setting, setView, source, onHand, undoKey, upTo, view, type View } from "./state.ts";

/** How far the label lies from the middle. It starts to the left, so most of the sheet is clear. */
export const [spot, setSpot] = createSignal<[number, number]>(kept("spot", [innerWidth > 1000 ? -innerWidth * 0.24 : 0, 0]));
export const [lifted, setLifted] = createSignal(false);
// A touch screen has no hover, so there the names under the pictures always show and the label is taller.
export const LABEL = { w: 430, h: matchMedia("(hover: none)").matches ? 470 : 436 };
// How far the page has gone from a cover to a border, and how far the label is put away.
export const [bord, setBord] = createSignal(setting() === "border" ? 1 : 0), [gone, setGone] = createSignal(away() ? 1 : 0);
export const soft = (v: number) => (v < 0.5 ? 4 * v ** 3 : 1 - (2 - 2 * v) ** 3 / 2);
const blend = (a: Box, b: Box, t: number): Box => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t });
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, ease = (t: number) => 1 - (1 - t) ** 3;
const [win, setWin] = createSignal({ W: innerWidth, H: innerHeight });
/** A phone held upright has no room for the label, so its controls lie in a strip at the bottom. */
export const phone = () => win().W < 620;
const STRIP = 126;

/** The label, and for a border the band of pattern around it. A border holds whole blocks where the repeat is a plain grid. */
export function set(): { label?: Box; field?: Box } {
  const { W, H } = win(); if (view() === "block") return { label: bench(source(), W, H).card };
  const t = soft(bord()), w = Math.min(LABEL.w, W - 28), h = Math.min(LABEL.h, H - 28), [x, y] = spot(), c = (v: number, a: number) => Math.max(8, Math.min(a - 8, v)), cover = { x: c((W - w) / 2 + x, W - w), y: c((H - LABEL.h) / 2 + y, H - h), w, h };
  const off = phone() ? 1 : gone(); cover.x += (-w - 40 - cover.x) * soft(off) * (1 - t); if (!t) return off === 1 ? {} : { label: cover };
  const slim = phone(), m = slim ? 12 : 34, f = { x: m, y: m, w: W - 2 * m, h: H - 2 * m - (slim && !away() ? STRIP : 0) }, b = Math.max(slim ? 20 : 40, Math.min(130, (H - LABEL.h) / 2 - m - 16, (W - w) / 2 - m));
  return { field: blend({ x: -30, y: -30, w: W + 60, h: H + 60 }, f, t), label: blend(cover, { x: f.x + b, y: f.y + b, w: f.w - 2 * b, h: f.h - 2 * b }, t) };
}

/** The sheet as it lies on the screen, without its label. */
export async function print(): Promise<[string, Blob]> {
  const { W, H } = untrack(win), pr = new Press(document.createElement("canvas")); pr.print(plate(), { ...look, inks: [...look.inks] }, { W, H, dpr: Math.min(3, 3600 / W), at, time: clock });
  const b = await new Promise<Blob | null>((r) => pr.canvas.toBlob(r, "image/png")); pr.free(); if (!b) throw new Error("The picture is too large for this browser."); return [`${plate().id}.png`, b];
}

let at: [number, number] = [innerWidth / 2, innerHeight / 2], clock = 0;
export function Sheet() {
  let page!: HTMLDivElement, cv!: HTMLCanvasElement, press: Press, frame = 0, near = view() === "block" ? 1 : 0, up1 = 0, arrive = still || setting() !== "cover" || view() !== "sheet" ? 0 : performance.now(), last = 0, began = -1e9, spin: { from: number; to: number; t: number } | undefined, hold: { x: number; y: number; by?: Slide; t: number; moved: boolean; pull: Look["pull"] } | undefined, pinch: { apart: number; across: number } | undefined, settle: { by: Slide; from: number; to: number; t: number } | undefined; const [bad, setBad] = createSignal(""), [pulling, setPulling] = createSignal(false);
  // Once the label lies on the sheet, a drawn hand pulls a row out and back, to say that the sheet moves. It stops when you touch anything, and it does not come back after you have pulled the sheet yourself.
  let hint = 0; const [palm, setPalm] = createSignal<{ x: number; y: number; o: number; shut: boolean }>(), shy = () => kept("pulled", false) || view() !== "sheet" || setting() !== "cover" || away(), calm = () => { if (hint || palm()) { hint = 0; setPalm(undefined); wake(); } }, home = () => { const { W, H } = win(); return W > 760 ? [W * 0.68, H * 0.4] : [W / 2 - 30, H * (phone() ? 0.36 : 0.1)]; };
  const HINT = 2600, reach = (u: number) => (u < 0.18 ? 0 : u < 0.45 ? soft((u - 0.18) / 0.27) : u < 0.55 ? 1 : u < 0.85 ? 1 - soft((u - 0.55) / 0.3) : 0);
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
  function tick(t: number) {
    frame = 0; const dt = Math.min(50, t - last), slide = (v: number, to: number, ms: number) => (still ? to : v < to ? Math.min(to, v + dt / ms) : Math.max(to, v - dt / ms)), to = view() === "block" ? 1 : 0; near = slide(near, to, 520); up1 = slide(up1, lifted() ? 1 : 0, 140); const aim: [() => number, (v: number) => void, number, number][] = [[bord, setBord, setting() === "border" ? 1 : 0, 700], [gone, setGone, away() ? 1 : 0, 380]]; let shifts = false; for (const [v, put, to, ms] of aim) if (v() !== to) { put(slide(v(), to, ms)); shifts = true; }
    const moving = look.lay === "ripple" || look.lay === "wheel"; if (moving && !still) clock += Math.min(0.05, (t - last) / 1000); last = t;
    if (spin) { const u = still ? 1 : Math.min(1, (t - spin.t) / 420); setLook("turn", (spin.from + (spin.to - spin.from) * ease(u)) % 360); if (u === 1) spin = undefined; }
    const n = look.inks.length, each = 520, gap = 300, pulled = look.inks.map((_, i) => (still || !i ? 1 : ease(Math.max(0, Math.min(1, (t - began - (i - 1) * gap) / each))))), busy = t - began < (n - 2) * gap + each && !still, { W, H } = win();
    if (settle) { const c = settle, u = still ? 1 : Math.min(1, (t - c.t) / 180); setLook("pull", pullOf(plate(), look, c.by, c.from + (c.to - c.from) * ease(u))); if (u === 1) settle = undefined; }
    // The label is laid on the sheet from the left when you arrive, which also says that it can be moved.
    const S = set(), land = arrive ? ease(Math.min(1, (t - arrive) / 900)) : 1; if (land === 1) { if (arrive && !shy()) hint = t + 350; arrive = 0; } const box = S.label && land < 1 ? { ...S.label, x: S.label.x * land - S.label.w * (1 - land) * 1.1 } : S.label; if (box && land < 1) cv.parentElement!.style.setProperty("--land", `${box.x - S.label!.x}px`); else cv.parentElement!.style.removeProperty("--land");
    let on: typeof look = look; if (hint && t >= hint) { const u = (t - hint) / HINT, [x, y] = home(), px = reach(u) * Math.min(150, W * 0.2); if (u >= 1 || shy()) { hint = 0; setPalm(undefined); } else { const k = scaleOf(plate(), look, W, H), by = take(plate(), look, "x", [(x - W / 2) / k, (y - H / 2) / k]); on = { ...look, pull: pullOf(plate(), look, by, slid(by, px / k)) }; setPalm({ x: x + px, y, o: Math.min(1, u / 0.1, (1 - u) / 0.1), shut: u > 0.13 && u < 0.88 }); } }
    const p = moved(), e = near < 0.5 ? 4 * near ** 3 : 1 - (2 - 2 * near) ** 3 / 2, B = near ? bench(source(), W, H) : undefined, L = B ? { ...look, lay: "flat" as const, across: Math.exp(Math.log(look.across) * (1 - e) + Math.log(Math.min(W, H * 1.15) / (B.k * p.w)) * e) } : on, pan: [number, number] = B ? [B.pan[0] * e, B.pan[1] * e] : [0, 0];
    press.print(p, L, { W, H, dpr: Math.min(2, devicePixelRatio), at, time: clock, pulled, ...S, label: box, pan, lift: S.label ? (0.25 + 0.75 * up1) * (1 - soft(bord())) : 0 }, spin || settle || hint || pinch || hold?.moved ? 1024 : cutting() || upTo() !== undefined || (near > 0 && near < 1) ? 1024 : 0);
    if ((busy || shifts || hint || spin || settle || arrive || near !== to || up1 !== (lifted() ? 1 : 0) || (moving && !still)) && (view() === "sheet" || view() === "block")) wake();
  }
  onMount(() => {
    try { press = new Press(cv); } catch (e) { return void setBad((e as Error).message); }
    createEffect(on(run, () => { began = performance.now(); wake(); }));
    createEffect(() => { void [look.step, look.turn, look.pull, look.across, look.lay, look.reg, look.wear, look.cut, look.inks.join(), set(), setting(), away(), view(), moved(), lifted()]; wake(); });
    createEffect(() => keep("spot", spot()));
    // The sheet is measured, because on a phone the height of the window and 100vh differ while the browser shows its bars.
    const size = () => { setWin({ W: page.clientWidth, H: page.clientHeight }); wake(); }, sized = new ResizeObserver(size); sized.observe(page);
    const key = (e: KeyboardEvent) => {
      if (undoKey(e)) return; if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("[role=slider],input")) return; const k = e.key;
      const v = ({ b: "book", i: "inks", c: "block", l: "layers", o: "original", k: "keep" } as Record<string, View>)[k]; if (v === "original" && !source().traced) return; if (v) return void setView(view() === v ? "sheet" : v);
      if (k === "Escape" && view() !== "sheet") return void setView("sheet"); if (!["sheet", "block", "original"].includes(view())) return;
      if (k === "ArrowRight") go(1); else if (k === "ArrowLeft") go(-1); else if (view() === "original") return; else if (k === " ") { if ((e.target as HTMLElement).closest?.("button,a")) return; e.preventDefault(); reink(); } else if (k === "h") setAway(!away());
    };
    if (still && !shy()) { const [x, y] = home(); setPalm({ x, y, o: 1, shut: false }); const n = setTimeout(calm, 4000); onCleanup(() => clearTimeout(n)); }
    for (const n of ["pointerdown", "wheel", "keydown"]) { addEventListener(n, calm, true); onCleanup(() => removeEventListener(n, calm, true)); }
    onHand(() => { if (spin) setLook("turn", spin.to % 360); if (settle) setLook("pull", pullOf(plate(), look, settle.by, settle.to)); spin = settle = undefined; });
    addEventListener("keydown", key); onCleanup(() => { sized.disconnect(); removeEventListener("keydown", key); cancelAnimationFrame(frame); });
  });
  // Pull the sheet: the row under your hand goes with it and the middle row stays, so the rows slide out of step. Up and down does the same to the columns.
  // Two fingers change the size. What the first finger pulled before the second came down goes back.
  const fingers = new Map<number, [number, number]>(), apart = () => { const [a, b] = [...fingers.values()]; return Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])); }, scaled = (v: number) => setLook("across", Math.max(0.6, Math.min(30, v)));
  const down = (e: PointerEvent) => {
    if (e.button) return; cv.setPointerCapture(e.pointerId); if (view() === "block") return cutDown(e.clientX, e.clientY, win().W, win().H); settle = undefined; fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) { if (hold?.moved) setLook("pull", hold.pull); hold = undefined; setPulling(false); pinch = { apart: apart(), across: look.across }; } else if (fingers.size === 1) hold = { x: e.clientX, y: e.clientY, t: 0, moved: false, pull: [...look.pull] };
  };
  const move = (e: PointerEvent) => {
    if (view() === "block") { if (cutting()) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) cutMove(q.clientX, q.clientY, win().W, win().H); else if (e.pointerType === "mouse") point(e.clientX, e.clientY, win().W, win().H); return; } if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]); if (pinch) { if (fingers.size > 1) scaled(pinch.across * pinch.apart / apart()); return; } at = [e.clientX, e.clientY]; if (look.lay === "dome") wake(); if (!hold) return; const dx = e.clientX - hold.x, dy = e.clientY - hold.y; if (!hold.by && Math.hypot(dx, dy) < 5) return;
    const { W, H } = win(), k = scaleOf(plate(), look, W, H); if (!hold.by) { hold.by = take(plate(), look, look.lay === "wheel" || Math.abs(dx) >= Math.abs(dy) ? "x" : "y", [(hold.x - W / 2) / k, (hold.y - H / 2) / k]); hold.moved = true; setPulling(true); keep("pulled", true); }
    hold.t = slid(hold.by, (hold.by.axis === "x" ? dx : dy) / k); setLook("pull", pullOf(plate(), look, hold.by, hold.t));
  };
  const up = (e: PointerEvent) => {
    cutUp(); fingers.delete(e.pointerId); if (pinch) { if (fingers.size < 2) pinch = undefined; return wake(); }
    if (!hold) return; const h = hold; hold = undefined; setPulling(false);
    if (!h.moved) { const to = Math.round((look.turn + 90) / 90) * 90; spin = { from: look.turn, to, t: performance.now() }; wake(); return; }
    const to = rest(h.by!, h.t); if (to !== h.t) settle = { by: h.by!, from: h.t, to, t: performance.now() }; wake();
  };
  return <div class="page" ref={page}>
    <canvas ref={cv} class="sheet" classList={{ pulling: pulling(), cutting: view() === "block", moving: view() === "block" && tool() === "move", on: !!over() }} aria-label={`${plate().name}, printed over the whole page. Drag to pull the rows, scroll to change the size, click to turn the block.`}
      onPointerDown={down} onPointerMove={move} onPointerLeave={() => setOver(undefined)} onPointerUp={up} onPointerCancel={(e) => { cutUp(); fingers.delete(e.pointerId); pinch = undefined; hold = undefined; setPulling(false); }} onWheel={(e) => { e.preventDefault(); if (view() === "block") return cutWheel(e.deltaY, e.shiftKey || e.altKey); scaled(look.across * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))); }} />
    <Show when={palm()}>{(h) => <svg class="palm" viewBox="-60 -30 120 60" style={{ left: `${h().x}px`, top: `${h().y}px`, opacity: h().o }} aria-hidden="true"><For each={["way under", "way"]}>{(c) => <path class={c} d="M-38 -9L-48 0L-38 9M38 -9L48 0L38 9" />}</For><path d={h().shut ? "M-17 0C-18 -8 -10 -10 -8 -5C-8 -13 0 -13 1 -7C2 -13 9 -12 9 -6C11 -11 17 -9 17 -3C17 6 16 12 11 19H-6C-10 14 -16 8 -17 0z" : "M-10 2V-16C-10 -21 -3 -21 -3 -16V-20C-3 -25 4 -25 4 -20V-17C4 -22 11 -22 11 -17V-11C11 -15 17 -15 17 -11V4C17 11 15 16 12 22H-5C-10 16 -15 10 -19 4C-21 0 -16 -4 -13 -1z"} /><path class="crease" d={h().shut ? "M-8 -5V1M1 -7V0M9 -6V1" : "M-3 -16V-1M4 -18V-1M11 -13V0"} /></svg>}</Show>
    <Show when={!bad()} fallback={<p class="bad">{bad()}</p>}><Show when={view() !== "block"} fallback={<Block W={win().W} H={win().H} />}><Show when={set().label}>{(b) => <Label box={b()} />}</Show><Show when={away()}><button class="tab" onClick={() => setAway(false)}><For each={look.inks.slice(1)}>{(c) => <i style={{ background: c }} />}</For>show the controls</button></Show><Show when={phone() && !away()}><Dock /></Show></Show></Show>
  </div>;
}
