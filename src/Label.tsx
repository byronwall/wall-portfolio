import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { SHELF } from "./inks.ts";
import type { Lay, Step } from "./plate.ts";
import type { Box } from "./press.ts";
import { ICONS } from "./Icons.tsx";
import { DABS, Line, of, pick } from "./Line.tsx";
import { LABEL, lifted, setLifted, setSpot } from "./Sheet.tsx";
import { all, go, look, number, plate, reink, reset, setLook, setSetting, setting, setView, type Setting, type View } from "./state.ts";

const DOORS: [Exclude<View, "sheet">, string][] = [["book", "patterns"], ["inks", "inks"], ["block", "the block"], ["layers", "layers"], ["keep", "take away"]];
const STEPS: [Step, string][] = [["own", "as drawn"], ["straight", "straight"], ["drop", "half drop"], ["brick", "like bricks"], ["mirror", "mirrored"], ["turn", "turned about"]];
const LAYS: [Lay, string][] = [["flat", "flat"], ["ripple", "on water"], ["dome", "under a glass"], ["wheel", "in a wheel"]];
const SETS: [Setting, string][] = [["cover", "a cover"], ["border", "a border"], ["sheet", "a bare sheet"]];
const word = (v: number, ws: string[]) => ws[Math.min(ws.length - 1, Math.floor(v * ws.length))], LO = Math.log(0.6), HI = Math.log(30);

export function Label(p: { box: Box }) {
  const [well, setWell] = createSignal<number>(); let mix!: HTMLInputElement, root!: HTMLDivElement, from: { x: number; y: number; s: [number, number] } | undefined;
  onMount(() => { const key = (e: KeyboardEvent) => { if (e.key === "Escape") setWell(undefined); }, off = (e: PointerEvent) => { if (!root.contains(e.target as Node)) setWell(undefined); }; addEventListener("keydown", key); addEventListener("pointerdown", off); onCleanup(() => { removeEventListener("keydown", key); removeEventListener("pointerdown", off); }); });
  const paint = (c: string) => setLook("inks", well()!, c);
  return <div ref={root} class="label" classList={{ loose: setting() === "cover", lifted: lifted() }} style={{ left: `${p.box.x}px`, top: `${p.box.y}px`, width: `${p.box.w}px`, height: `${p.box.h}px` }}
    onPointerDown={(e) => { if (setting() !== "cover" || (e.target as HTMLElement).closest("button,a,input,.line,.shelf")) return; e.currentTarget.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, s: [p.box.x - (innerWidth - p.box.w) / 2, p.box.y - (innerHeight - p.box.h) / 2] }; setLifted(true); }}
    onPointerMove={(e) => from && setSpot([from.s[0] + e.clientX - from.x, from.s[1] + e.clientY - from.y])} onPointerUp={() => { from = undefined; setLifted(false); }} onPointerCancel={() => { from = undefined; setLifted(false); }}>
    <Show when={setting() === "cover"}><div class="tape"><i>move me</i></div></Show>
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
      <div class="doors"><For each={DOORS}>{([v, n]) => <button onClick={() => setView(v)}>{ICONS[v]()}<i>{n}</i></button>}</For></div>
      <div class="foot"><button class="word turn" aria-label="Plate before" onClick={() => go(-1)}>‹</button><span class="num">No. {number()} of {all().length}</span><button class="word turn" aria-label="Next plate" onClick={() => go(1)}>›</button><button class="word" onClick={reset}>as it was</button></div>
    </div>
  </div>;
}
