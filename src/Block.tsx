import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";
import { DABS, Line, log, of, pick } from "./Line.tsx";
import type { Plate } from "./plate.ts";
import { at, copies, grid, inv, light, pathOf, type Box } from "./press.ts";
import { blob, brush, ell, fill, mul, put, spin, type M, type Mark } from "./shapes.ts";
import { blank, changed, cutOf, go, live, look, plate, recut, setLive, setUpTo, setView, source, undo, undos, upTo } from "./state.ts";

// The block on the bench. You cut in any copy of it, and every copy changes, because there is only one block.
type Tool = "brush" | "shape" | "move";
const TOOLS: [Tool, string][] = [["brush", "with a brush"], ["shape", "whole shapes"], ["move", "by moving pieces"]], ROUND: [number, string][] = [[1, "once"], [-1, "and mirrored"], [3, "three around"], [4, "four around"], [5, "five around"], [6, "six around"], [8, "eight around"], [12, "twelve around"]], WIDE = log(0.008, 0.3);
export const [tool, setTool] = createSignal<Tool>("brush");
const [ink, setInk] = createSignal(1), [round, setRound] = createSignal(1), [wide, setWide] = createSignal(0.05), [held, setHeld] = createSignal<number>();
const theInk = () => Math.min(ink(), look.inks.length - 1);

/** Where the block lies on the screen: its scale, how far the sheet moves to show it, and the matrix from the block to the window. */
export type Bench = { k: number; pan: [number, number]; to: M; card: Box };
export function bench(p: Plate, W: number, H: number): Bench {
  const slim = W < 760, card = slim ? { x: 14, y: H - 392, w: W - 28, h: 378 } : { x: 34, y: Math.max(14, (H - 430) / 2), w: 376, h: Math.min(430, H - 28) }, area = slim ? { x: 0, y: 0, w: W, h: card.y } : { x: card.x + card.w, y: 0, w: W - card.x - card.w, h: H };
  const k = Math.min((area.h * 0.6) / p.h, (area.w * 0.6) / p.w), m = grid(p, look).subs[0], c = at(m, p.w / 2, p.h / 2), pan: [number, number] = [area.x + area.w / 2 - W / 2 - k * c[0], area.y + area.h / 2 - H / 2 - k * c[1]];
  return { k, pan, to: mul([k, 0, 0, k, W / 2 + pan[0], H / 2 + pan[1]], m), card };
}
/** The copy of the block under a place in the window. */
function under(p: Plate, b: Bench, W: number, H: number, x: number, y: number): M {
  const s: M = [b.k, 0, 0, b.k, W / 2 + b.pan[0], H / 2 + b.pan[1]], [qx, qy] = at(inv(s), x, y); let best = b.to, d = Infinity;
  for (const m of copies(p, grid(p, look), { x: qx, y: qy, w: 0, h: 0 })) { const [u, v] = at(inv(m), qx, qy), e = Math.max(Math.abs(u / p.w - 0.5), Math.abs(v / p.h - 0.5)); if (e < d - 1e-6) { d = e; best = mul(s, m); } }
  return best;
}
const test = document.createElement("canvas").getContext("2d")!;
const hit = (k: Mark, x: number, y: number) => { const [u, v] = k.m ? at(inv(k.m), x, y) : [x, y]; if (!k.w) return test.isPointInPath(pathOf(k.d), u, v); test.lineWidth = k.w; test.lineCap = "round"; return test.isPointInStroke(pathOf(k.d), u, v); };
const around = (k: Mark, p: Plate): Mark[] => { const x = p.w / 2, y = p.h / 2, n = round(); if (n === 1) return [k]; if (n === -1) return [k, ...put([k], p.w, 0, 0, -1, 1)]; return spin(put([k], -x, -y), x, y, n); };
let hand: { m: M; pts: number[]; from: [number, number]; piece?: number; was?: Mark[] } | undefined;
export const cutting = () => !!hand;
export function down(x: number, y: number, W: number, H: number) {
  halt(); const p = cutOf(source()), m = inv(under(p, bench(p, W, H), W, H, x, y)), q = at(m, x, y); hand = { m, pts: [...q], from: q };
  if (tool() === "move") { let i = p.marks.length - 1; while (i >= 0 && !hit(p.marks[i], ...q)) i--; hand.piece = i; hand.was = p.marks; setHeld(i < 0 ? undefined : i); } else { setHeld(undefined); move(x, y, W, H); }
}
export function move(x: number, y: number, W: number, H: number) {
  if (!hand) return; const p = source(), q = at(hand.m, x, y), n = hand.pts.length;
  if (tool() === "move") { if (hand.piece! >= 0) { hand.pts = [...hand.from, ...q]; setShift([q[0] - hand.from[0], q[1] - hand.from[1]]); } return; }
  const near = (4 * p.w) / bench(p, W, H).k / p.w; if (n > 2 && Math.hypot(q[0] - hand.pts[n - 2], q[1] - hand.pts[n - 1]) < near) return; if (Math.hypot(q[0] - hand.pts[n - 2], q[1] - hand.pts[n - 1]) > 1e-6) hand.pts.push(...q);
  const w = wide() * Math.min(p.w, p.h), pts = hand.pts, d = pts.length < 4 ? ell(pts[0], pts[1], w / 2) : tool() === "shape" ? (pts.length < 6 ? brush(pts, w * 0.3, w * 0.3) : blob(...pts)) : brush(pts, w * 0.3, w, w, w * 0.25);
  setLive(around(fill(theInk(), d), p));
}
export function up() {
  if (!hand) return; const h = hand, p = cutOf(source()); hand = undefined;
  if (tool() !== "move") { if (live().length) recut([...p.marks, ...live()]); return; }
  const s = shift(); setShift(undefined); if (s && h.piece! >= 0) recut(p.marks.map((k, i) => (i === h.piece ? put([k], ...s)[0] : k)));
}
const [shift, setShift] = createSignal<[number, number]>(); export { shift };
/** The block with the piece in your hand moved along, for the press. */
export const moved = createMemo(() => { const s = shift(), i = held(), p = plate(); return s && i !== undefined ? { ...p, marks: p.marks.map((k, j) => (j === i ? put([k], ...s)[0] : k)) } : p; });
const drop = () => { const i = held(); if (i === undefined) return; setHeld(undefined); recut(cutOf(source()).marks.filter((_, j) => j !== i)); };

let playing = 0; const halt = () => { cancelAnimationFrame(playing); playing = 0; setUpTo(undefined); };
/** Cuts the block again from the start, one mark after another. */
function replay() { cancelAnimationFrame(playing); const n = cutOf(source()).marks.length, long = Math.min(6000, 1200 + n * 45); let t0 = 0; const f = (t: number) => { t0 ||= t; const u = (t - t0) / long; if (u >= 1) return halt(); setUpTo(Math.ceil(u * n)); playing = requestAnimationFrame(f); }; setHeld(undefined); setUpTo(0); playing = requestAnimationFrame(f); }

export function Block(q: { W: number; H: number }) {
  const b = createMemo(() => bench(source(), q.W, q.H)), p = source, count = () => cutOf(p()).marks.length;
  onMount(() => { const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === "z") { e.preventDefault(); undo(); setHeld(undefined); } else if (e.key === "Backspace" || e.key === "Delete") drop(); }; addEventListener("keydown", key); onCleanup(() => { removeEventListener("keydown", key); halt(); setHeld(undefined); hand = undefined; setLive([]); }); });
  createEffect(on([source, tool], () => setHeld(undefined), { defer: true }));
  const rim = () => { const m = b().to; return `M${[[0, 0], [p().w, 0], [p().w, p().h], [0, p().h]].map(([x, y]) => at(m, x, y).map((v) => v.toFixed(1)).join(" ")).join("L")}z`; };
  const piece = () => { const i = held(), k = i === undefined ? undefined : moved().marks[i]; return k && { d: k.d, m: mul(b().to, k.m ?? [1, 0, 0, 1, 0, 0]) }; };
  return <>
    <svg class="rim" width={q.W} height={q.H}><path class="veil" fill-rule="evenodd" d={`M0 0H${q.W}V${q.H}H0z${rim()}`} /><path class="edge" d={rim()} /><Show when={round() !== 1 && tool() !== "move"}><path class="axis" d={(() => { const m = b().to, n = round(), [x, y] = [p().w / 2, p().h / 2], r = Math.min(x, y); return n === -1 ? `M${at(m, x, 0)}L${at(m, x, p().h)}` : Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * Math.PI; return `M${at(m, x, y)}L${at(m, x + r * Math.sin(a), y - r * Math.cos(a))}`; }).join(""); })()} /></Show><Show when={piece()}>{(k) => <path class="held" d={k().d} transform={`matrix(${k().m.join(" ")})`} />}</Show></svg>
    <div class="label" style={{ left: `${b().card.x}px`, top: `${b().card.y}px`, width: `${b().card.w}px`, height: `${b().card.h}px` }}><div class="type bench">
      <h1 classList={{ long: true }}>{p().name}</h1><p class="by">There is one block. Cut it, and every copy changes.</p>
      <div class="lines">
        <Line name="cut" {...pick(TOOLS, tool())} to={(v) => setTool(of(TOOLS, v))} />
        <Line name="as wide" at={WIDE.at(wide())} says={wide() < 0.02 ? "as a hair" : wide() < 0.05 ? "as a stem" : wide() < 0.11 ? "as a leaf" : "as a thumb"} to={(v) => setWide(WIDE.of(v))} />
        <Line name="repeated" {...pick(ROUND, round())} to={(v) => setRound(of(ROUND, v))} />
        <Line name="so far" at={count() ? (upTo() ?? count()) / count() : 1} says={`${upTo() ?? count()} of ${count()} cuts`} to={(v) => { cancelAnimationFrame(playing); const n = Math.round(v * count()); setHeld(undefined); setUpTo(n >= count() ? undefined : n); }} />
      </div>
      <div class="dabs"><For each={look.inks.map((_, i) => i)}>{(i) => <button aria-label={i ? `Cut in ink ${i}` : "Cut down to the paper"} aria-pressed={theInk() === i} classList={{ bare: !i, pale: light(look.inks[i]) > 0.8 }} style={{ color: look.inks[i] }} onClick={() => setInk(i)}><svg viewBox="0 0 37 37"><path d={DABS[i % 3]} /></svg></button>}</For></div>
      <div class="foot"><button class="word" onClick={replay}>watch it being cut</button><button class="word" onClick={() => { halt(); blank(); }}>a bare block</button></div>
      <div class="foot"><button class="word" disabled={!undos()} onClick={() => { undo(); setHeld(undefined); }}>take back</button><button class="word" disabled={held() === undefined} onClick={drop}>remove</button><button class="word" disabled={!changed()} onClick={() => recut(undefined)}>as it was</button></div>
      <div class="foot"><button class="word turn" aria-label="Plate before" onClick={() => go(-1)}>‹</button><button class="word num" onClick={() => setView("sheet")}>back to the sheet</button><button class="word turn" aria-label="Next plate" onClick={() => go(1)}>›</button></div>
    </div></div>
  </>;
}
