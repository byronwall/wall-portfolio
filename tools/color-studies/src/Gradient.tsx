import { createEffect, createMemo, createSignal, For, on, onCleanup, Show } from "solid-js";
import { hex, type RGB } from "./color.ts";
import { angleOf, bent, CODE, colorAt, cssOf, gradOf, hexRgb, isSmooth, packLine, packStops, paint, svgOf, type Line, type Stop } from "./grad.ts";
import { count } from "./blog.ts";
import { cur, model, say, stage } from "./state.ts";
import { save } from "./save.ts";
import { Pick } from "./Controls.tsx";

type Set = Record<string, string>;
const SIZES: [string, string, number, number][] = [["wide", "Wide 2560 × 1440", 2560, 1440], ["square", "Square 2048 × 2048", 2048, 2048], ["tall", "Tall 1440 × 2560", 1440, 2560], ["post", "Post 1600 × 900", 1600, 900]];
/** Everything you can change about one gradient, and every form it can leave in. `begin` runs once before an edit, for Undo. */
export function GradientEditor(p: { begin: () => void; put: (s: Set | undefined) => void; file: string }) {
  const seed = () => model()!.seed + stage()!.turn * 7919, g = createMemo(() => gradOf(model()!, stage()!.set, seed())), stops = () => g().stops;
  const [on_, setOn] = createSignal(0), [form, setForm] = createSignal("css"), [size, setSize] = createSignal("wide"), [done, setDone] = createSignal("");
  createEffect(on([cur, () => stage()!.turn], () => setOn(0))); const sel = () => Math.min(on_(), stops().length - 1), one = () => stops()[sel()];
  const put = (more: Record<string, string | undefined>) => { const s = { ...stage()!.set, ...more }; for (const k in s) if (s[k] === undefined) delete s[k]; p.put(Object.keys(s).length ? (s as Set) : undefined); };
  // A drag moves several times a frame; the drawing only needs the last one.
  let wait = 0, next: (() => void) | undefined; const soon = (f: () => void) => { next = f; if (!wait) wait = window.setTimeout(() => { wait = 0; next?.(); next = undefined; }, 40); }; onCleanup(() => clearTimeout(wait));
  const drag = (e: PointerEvent, move: (e: PointerEvent) => void) => { e.preventDefault(); const t = e.currentTarget as HTMLElement; t.focus(); t.setPointerCapture(e.pointerId); p.begin(); const up = () => { t.removeEventListener("pointermove", move); t.removeEventListener("pointerup", up); t.removeEventListener("pointercancel", up); }; t.addEventListener("pointermove", move); t.addEventListener("pointerup", up); t.addEventListener("pointercancel", up); };
  const setStops = (l: Stop[], keep?: Stop) => { const o = [...l].sort((a, b) => a.at - b.at); if (keep) setOn(o.indexOf(keep)); put({ stops: packStops(o) }); };
  const edit = (q: Partial<Stop>) => { const n = { ...one(), ...q }; setStops(stops().map((s, i) => (i === sel() ? n : s)), n); };
  let pad!: HTMLDivElement, bar!: HTMLDivElement; const at = (e: PointerEvent, el: HTMLElement) => { const b = el.getBoundingClientRect(), c = (v: number) => Math.min(1, Math.max(0, v)); return [c((e.clientX - b.left) / b.width), c((e.clientY - b.top) / b.height)]; };
  const moveEnd = (k: 0 | 2, x: number, y: number) => { const l = [...g().line] as Line; l[k] = x; l[k + 1] = y; put({ line: packLine(l), stops: undefined, a: undefined }); };
  const nudge = (e: KeyboardEvent, f: (dx: number, dy: number) => void) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) p.begin(); f(d[0] * (e.shiftKey ? 5 : 1), d[1] * (e.shiftKey ? 5 : 1)); };
  const add = (v: number) => { if (stops().length >= 12) return say("12 stops is the most."); p.begin(); const s = { c: colorAt(stops(), v).map(Math.round) as RGB, at: Math.round(v) }; setStops([...stops(), s], s); };
  /** The middle of the widest gap. */
  const gap = () => { const l = [0, ...stops().map((s) => s.at), 100]; let b = 0, v = 50; for (let i = 1; i < l.length; i++) if (l[i] - l[i - 1] > b) { b = l[i] - l[i - 1]; v = (l[i] + l[i - 1]) / 2; } return v; };
  const flash = (s: string) => { setDone(s); setTimeout(() => setDone((d) => (d === s ? "" : d)), 1200); };
  const code = createMemo(() => CODE.find((c) => c.id === form())!), copy = async () => { try { await navigator.clipboard.writeText(code().of(g())); count("color_gradient_copy", form()); flash("code"); } catch { say("Can't copy here. Select the code instead."); } };
  const plain = async () => { const [, , w, h] = SIZES.find((s) => s[0] === size())!, c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d")!, im = x.createImageData(w, h); paint(im.data, w, h, g()); x.putImageData(im, 0, 0); count("color_gradient_png", size()); const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png")); if (b && (await save(`${p.file}-${w}x${h}.png`, b)) !== false) flash("png"); };
  const slide = (id: "a" | "bend" | "grain", name: string, v: () => number, top: number, unit: string) => <label class="slide"><span>{name}</span><input type="range" min="0" max={top} value={v()} onPointerDown={p.begin} onKeyDown={(e) => { if (e.key.startsWith("Arrow") && !e.repeat) p.begin(); }} onInput={(e) => { const n = e.currentTarget.value; soon(() => put({ [id]: n })); }} /><output>{v()}{unit}</output></label>;
  return <div class="grad">
    <div class="choice"><h3>Drag the line</h3>
      <div class="pad" ref={pad} style={{ "aspect-ratio": `${model()!.w} / ${model()!.h}`, "max-width": `${Math.min(100, (model()!.w / model()!.h) * 62)}%` }}>
        <img src={cur()!.src} alt="" draggable={false} /><svg viewBox="0 0 100 100" preserveAspectRatio="none"><For each={["#0007", "#fff"]}>{(c, i) => <line x1={g().line[0] * 100} y1={g().line[1] * 100} x2={g().line[2] * 100} y2={g().line[3] * 100} stroke={c} stroke-width={i() ? 2 : 4.5} vector-effect="non-scaling-stroke" />}</For></svg>
        <For each={stops()}>{(s) => <i style={{ left: `${(g().line[0] + (g().line[2] - g().line[0]) * s.at / 100) * 100}%`, top: `${(g().line[1] + (g().line[3] - g().line[1]) * s.at / 100) * 100}%`, background: hex(s.c) }} />}</For>
        <For each={[0, 2] as const}>{(k) => <button aria-label={k ? "End of the line" : "Start of the line"} style={{ left: `${g().line[k] * 100}%`, top: `${g().line[k + 1] * 100}%` }} onPointerDown={(e) => drag(e, (q) => { const [x, y] = at(q, pad); soon(() => moveEnd(k, x, y)); })} onKeyDown={(e) => nudge(e, (dx, dy) => moveEnd(k, Math.min(1, Math.max(0, g().line[k] + dx / 100)), Math.min(1, Math.max(0, g().line[k + 1] + dy / 100))))}>{k ? "B" : "A"}</button>}</For>
      </div></div>
    <div class="choice"><h3>Stops <span><button class="more" onClick={() => add(gap())}>Add</button><button class="more" onClick={() => { p.begin(); const n = stops().length - 1; setStops(stops().map((s) => ({ c: s.c, at: 100 - s.at }))); setOn(n - sel()); }}>Flip</button><button class="more" onClick={() => { p.begin(); setStops(stops().map((s, i, l) => ({ c: s.c, at: Math.round((i / (l.length - 1)) * 100) }))); }}>Space evenly</button></span></h3>
      <div class="stops" ref={bar} style={{ background: `linear-gradient(in oklab 90deg, ${stops().map((s) => `${hex(s.c)} ${s.at}%`).join(", ")})` }} onClick={(e) => e.target === bar && add(at(e as unknown as PointerEvent, bar)[0] * 100)}>
        <For each={stops().map((_, i) => i)}>{(i) => { const s = () => stops()[i] ?? stops().at(-1)!; return <button aria-label={`Stop ${i + 1}, ${hex(s().c)} at ${s().at}%`} aria-pressed={sel() === i} style={{ left: `${s().at}%`, background: hex(s().c) }} onPointerDown={(e) => { setOn(i); const lo = stops()[i - 1]?.at ?? 0, hi = stops()[i + 1]?.at ?? 100; drag(e, (q) => { const v = Math.round(Math.min(hi, Math.max(lo, at(q, bar)[0] * 100))); soon(() => edit({ at: v })); }); }} onFocus={() => setOn(i)} onKeyDown={(e) => { if ((e.key === "Delete" || e.key === "Backspace") && stops().length > 2) { p.begin(); setStops(stops().filter((_, j) => j !== i)); } nudge(e, (dx) => edit({ at: Math.min(stops()[i + 1]?.at ?? 100, Math.max(stops()[i - 1]?.at ?? 0, s().at + dx)) })); }} />; }}</For></div>
      <div class="stop"><input type="color" aria-label="Color of the stop" value={hex(one().c)} onPointerDown={p.begin} onInput={(e) => { const v = hexRgb(e.currentTarget.value); soon(() => edit({ c: v })); }} /><input class="code" aria-label="Hex code" value={hex(one().c)} onChange={(e) => { const v = e.currentTarget.value.trim().replace("#", "").toLowerCase(), f = v.length === 3 ? [...v].map((q) => q + q).join("") : v; if (!/^[0-9a-f]{6}$/.test(f)) { e.currentTarget.value = hex(one().c); return say("Use a hex code such as #4e5f60."); } p.begin(); edit({ c: hexRgb(f) }); }} /><label><input type="number" min="0" max="100" aria-label="Position" value={one().at} onChange={(e) => { p.begin(); edit({ at: Math.min(100, Math.max(0, Math.round(+e.currentTarget.value) || 0)) }); }} />%</label><button class="act" disabled={stops().length < 3} onClick={() => { p.begin(); setStops(stops().filter((_, i) => i !== sel())); }}>Remove</button></div>
      <div class="from" role="group" aria-label="Use a color from the picture"><For each={model()!.pal}>{(s) => <button aria-label={`Use ${s.name}, ${s.hex}`} style={{ background: s.hex }} onClick={() => { p.begin(); edit({ c: s.rgb }); }} />}</For></div>
      <Show when={isSmooth(g())}><p class="hint">This shape orders its colors from dark to light, and adds a near-black ground and a pale highlight. The room around a stop sets how much of its color shows.</p></Show>
      <Show when={stage()!.set?.stops}><button class="act wide" onClick={() => { p.begin(); put({ stops: undefined }); }}>Take the stops from the line again</button></Show></div>
    <div class="choice"><h3>Look</h3><Show when={g().shape !== "round"}>{slide("a", "Angle", () => g().angle, 359, "°")}</Show><Show when={bent(g())}>{slide("bend", "Bend", () => g().bend, 100, "%")}</Show>{slide("grain", "Grain", () => g().grain, 100, "%")}
      <Show when={stage()!.set?.a && +stage()!.set!.a !== angleOf(model()!, g().line)}><button class="act wide" onClick={() => { p.begin(); put({ a: undefined }); }}>Use the angle of the line, {angleOf(model()!, g().line)}°</button></Show></div>
    <div class="choice"><Pick name="Code" value={form()} items={CODE.map((c) => [c.id, c.name] as const)} set={setForm} />
      <pre tabindex="0">{code().of(g())}</pre>
      <Show when={code().flat && (bent(g()) || g().grain)}><p class="hint">{code().name} can't hold {[isSmooth(g()) ? "the shape" : bent(g()) && "the bend", g().grain && "the grain"].filter(Boolean).join(" or ")}. This is the {g().shape === "round" ? "smooth" : "straight, smooth"} version. Canvas and the image keep everything.</p></Show>
      <div class="pair"><button class="act" onClick={copy}>{done() === "code" ? "Copied" : `Copy ${code().name}`}</button><button class="act" onClick={async () => { if ((await save(`${p.file}.svg`, new Blob([svgOf(g())], { type: "image/svg+xml" }))) !== false) flash("svg"); }}>{done() === "svg" ? "Saved" : "Save SVG"}</button></div>
      <div class="pair"><select aria-label="Image size" value={size()} onChange={(e) => setSize(e.currentTarget.value)}><For each={SIZES}>{([id, name]) => <option value={id}>{name}</option>}</For></select><button class="act" onClick={plain}>{done() === "png" ? "Saved" : "Save image only"}</button></div></div>
  </div>;
}
/** Under the five: open one of them in the editor. */
export function PickOne(p: { go: (line: string) => void }) {
  const all = createMemo(() => [0, 1, 2, 3, 4].map((k) => gradOf(model()!, { shape: "straight" }, model()!.seed + stage()!.turn * 7919, k)));
  return <div class="choice"><h3>Edit one</h3><div class="five"><For each={all()}>{(g, i) => <button style={{ background: cssOf({ ...g, angle: 180 }) }} aria-label={`Edit gradient ${i() + 1}`} onClick={() => p.go(packLine(g.line))}><span>{i() + 1}</span></button>}</For></div></div>;
}
