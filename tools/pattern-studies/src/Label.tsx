import { createEffect, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { Shelf } from "./Shelf.tsx";
import type { Lay, Step } from "./plate.ts";
import { CARD, reads, type Box } from "./press.ts";
import { ICONS } from "./Icons.tsx";
import { DABS, Line, of, pick } from "./Line.tsx";
import { bord, LABEL, lifted, phone, setLifted, setSpot, soft } from "./Sheet.tsx";
import { all, away, blank, go, look, number, paint, plate, reink, reset, setAway, setLook, setSetting, setSide, setting, setView, side, undo, undos, type Setting, type Side, type View } from "./state.ts";

export const DOORS: [Exclude<View, "sheet"> | "new", string][] = [["book", "patterns"], ["new", "new"], ["block", "edit"], ["layers", "layers"], ["original", "original"], ["keep", "export"]];
const SIDES: Side[] = ["layout", "print"];
const STEPS: [Step, string][] = [["own", "as drawn"], ["straight", "straight"], ["drop", "half drop"], ["brick", "like bricks"], ["mirror", "mirrored"], ["turn", "turned about"]];
const LAYS: [Lay, string][] = [["flat", "flat"], ["ripple", "on water"], ["dome", "under a glass"], ["wheel", "in a wheel"]];
const SETS: [Setting, string][] = [["cover", "a cover"], ["border", "a border"]];
const word = (v: number, ws: string[]) => ws[Math.min(ws.length - 1, Math.floor(v * ws.length))], LO = Math.log(0.6), HI = Math.log(30);

/** The lines of one side: how the block is laid out, or how the ink prints. */
export const Lines = (p: { side: Side }) => <Show when={p.side === "layout"} fallback={<>
        <Line name="ink" at={look.wear} says={word(look.wear, ["fresh", "good", "dry", "nearly gone"])} to={(v) => setLook("wear", v)} />
        <Line name="register" at={look.reg} says={word(look.reg, ["true", "close", "loose", "astray"])} to={(v) => setLook("reg", v)} />
        <Line name="cut" at={look.cut} says={word(look.cut, ["by machine", "by hand", "in a hurry", "in the dark"])} to={(v) => setLook("cut", v)} />
        <Line name="laid" {...pick(LAYS, look.lay)} to={(v) => setLook("lay", of(LAYS, v))} />
        </>}>
        <Line name="repeat" {...pick(STEPS, look.step)} to={(v) => setLook("step", of(STEPS, v))} />
        <Line name="scale" at={(Math.log(look.across) - LO) / (HI - LO)} says={`${look.across.toFixed(1)} across`} to={(v) => setLook("across", Math.exp(LO + v * (HI - LO)))} />
        <Line name="turned" at={look.turn / 360} loop says={look.turn < 1 ? "not at all" : `${Math.round(look.turn)} degrees`} to={(v) => setLook("turn", Math.round(v * 72) * 5 % 360)} />
        <Line name="set as" {...pick(SETS, setting())} to={(v) => setSetting(of(SETS, v))} />
        </Show>;

let greet = true;
export function Label(p: { box: Box }) {
  const [well, setWell] = createSignal<number>(); let root!: HTMLDivElement, from: { x: number; y: number; s: [number, number] } | undefined;
  onMount(() => { const key = (e: KeyboardEvent) => { if (e.key === "Escape") setWell(undefined); }, off = (e: PointerEvent) => { if (!root.contains(e.target as Node)) setWell(undefined); }; addEventListener("keydown", key); addEventListener("pointerdown", off); onCleanup(() => { removeEventListener("keydown", key); removeEventListener("pointerdown", off); }); });
  // In a border the label is taller than its lines, so they stand in the middle.
  const top = () => soft(bord()) * Math.max(0, (p.box.h - LABEL.h) / 2);
  // The tape says that the label moves. It shows for a moment at the start, and then only when the pointer is on the label.
  const [fresh, setFresh] = createSignal(greet); greet = false; const t = setTimeout(() => setFresh(false), 2600); onCleanup(() => clearTimeout(t));
  createEffect(() => { if (away()) setWell(undefined); });
  return <div ref={root} class="label" classList={{ loose: setting() === "cover", lifted: lifted() }} style={{ left: `${p.box.x}px`, top: `${p.box.y}px`, width: `${p.box.w}px`, height: `${p.box.h}px` }}
    onPointerDown={(e) => { if (setting() !== "cover" || (e.target as HTMLElement).closest("button,a,input,.line,.shelf")) return; e.currentTarget.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, s: [p.box.x - (innerWidth - p.box.w) / 2, p.box.y - (innerHeight - LABEL.h) / 2] }; setLifted(true); }}
    onPointerMove={(e) => from && setSpot([from.s[0] + e.clientX - from.x, from.s[1] + e.clientY - from.y])} onPointerUp={() => { from = undefined; setLifted(false); }} onPointerCancel={() => { from = undefined; setLifted(false); }}>
    <Show when={bord() < 1 && !phone()}><div class="tape" classList={{ new: fresh() }} style={{ "--show": 1 - bord() }}><i>move me</i></div></Show>
    <div class="type" classList={{ quiet: (away() || phone()) && setting() === "border" }} style={{ "max-width": `${LABEL.w}px`, "margin-top": `${top()}px`, "--sink": `${p.box.h / 2 - top() - 72}px` }}>
      <h1 classList={{ long: plate().name.length > 11 }}>{plate().name}</h1>
      <Show when={plate().link} fallback={<p class="by">{plate().by}</p>}><p class="by"><a href={plate().link} target="_blank" rel="noreferrer">{plate().by}</a></p></Show>
      <div class="work">
        <div class="sides" role="tablist"><For each={SIDES}>{(v) => <button class="word" role="tab" aria-selected={side() === v} onClick={() => setSide(v)}>{v}</button>}</For></div>
        <div class="lines"><Lines side={side()} /></div>
        <Show when={well() !== undefined}><Shelf now={look.inks[well()!]} to={(c) => paint(well()!, c)} /></Show>
      </div>
      <div class="inks"><div class="dabs"><For each={look.inks.map((_, i) => i)}>{(i) => <button aria-label={i ? `Ink ${i}, ${look.inks[i]}` : `Paper, ${look.inks[0]}`} aria-expanded={well() === i} classList={{ bare: !i || reads(look.inks[i], CARD) < 1.6 }} style={{ color: look.inks[i] }} onClick={() => setWell(well() === i ? undefined : i)}><svg viewBox="0 0 37 37"><path d={DABS[i % 3]} /></svg></button>}</For></div>
        <button class="door" onClick={() => { setWell(undefined); reink(); }}>{ICONS.mix()}<i>shuffle</i></button><button class="door" onClick={() => setView("inks")}>{ICONS.inks()}<i>palettes</i></button></div>
      <div class="doors"><For each={DOORS}>{([v, n]) => <button class="door" disabled={v === "original" && !plate().traced} onClick={() => (v === "new" ? blank() : setView(v))}>{ICONS[v]()}<i>{n}</i></button>}</For></div>
      <div class="foot ends"><div><button class="word turn" aria-label="Plate before" onClick={() => go(-1)}>‹</button><span class="num">No. {number()} of {all().length}</span><button class="word turn" aria-label="Next plate" onClick={() => go(1)}>›</button></div><div><button class="word" disabled={!undos()} onClick={undo}>undo</button><button class="word" onClick={reset}>as it was</button><button class="word" onClick={() => setAway(true)}>hide</button></div></div>
    </div>
  </div>;
}
