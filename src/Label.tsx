import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { SHELF } from "./inks.ts";
import type { Lay, Step } from "./plate.ts";
import { PLATES } from "./plates/index.ts";
import type { Box } from "./press.ts";
import { LABEL, save, setSpot, spot } from "./Sheet.tsx";
import { go, look, number, plate, reink, reset, setBook, setLook, setSetting, setting, type Setting } from "./state.ts";

/** A line of the label. Drag its value sideways, click it for the next one, or use the arrow keys. */
function Line(p: { name: string; says: string; at: number; to: (at: number) => void; stops?: number; loop?: boolean }) {
  let from: { x: number; at: number; moved: boolean } | undefined;
  const step = () => (p.stops ? 1 / (p.stops - 1) : 0.05), hold = (v: number) => (p.loop ? ((v % 1) + 1) % 1 : Math.max(0, Math.min(1, v))), next = (d: number) => { const v = p.at + d * step(); p.to(p.stops ? (v > 1.001 ? 0 : v < -0.001 ? 1 : v) : hold(v)); };
  return <div class="line" role="slider" tabindex="0" aria-label={p.name} aria-valuenow={Math.round(p.at * 100)} aria-valuemin="0" aria-valuemax="100" aria-valuetext={p.says}
    onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); from = { x: e.clientX, at: p.at, moved: false }; }}
    onPointerMove={(e) => { if (!from) return; const d = e.clientX - from.x; if (Math.abs(d) > 3) from.moved = true; if (!from.moved) return; const v = hold(from.at + d / 170); p.to(p.stops ? Math.round(v / step()) * step() : v); }}
    onPointerUp={(e) => { if (from && !from.moved) { if (p.stops) next(1); else { const r = e.currentTarget.querySelector(".rail")!.getBoundingClientRect(); p.to(hold((e.clientX - r.left) / r.width)); } } from = undefined; }} onPointerCancel={() => (from = undefined)}
    onKeyDown={(e) => { const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0; if (d) { e.preventDefault(); next(d); } }}>
    <span>{p.name}</span><i>{p.says}</i><span class="rail" classList={{ stops: !!p.stops }} style={{ "--at": p.at, "--n": (p.stops ?? 2) - 1 }}><b /></span>
  </div>;
}
const STEPS: [Step, string][] = [["own", "as drawn"], ["straight", "straight"], ["drop", "half drop"], ["brick", "like bricks"], ["mirror", "mirrored"], ["turn", "turned about"]];
const LAYS: [Lay, string][] = [["flat", "flat"], ["ripple", "on water"], ["dome", "under a glass"], ["wheel", "in a wheel"]];
const SETS: [Setting, string][] = [["cover", "a cover"], ["border", "a border"], ["sheet", "a bare sheet"]];
const pick = <T extends string>(l: [T, string][], v: T) => ({ at: Math.max(0, l.findIndex((q) => q[0] === v)) / (l.length - 1), stops: l.length, says: l.find((q) => q[0] === v)?.[1] ?? "" }), of = <T extends string>(l: [T, string][], at: number) => l[Math.round(at * (l.length - 1))][0];
const word = (v: number, ws: string[]) => ws[Math.min(ws.length - 1, Math.floor(v * ws.length))], LO = Math.log(0.6), HI = Math.log(30);
const DABS = ["M18 3C28 2 35 9 34 19C35 29 27 35 17 34C7 34 2 27 3 17C3 9 9 3 18 3z", "M20 2C30 4 36 11 33 21C31 31 23 36 14 33C5 31 1 22 4 14C7 6 12 1 20 2z", "M15 3C24 0 34 6 35 16C36 26 29 34 19 35C9 35 3 28 2 20C2 11 7 5 15 3z"];

export function Label(p: { box: Box }) {
  const [well, setWell] = createSignal<number>(); let mix!: HTMLInputElement, root!: HTMLDivElement, from: { x: number; y: number; s: [number, number] } | undefined;
  onMount(() => { const key = (e: KeyboardEvent) => { if (e.key === "Escape") setWell(undefined); }, off = (e: PointerEvent) => { if (!root.contains(e.target as Node)) setWell(undefined); }; addEventListener("keydown", key); addEventListener("pointerdown", off); onCleanup(() => { removeEventListener("keydown", key); removeEventListener("pointerdown", off); }); });
  const paint = (c: string) => setLook("inks", well()!, c);
  return <div ref={root} class="label" style={{ left: `${p.box.x}px`, top: `${p.box.y}px`, width: `${p.box.w}px`, height: `${p.box.h}px` }}
    onPointerDown={(e) => { if (setting() !== "cover" || (e.target as HTMLElement).closest("button,a,input,.line,.shelf")) return; e.currentTarget.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, s: spot() }; }}
    onPointerMove={(e) => from && setSpot([from.s[0] + e.clientX - from.x, from.s[1] + e.clientY - from.y])} onPointerUp={() => (from = undefined)} onPointerCancel={() => (from = undefined)}>
    <div class="type" style={{ "max-width": `${LABEL.w}px` }}>
      <h1 classList={{ long: plate().name.length > 11 }}>{plate().name}</h1>
      <Show when={plate().link} fallback={<p class="by">{plate().by}</p>}><p class="by"><a href={plate().link} target="_blank" rel="noreferrer">{plate().by}</a></p></Show>
      <div class="lines">
        <Line name="stepped" {...pick(STEPS, look.step)} to={(v) => setLook("step", of(STEPS, v))} />
        <Line name="turned" at={look.turn / 360} loop says={look.turn < 1 ? "not at all" : `${Math.round(look.turn)} degrees`} to={(v) => setLook("turn", Math.round(v * 72) * 5 % 360)} />
        <Line name="across" at={(Math.log(look.across) - LO) / (HI - LO)} says={`${look.across.toFixed(1)} blocks`} to={(v) => setLook("across", Math.exp(LO + v * (HI - LO)))} />
        <Line name="laid" {...pick(LAYS, look.lay)} to={(v) => setLook("lay", of(LAYS, v))} />
        <Line name="register" at={look.reg} says={word(look.reg, ["true", "close", "loose", "astray"])} to={(v) => setLook("reg", v)} />
        <Line name="ink" at={look.wear} says={word(look.wear, ["fresh", "good", "dry", "nearly gone"])} to={(v) => setLook("wear", v)} />
        <Line name="cut" at={look.cut} says={word(look.cut, ["by machine", "by hand", "in a hurry", "in the dark"])} to={(v) => setLook("cut", v)} />
        <Line name="set as" {...pick(SETS, setting())} to={(v) => setSetting(of(SETS, v))} />
        <Show when={well() !== undefined}><div class="shelf"><For each={SHELF}>{(c) => <button aria-label={`Ink ${c}`} aria-pressed={look.inks[well()!] === c} style={{ color: c }} onClick={() => paint(c)}><svg viewBox="0 0 37 37"><path d={DABS[SHELF.indexOf(c) % 3]} /></svg></button>}</For><button class="word" onClick={() => mix.click()}>mix one</button><input ref={mix} type="color" tabindex="-1" aria-label="Mix an ink" value={look.inks[well()!]} onInput={(e) => paint(e.currentTarget.value)} /></div></Show>
      </div>
      <div class="dabs"><For each={look.inks.map((_, i) => i)}>{(i) => <button aria-label={i ? `Ink ${i}, ${look.inks[i]}` : `Paper, ${look.inks[0]}`} aria-expanded={well() === i} classList={{ bare: !i }} style={{ color: look.inks[i] }} onClick={() => setWell(well() === i ? undefined : i)}><svg viewBox="0 0 37 37"><path d={DABS[i % 3]} /></svg></button>}</For><button class="word" onClick={reink}>other inks</button></div>
      <div class="foot"><button class="word turn" aria-label="Plate before" onClick={() => go(-1)}>‹</button><button class="word num" onClick={() => setBook(true)}>No. {number()} of {PLATES.length}, in the book</button><button class="word turn" aria-label="Next plate" onClick={() => go(1)}>›</button></div>
      <div class="foot"><button class="word" onClick={() => void save("png")}>keep a print</button><button class="word" onClick={() => void save("svg")}>keep the drawing</button><button class="word" onClick={reset}>as it was</button></div>
    </div>
  </div>;
}
