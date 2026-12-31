import { batch, createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";
import { DABS, Line, log, of, pick } from "./Line.tsx";
import type { Plate } from "./plate.ts";
import { PARTS } from "./parts.ts";
import { Shelf } from "./Shelf.tsx";
import { at, copies, extent, grid, inv, CARD, legible, pathOf, reads, type Box } from "./press.ts";
import { blob, brush, ell, fill, mul, put, type M, type Mark } from "./shapes.ts";
import { addInk, blank, changed, cutOf, dropInk, FULL, go, live, look, paint, plate, recut, setLive, setUpTo, setView, source, spare, undo, undoKey, undos, upTo } from "./state.ts";

// The block on the bench. You cut in any copy of it, and every copy changes, because there is only one block.
type Tool = "brush" | "shape" | "move";
const TOOLS: [Tool, string][] = [["brush", "brush"], ["shape", "shape"], ["move", "move"]], ROUND: [number, string][] = [[1, "once"], [-1, "and mirrored"], [3, "three around"], [4, "four around"], [5, "five around"], [6, "six around"], [8, "eight around"], [12, "twelve around"]], WIDE = log(0.008, 0.3);
export const [tool, setTool] = createSignal<Tool>("brush");
const [ink, setInk] = createSignal(1), [round, setRound] = createSignal(1), [wide, setWide] = createSignal(0.05), [held, setHeld] = createSignal<number>();
/** The piece under the pointer. `copy` leads from the block in the middle to the copy that you took hold of, so the frame stays under your hand. */
export const [over, setOver] = createSignal<{ i: number; copy: M }>(); const [copy, setCopy] = createSignal<M>([1, 0, 0, 1, 0, 0]);
const theInk = () => Math.min(ink(), look.inks.length - 1);

/** Where the block lies on the screen: its scale, how far the sheet moves to show it, and the matrix from the block to the window. */
export type Bench = { k: number; pan: [number, number]; to: M; card: Box };
export function bench(p: Plate, W: number, H: number): Bench {
  const slim = W < 760, card = slim ? { x: 14, y: H - 542, w: W - 28, h: 528 } : { x: 34, y: Math.max(14, (H - 540) / 2), w: 376, h: Math.min(540, H - 28) }, area = slim ? { x: 0, y: 0, w: W, h: card.y } : { x: card.x + card.w, y: 0, w: W - card.x - card.w, h: H };
  const k = Math.min((area.h * 0.6) / p.h, (area.w * 0.6) / p.w), m = grid(p, look).subs[0], c = at(m, p.w / 2, p.h / 2), pan: [number, number] = [area.x + area.w / 2 - W / 2 - k * c[0], area.y + area.h / 2 - H / 2 - k * c[1]];
  return { k, pan, to: mul([k, 0, 0, k, W / 2 + pan[0], H / 2 + pan[1]], m), card };
}
/** The copy of the block under a place in the window. New pieces and strokes land in it. */
function under(p: Plate, b: Bench, W: number, H: number, x: number, y: number): M {
  const s: M = [b.k, 0, 0, b.k, W / 2 + b.pan[0], H / 2 + b.pan[1]], [qx, qy] = at(inv(s), x, y); let best = b.to, d = Infinity;
  for (const m of copies(p, grid(p, look), { x: qx, y: qy, w: 0, h: 0 })) { const [u, v] = at(inv(m), qx, qy), e = Math.max(Math.abs(u / p.w - 0.5), Math.abs(v / p.h - 0.5)); if (e < d - 1e-6) { d = e; best = mul(s, m); } }
  return best;
}
/** The piece under a place in the window, or the nearest within a finger's width, and the copy of the block that it lies in. A piece can hang over the edge of its block. */
function find(p: Plate, b: Bench, W: number, H: number, x: number, y: number): { i: number; to: M } | undefined {
  const s: M = [b.k, 0, 0, b.k, W / 2 + b.pan[0], H / 2 + b.pan[1]], [qx, qy] = at(inv(s), x, y), r = 14 / b.k, all = copies(p, grid(p, look), { x: qx - r, y: qy - r, w: 2 * r, h: 2 * r }).map((m) => ({ to: mul(s, m), back: inv(m) }));
  for (const d of [0, 5, 9, 14]) for (let i = p.marks.length - 1; i >= 0; i--) for (const { to, back } of all) for (let a = 0; a < (d ? 8 : 1); a++) if (hit(p.marks[i], ...at(back, qx + (d / b.k) * Math.cos((a * Math.PI) / 4), qy + (d / b.k) * Math.sin((a * Math.PI) / 4)))) return { i, to };
}
const test = document.createElement("canvas").getContext("2d")!;
const hit = (k: Mark, x: number, y: number) => { const [u, v] = k.m ? at(inv(k.m), x, y) : [x, y]; if (!k.w) return test.isPointInPath(pathOf(k.d), u, v); test.lineWidth = k.w; test.lineCap = "round"; return test.isPointInStroke(pathOf(k.d), u, v); };

// A piece is what you put down in one go. Its copies around the block know their places, so what you do to one happens to all.
const I: M = [1, 0, 0, 1, 0, 0], shiftBy = (x: number, y: number): M => [1, 0, 0, 1, x, y], about = (x: number, y: number, deg: number, k = 1): M => { const a = (deg * Math.PI) / 180, c = k * Math.cos(a), s = k * Math.sin(a); return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y]; };
const places = (p: Plate): M[] => { const n = round(); return n === -1 ? [I, [-1, 0, 0, 1, p.w, 0]] : Array.from({ length: n }, (_, k) => about(p.w / 2, p.h / 2, (360 * k) / n)); };
const around = (ms: Mark[], p: Plate, g: number): Mark[] => places(p).flatMap((s) => ms.map((k) => ({ ...k, m: mul(s, k.m ?? I), g, s })));
const nextG = (ms: Mark[]) => ms.reduce((a, k) => Math.max(a, k.g ?? 0), 0) + 1, alike = (a?: M, b?: M) => String(a) === String(b);
const piece = (ms: Mark[], i: number) => (ms[i].g === undefined ? [ms[i]] : ms.filter((k) => k.g === ms[i].g && alike(k.s, ms[i].s)));
const mates = (ms: Mark[], i: number) => (k: Mark, j: number) => j === i || (k.g !== undefined && k.g === ms[i].g);
function bend(ms: Mark[], i: number, t: M): Mark[] { const h = ms[i], mine = mates(ms, i), own = h.s ? mul(inv(h.s), mul(t, h.s)) : t; return ms.map((k, j) => (mine(k, j) ? { ...k, m: mul(k.s ? mul(k.s, mul(own, inv(k.s))) : t, k.m ?? I) } : k)); }
const [bent, setBent] = createSignal<M>();
/** The block with the piece in your hand moved, sized or turned, for the press. */
export const moved = createMemo(() => { const t = bent(), i = held(), p = plate(); return t && i !== undefined && p.marks[i] ? { ...p, marks: bend(p.marks, i, t) } : p; });
const settle = () => { clearTimeout(later); later = 0; const t = bent(), i = held(); if (t && i !== undefined) batch(() => { setBent(undefined); recut(bend(cutOf(source()).marks, i, t)); }); };
const now = (t: M) => { settle(); setBent(t); settle(); };
/** Takes a piece in hand, and shows how often it goes around. */
function grab(i: number | undefined, c: M = I) { batch(() => { setOver(undefined); setCopy(c); setHeld(i); if (i === undefined) return; const ms = cutOf(source()).marks, all = ms.filter(mates(ms, i)), s = [...new Set(all.map((k) => String(k.s)))]; setRound(s.length === 2 ? -1 : s.length); setInk(ms[i].i); }); }
/** A piece in its own upright box, so the frame turns with it. */
const boxOf = (i: number | undefined) => { const ms = cutOf(source()).marks; if (i === undefined || !ms[i]) return; const l = piece(ms, i), base = l[0].m ?? I, b = extent(l.map((k) => ({ ...k, m: mul(inv(base), k.m ?? I) }))); return { base, b, name: ms[i].part }; }, frame = createMemo(() => boxOf(held())), near = createMemo(() => boxOf(over()?.i));
const middle = (): [number, number] => { const f = frame()!; return at(f.base, f.b.x + f.b.w / 2, f.b.y + f.b.h / 2); };

let hand: { m: M; pts: number[]; from: [number, number]; how: "cut" | "move" | "size" | "turn" } | undefined, later = 0;
export const cutting = () => !!hand;
export function down(x: number, y: number, W: number, H: number) {
  settle(); halt(); const p = cutOf(source()), b = bench(p, W, H);
  if (tool() !== "move") { const m = inv(under(p, b, W, H, x, y)), q = at(m, x, y); grab(undefined); hand = { m, pts: [...q], from: q, how: "cut" }; return move(x, y, W, H); }
  const f = find(p, b, W, H, x, y); if (!f) return grab(undefined); const m = inv(f.to); grab(f.i, mul(inv(b.to), f.to)); hand = { m, pts: [], from: at(m, x, y), how: "move" };
}
/** Shows which piece the pointer is on. */
export function point(x: number, y: number, W: number, H: number) { if (hand) return; const p = cutOf(source()), b = bench(p, W, H), f = tool() === "move" && upTo() === undefined ? find(p, b, W, H, x, y) : undefined, was = over(); if (f?.i !== was?.i || (f && was)) setOver(f && { i: f.i, copy: mul(inv(b.to), f.to) }); }
/** Takes a corner or the knob of the frame. */
function pull(e: PointerEvent, how: "size" | "turn", b: Bench) { e.stopPropagation(); settle(); (e.currentTarget as Element).setPointerCapture(e.pointerId); const m = inv(mul(b.to, copy())); hand = { m, pts: [], from: at(m, e.clientX, e.clientY), how }; }
export function move(x: number, y: number, W: number, H: number) {
  if (!hand) return; const p = source(), q = at(hand.m, x, y), n = hand.pts.length, f = hand.from;
  if (hand.how !== "cut") {
    if (held() === undefined) return; if (hand.how === "move") return void setBent(shiftBy(q[0] - f[0], q[1] - f[1])); const [cx, cy] = middle();
    if (hand.how === "size") return void setBent(about(cx, cy, 0, Math.max(0.05, Math.hypot(q[0] - cx, q[1] - cy) / Math.max(1e-3, Math.hypot(f[0] - cx, f[1] - cy)))));
    // The turn rests at every 15 degrees.
    const { base } = frame()!, was = (Math.atan2(base[1], base[0]) * 180) / Math.PI, by = ((Math.atan2(q[1] - cy, q[0] - cx) - Math.atan2(f[1] - cy, f[0] - cx)) * 180) / Math.PI, to = Math.round((was + by) / 15) * 15; return void setBent(about(cx, cy, Math.abs(to - was - by) < 2.5 ? to - was : by));
  }
  const near = 4 / bench(p, W, H).k; if (n > 2 && Math.hypot(q[0] - hand.pts[n - 2], q[1] - hand.pts[n - 1]) < near) return; if (Math.hypot(q[0] - hand.pts[n - 2], q[1] - hand.pts[n - 1]) > 1e-6) hand.pts.push(...q);
  const w = wide() * Math.min(p.w, p.h), pts = hand.pts, d = pts.length < 4 ? ell(pts[0], pts[1], w / 2) : tool() === "shape" ? (pts.length < 6 ? brush(pts, w * 0.3, w * 0.3) : blob(...pts)) : brush(pts, w * 0.3, w, w, w * 0.25);
  setLive(around([fill(theInk(), d)], p, nextG(cutOf(p).marks)));
}
export function up() { if (!hand) return; const { how } = hand; hand = undefined; if (how !== "cut") settle(); else if (live().length) recut([...cutOf(source()).marks, ...live()]); }
/** Scroll sizes the piece in your hand. With shift it turns. */
export function wheel(d: number, turn: boolean) { if (held() === undefined || hand) return; const [cx, cy] = middle(), t = about(cx, cy, turn ? d * 0.15 : 0, turn ? 1 : Math.exp(-d * 0.0016)); setBent(bent() ? mul(t, bent()!) : t); clearTimeout(later); later = window.setTimeout(settle, 250); }

/** The inks of a ready piece: the one you hold, then the next ones. */
const inksOf = (ms: Mark[]) => { const a = theInk(), rest = look.inks.map((_, i) => i).filter((i) => i && i !== a), to = [0, a, rest[0] ?? 0, rest[1] ?? rest[0] ?? 0]; return ms.map((k) => ({ ...k, i: to[k.i] })); };
const large = (p: Plate) => (0.38 * Math.min(p.w, p.h)) / 100;
function lay(ms: Mark[], x: number, y: number) { const p = source(), k = large(p), on = cutOf(p).marks; settle(); halt(); batch(() => { recut([...on, ...around(ms.map((q) => ({ ...q, m: mul([k, 0, 0, k, x, y], q.m ?? I) })), p, nextG(on))]); setTool("move"); setCopy(I); setHeld(on.length); }); }
const drop = () => { const i = held(); if (i === undefined) return; settle(); const ms = cutOf(source()).marks, mine = mates(ms, i); batch(() => { setHeld(undefined); recut(ms.filter((k, j) => !mine(k, j))); }); };
const twin = () => { const i = held(); if (i === undefined) return; settle(); const p = source(), ms = cutOf(p).marks, d = 0.09 * Math.min(p.w, p.h); batch(() => { recut([...ms, ...around(put(piece(ms, i), d, d), p, nextG(ms))]); setHeld(ms.length); }); };
/** Sets how often marks go around. A piece in your hand is laid again that many times. */
function turnInto(n: number) { settle(); const i = held(); setRound(n); if (i === undefined) return; const p = source(), ms = cutOf(p).marks, mine = mates(ms, i), first = ms.findIndex(mine), before = ms.slice(0, first), l = piece(ms, i); batch(() => { recut([...before, ...around(l, p, ms[i].g ?? nextG(ms)), ...ms.slice(first).filter((k) => !mine(k, ms.indexOf(k)))]); setHeld(first + Math.max(0, l.indexOf(ms[i]))); }); }
/** Chooses an ink. In a piece, every part in the ink you touched takes the new one. */
function dip(n: number) { const i = held(); setInk(n); if (i === undefined) return; settle(); const ms = cutOf(source()).marks, mine = mates(ms, i), was = ms[i].i; if (was !== n) recut(ms.map((k, j) => (mine(k, j) && k.i === was ? { ...k, i: n } : k))); }

let playing = 0; const halt = () => { cancelAnimationFrame(playing); playing = 0; setUpTo(undefined); };
/** Cuts the block again from the start, one mark after another. */
function replay() { cancelAnimationFrame(playing); const n = cutOf(source()).marks.length, long = Math.min(6000, 1200 + n * 45); let t0 = 0; const f = (t: number) => { t0 ||= t; const u = (t - t0) / long; if (u >= 1) return halt(); setUpTo(Math.ceil(u * n)); playing = requestAnimationFrame(f); }; setHeld(undefined); setUpTo(0); playing = requestAnimationFrame(f); }

// In the tray a pale ink is deepened a little, because the tray is always cream.
const Picture = (q: { marks: Mark[]; tray?: boolean }) => { const tone = (i: number) => (q.tray && i ? legible(look.inks[i], CARD, 1.5) : look.inks[i]); return <For each={inksOf(q.marks)}>{(k) => <path d={k.d} transform={k.m && `matrix(${k.m.join(" ")})`} fill={k.w ? "none" : tone(k.i)} stroke={k.w ? tone(k.i) : "none"} stroke-width={k.w} stroke-linecap="round" />}</For>; };
export function Block(q: { W: number; H: number }) {
  const b = createMemo(() => bench(source(), q.W, q.H)), p = source, count = () => cutOf(p()).marks.length, [well, setWell] = createSignal<number | "new">(), [carry, setCarry] = createSignal<{ marks: Mark[]; x: number; y: number }>(); let picked: { x: number; y: number } | undefined, carried = false;
  onMount(() => {
    // This hears a key before the sheet does, because the arrows turn the page there.
    const key = (e: KeyboardEvent) => {
      const own = () => { e.preventDefault(); e.stopImmediatePropagation(); }, i = held(), line = (e.target as HTMLElement).closest?.(".line");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { settle(); setHeld(undefined); setOver(undefined); e.stopImmediatePropagation(); return void undoKey(e); } if (e.metaKey || e.ctrlKey) return;
      if (e.key === "Escape" && (well() !== undefined || i !== undefined)) { own(); return well() !== undefined ? void setWell(undefined) : grab(undefined); }
      if (i === undefined) return; const [cx, cy] = middle(), n = (e.shiftKey ? 0.05 : 0.01) * p().w, to: Record<string, M> = { "[": about(cx, cy, -15), "]": about(cx, cy, 15), "-": about(cx, cy, 0, 1 / 1.1), "=": about(cx, cy, 0, 1.1), "+": about(cx, cy, 0, 1.1), ...(line ? {} : { ArrowLeft: shiftBy(-n, 0), ArrowRight: shiftBy(n, 0), ArrowUp: shiftBy(0, -n), ArrowDown: shiftBy(0, n) }) };
      if (to[e.key]) { own(); now(to[e.key]); } else if (e.key === "Backspace" || e.key === "Delete") { own(); drop(); } else if (e.key === "d") { own(); twin(); }
    };
    addEventListener("keydown", key, true); onCleanup(() => { removeEventListener("keydown", key, true); settle(); halt(); setHeld(undefined); hand = undefined; setLive([]); });
  });
  let chose = false; // a tool that you picked stays, but a bare block has nothing to move
  createEffect(on(source, () => batch(() => { setBent(undefined); setHeld(undefined); setOver(undefined); setWell(undefined); if (!count()) setTool("brush"); else if (!chose) setTool("move"); })));
  const rim = () => { const m = b().to; return `M${[[0, 0], [p().w, 0], [p().w, p().h], [0, p().h]].map(([x, y]) => at(m, x, y).map((v) => v.toFixed(1)).join(" ")).join("L")}z`; };
  const box = (f = frame(), on = mul(copy(), bent() ?? I)) => { if (!f || upTo() !== undefined) return; const m = mul(b().to, mul(on, f.base)), k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), pad = (v: number) => 7 / k + Math.max(0, 22 / k - v) / 2, px = pad(f.b.w), py = pad(f.b.h), c = [[-px, -py], [f.b.w + px, -py], [f.b.w + px, f.b.h + py], [-px, f.b.h + py]].map(([x, y]) => at(m, f.b.x + x, f.b.y + y)), top = [(c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2], mid = [(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2], d = Math.hypot(top[0] - mid[0], top[1] - mid[1]) || 1; const low = c.reduce((a, q) => (q[1] > a[1] ? q : a))[1]; return { c, top, name: f.name, low: [mid[0], low], knob: [top[0] + ((top[0] - mid[0]) / d) * 26, top[1] + ((top[1] - mid[1]) / d) * 26] }; };
  /** The name of the piece under the pointer, or of the one in your hand. */
  const tag = () => { const f = (over() && box(near(), over()!.copy)) || box(); return f?.name ? f : undefined; };
  const grip = { onPointerMove: (e: PointerEvent) => move(e.clientX, e.clientY, q.W, q.H), onPointerUp: up, onPointerCancel: up };
  const inCard = (x: number, y: number) => { const c = b().card; return x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h; };
  const named = (t: { name: string; marks: Mark[] }) => t.marks.map((k) => ({ ...k, part: t.name[0].toUpperCase() + t.name.slice(1) }));
  const centre = (ms: Mark[]) => lay(ms, p().w / 2, p().h / 2);
  return <>
    <svg class="rim" width={q.W} height={q.H}><path class="veil" fill-rule="evenodd" d={`M0 0H${q.W}V${q.H}H0z${rim()}M${b().card.x} ${b().card.y}h${b().card.w}v${b().card.h}h${-b().card.w}z`} /><path class="edge" d={rim()} /><Show when={round() !== 1}><path class="axis" d={(() => { const m = b().to, n = round(), [x, y] = [p().w / 2, p().h / 2], r = Math.min(x, y); return n === -1 ? `M${at(m, x, 0)}L${at(m, x, p().h)}` : Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * Math.PI; return `M${at(m, x, y)}L${at(m, x + r * Math.sin(a), y - r * Math.cos(a))}`; }).join(""); })()} /></Show>
      <Show when={over() && !(over()!.i === held() || (held() !== undefined && mates(cutOf(p()).marks, held()!)(cutOf(p()).marks[over()!.i], over()!.i) && String(over()!.copy) === String(copy()))) && box(near(), over()!.copy)}>{(f) => <path class="frame near" d={`M${f().c.map((c) => c.join(" ")).join("L")}z`} />}</Show>
      <Show when={box()}>{(f) => <><path class="frame" d={`M${f().c.map((c) => c.join(" ")).join("L")}zM${f().top.join(" ")}L${f().knob.join(" ")}`} /><For each={[0, 1, 2, 3]}>{(i) => <g class={`grip size${i % 2}`} onPointerDown={(e) => pull(e, "size", b())} {...grip}><circle cx={f().c[i][0]} cy={f().c[i][1]} r="14" /><circle cx={f().c[i][0]} cy={f().c[i][1]} r="5" /></g>}</For><g class="grip spin" onPointerDown={(e) => pull(e, "turn", b())} {...grip}><circle cx={f().knob[0]} cy={f().knob[1]} r="15" /><circle cx={f().knob[0]} cy={f().knob[1]} r="6" /></g></>}</Show></svg>
    <Show when={tag()}>{(f) => <i class="tag" style={{ left: `${f().low[0]}px`, top: `${f().low[1] + 6}px` }}>{f().name}</i>}</Show>
    <div class="label" style={{ left: `${b().card.x}px`, top: `${b().card.y}px`, width: `${b().card.w}px`, height: `${b().card.h}px` }}><div class="type bench">
      <h1 classList={{ long: true }}>{p().name}</h1><p class="by">{count() ? p().by : "Drag a piece onto the block, or cut your own"}</p>
      <div class="work">
        <div class="lines">
          <Line name="tool" {...pick(TOOLS, tool())} to={(v) => { settle(); setHeld(undefined); setOver(undefined); chose = true; setTool(of(TOOLS, v)); }} />
          <Line name="width" at={WIDE.at(wide())} says={wide() < 0.02 ? "a hair" : wide() < 0.05 ? "a stem" : wide() < 0.11 ? "a leaf" : "a thumb"} to={(v) => setWide(WIDE.of(v))} />
          <Line name="repeated" {...pick(ROUND, round())} to={(v) => { const n = of(ROUND, v); if (n !== round()) turnInto(n); }} />
          <Line name="so far" at={count() ? (upTo() ?? count()) / count() : 1} says={`${upTo() ?? count()} of ${count()} cuts`} to={(v) => { cancelAnimationFrame(playing); const n = Math.round(v * count()); setHeld(undefined); setUpTo(n >= count() ? undefined : n); }} />
        </div>
        <div class="parts"><For each={PARTS}>{(t) => <button aria-label={`Put a ${t.name} on the block`} onClick={() => { if (!carried) centre(inksOf(named(t))); carried = false; }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); picked = { x: e.clientX, y: e.clientY }; carried = false; }} onPointerMove={(e) => { if (!picked || (!carried && Math.hypot(e.clientX - picked.x, e.clientY - picked.y) < 5)) return; carried = true; setCarry({ marks: named(t), x: e.clientX, y: e.clientY }); }}
          onPointerUp={(e) => { const c = carry(); picked = undefined; setCarry(undefined); if (c && !inCard(e.clientX, e.clientY)) { const pl = cutOf(p()); lay(inksOf(c.marks), ...at(inv(under(pl, b(), q.W, q.H, e.clientX, e.clientY)), e.clientX, e.clientY)); } }} onPointerCancel={() => { picked = undefined; setCarry(undefined); }}><svg viewBox="-54 -54 108 108"><Picture marks={t.marks} tray /></svg></button>}</For></div>
        <Show when={well() !== undefined}><Shelf now={well() === "new" ? undefined : look.inks[well() as number]} to={(c) => { if (well() === "new") { addInk(c); const n = look.inks.length - 1; setWell(n); dip(n); } else paint(well() as number, c); }} out={well() !== "new" && spare(well() as number) ? () => { dropInk(well() as number); setWell(undefined); } : undefined} /></Show>
      </div>
      <div class="dabs"><For each={look.inks.map((_, i) => i)}>{(i) => <button aria-label={`${i ? `Ink ${i}` : "Bare paper"}. Press again to change it`} aria-pressed={theInk() === i} classList={{ bare: !i || reads(look.inks[i], CARD) < 1.6 }} style={{ color: look.inks[i] }} onClick={() => { if (well() !== undefined) setWell(well() === i ? undefined : i); else if (theInk() === i) setWell(i); else dip(i); }}><svg viewBox="0 0 37 37"><path d={DABS[i % 3]} /></svg></button>}</For><button class="more" aria-label="Add an ink" aria-expanded={well() === "new"} disabled={look.inks.length >= FULL} onClick={() => setWell(well() === "new" ? undefined : "new")}><svg viewBox="0 0 37 37"><path stroke-dasharray="3 3" d={DABS[0]} /><path d="M18.5 11V26M11 18.500H26" /></svg></button></div>
      <div class="foot"><button class="word" onClick={replay}>watch it being cut</button><button class="word" onClick={() => { halt(); blank(); }}>a bare block</button></div>
      <div class="foot"><button class="word" disabled={!undos()} onClick={() => { setHeld(undefined); undo(); }}>undo</button><button class="word" disabled={held() === undefined} onClick={twin}>copy</button><button class="word" disabled={held() === undefined} onClick={drop}>remove</button><button class="word" disabled={!changed()} onClick={() => { setHeld(undefined); recut(undefined); }}>as it was</button></div>
      <div class="foot"><button class="word turn" aria-label="Plate before" onClick={() => go(-1)}>‹</button><button class="word num" onClick={() => setView("sheet")}>back to the sheet</button><button class="word turn" aria-label="Next plate" onClick={() => go(1)}>›</button></div>
    </div></div>
    <Show when={carry()}>{(c) => <svg class="carry" viewBox="-54 -54 108 108" style={{ left: `${c().x}px`, top: `${c().y}px`, width: `${108 * large(p()) * b().k}px` }}><Picture marks={c().marks} /></svg>}</Show>
  </>;
}
