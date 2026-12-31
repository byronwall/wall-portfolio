import { createEffect, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { DABS, Line } from "./Line.tsx";
import { CARD, Press, reads, table } from "./press.ts";
import { guides } from "./guides.ts";
import { keep, kept, look, plate, setView } from "./state.ts";

const W = 620, H = 780, NTH = ["the first ink", "the second", "the third", "the fourth", "the fifth", "the sixth"];
const [marks, setMarks] = createSignal(kept("marks", true));
/** The sheet with its inks lifted apart. Drag to walk around it, scroll to part or close it, click a sheet to take it away. */
export function Layers() {
  const p = plate(), inks = [...look.inks], bench = table(inks), cvs: HTMLCanvasElement[] = [], [gap, setGap] = createSignal(0), [turn, setTurn] = createSignal<[number, number]>([0, 0]), [off, setOff] = createSignal<number[]>([]), [slow, setSlow] = createSignal(true), [over, setOver] = createSignal<number>(), flat = { ...look, inks, lay: "flat" as const }, G = guides(p, flat, W, H), n = inks.length - 1;
  onMount(() => {
    const press = new Press(document.createElement("canvas")), D = 1.6, shot = { W, H, dpr: D, at: [W / 2, H / 2] as [number, number], time: 0 };
    // Each ink is printed alone in black on white, and then its darkness becomes how solid the film is.
    cvs.forEach((c, i) => { if (!i) return; press.print(p, { ...flat, inks: inks.map((_, k) => (k ? "#000000" : "#ffffff")) }, { ...shot, pulled: inks.map((_, k) => (k === i ? 1 : 0)) }); c.width = press.canvas.width; c.height = press.canvas.height; const x = c.getContext("2d")!; x.drawImage(press.canvas, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data, [r, g, b] = [1, 3, 5].map((q) => parseInt(inks[i].slice(q, q + 2), 16)); for (let k = 0; k < a.length; k += 4) { const v = 255 - a[k]; a[k] = r; a[k + 1] = g; a[k + 2] = b; a[k + 3] = Math.max(0, Math.min(255, (v - 22) * 1.14)); } x.putImageData(d, 0, 0); });
    press.free(); requestAnimationFrame(() => requestAnimationFrame(() => { setGap(0.5); setTurn([56, -34]); setTimeout(() => setSlow(false), 1100); }));
  });
  let from: { x: number; y: number; t: [number, number]; moved: boolean } | undefined; const flip = (i: number) => setOff(off().includes(i) ? off().filter((k) => k !== i) : [...off(), i]);
  createEffect(() => keep("marks", marks())); onMount(() => { const key = (e: KeyboardEvent) => { if (e.key === "g" && !e.metaKey && !e.ctrlKey) setMarks(!marks()); }; addEventListener("keydown", key); onCleanup(() => removeEventListener("keydown", key)); });
  const z = (i: number) => (i - n / 2) * gap() * (760 / Math.max(2, n)), there = (i: number) => !off().includes(i);
  // A plumb line stands on one sheet and rises to another. It turns against the stack, so its face is always to you.
  const Plumb = (q: { x: number; y: number; low: number; high: number; ring?: boolean }) => <div class="plumb" classList={{ ring: q.ring, off: !there(q.low) || !there(q.high) }} style={{ height: `${z(q.high) - z(q.low)}px`, transform: `translate3d(${q.x}px, ${q.y}px, ${z(q.low)}px) rotateZ(${-turn()[1]}deg) rotateX(90deg)` }} />;
  const edge = (i: number) => { const [a, b] = [G.corners[i], G.corners[(i + 1) % 4]], d = 2000 / Math.hypot(b[0] - a[0], b[1] - a[1]); return `M${a[0] - (b[0] - a[0]) * d} ${a[1] - (b[1] - a[1]) * d}L${b[0] + (b[0] - a[0]) * d} ${b[1] + (b[1] - a[1]) * d}`; };
  return <div class="layers" style={{ background: bench.color, "--line": bench.line }} onWheel={(e) => { e.preventDefault(); setSlow(false); setGap(Math.max(0, Math.min(1, gap() + e.deltaY * 0.0012))); }}
    onPointerDown={(e) => { if ((e.target as HTMLElement).closest(".slip")) return; from = { x: e.clientX, y: e.clientY, t: turn(), moved: false }; }} onPointerMove={(e) => { if (!from) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; if (Math.hypot(dx, dy) < 4 && !from.moved) return; if (!from.moved) { from.moved = true; e.currentTarget.setPointerCapture(e.pointerId); } setSlow(false); setTurn([Math.max(0, Math.min(84, from.t[0] - dy * 0.3)), from.t[1] + dx * 0.35]); }}
    onPointerUp={(e) => { const f = (e.target as HTMLElement).closest<HTMLElement>("[data-film]"); if (from && !from.moved && f) flip(+f.dataset.film!); from = undefined; }} onPointerCancel={() => (from = undefined)}>
    <div class="scene"><div class="stack" classList={{ slow: slow() }} style={{ width: `${W}px`, height: `${H}px`, transform: `rotateX(${turn()[0]}deg) rotateZ(${turn()[1]}deg)` }}>
      <For each={inks}>{(c, i) => <div class="film" classList={{ paper: !i(), off: off().includes(i()), over: over() === i() }} data-film={i() || undefined} style={{ transform: `translateZ(${z(i()) + (off().includes(i()) ? 260 : 0)}px)`, background: i() ? undefined : c }}><canvas ref={(e) => (cvs[i()] = e)} /><Show when={marks()}><svg class="marks" viewBox={`0 0 ${W} ${H}`}><path class="far" d={[0, 1, 2, 3].map(edge).join("")} /><path d={`M${G.corners.map((c) => c.join(" ")).join("L")}z`} /><For each={G.spots.filter((q) => q.low === i() || q.high === i())}>{(q) => <><circle cx={q.x} cy={q.y} r="9" /><circle class="dot" cx={q.x} cy={q.y} r="1.8" /></>}</For></svg></Show><For each={["left:9px;top:9px", "right:9px;top:9px", "left:9px;bottom:9px", "right:9px;bottom:9px"]}>{(s) => <svg class="reg" viewBox="0 0 24 24" style={s}><circle cx="12" cy="12" r="6" /><path d="M12 0V24M0 12H24" /></svg>}</For></div>}</For>
      <Show when={marks()}><For each={G.corners.filter(([x, y]) => x >= 0 && x <= W && y >= 0 && y <= H)}>{(c) => <Plumb x={c[0]} y={c[1]} low={0} high={n} />}</For><For each={G.spots}>{(q) => <Plumb {...q} ring />}</For></Show>
    </div></div>
    <div class="slip"><h1>{p.name}</h1><p class="by">{n === 1 ? "One ink, pulled once" : `${["", "One", "Two", "Three", "Four", "Five", "Six"][n]} inks, pulled one after another`}</p>
      <ol><For each={inks.map((_, i) => i).slice(1).reverse()}>{(i) => <li><button aria-pressed={!off().includes(i)} onPointerEnter={() => setOver(i)} onPointerLeave={() => setOver(undefined)} onClick={() => flip(i)}><svg viewBox="0 0 37 37" classList={{ bare: reads(inks[i], CARD) < 1.6 }} style={{ color: inks[i] }}><path d={DABS[i % 3]} /></svg><span>{NTH[i - 1]}</span><i>{off().includes(i) ? "taken away" : "on the sheet"}</i></button></li>}</For></ol>
      <div class="lines"><Line name="parted" at={gap()} says={gap() < 0.02 ? "not at all" : gap() < 0.35 ? "a little" : gap() < 0.75 ? "well apart" : "far apart"} to={(v) => { setSlow(false); setGap(v); }} /></div>
      <p class="note" classList={{ gone: !marks() || !G.spots.length }}>A ring marks where two inks meet</p>
      <div class="foot"><button class="word" aria-pressed={marks()} onClick={() => setMarks(!marks())}>{marks() ? "hide the marks" : "show the marks"}</button></div>
      <div class="foot"><button class="word" onClick={() => { setSlow(true); const shut = !gap() && !turn()[0]; setGap(shut ? 0.5 : 0); setTurn(shut ? [56, -34] : [0, 0]); }}>{gap() || turn()[0] ? "put it together" : "take it apart"}</button><button class="word" onClick={() => setView("sheet")}>back to the sheet</button></div></div>
  </div>;
}
