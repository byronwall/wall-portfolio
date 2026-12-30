import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import type { Plate } from "./plate.ts";
import { CHAPTERS } from "./plates/index.ts";
import { Press, uid } from "./press.ts";
import { all, blank, cutOf, dresses, fresh, look, open, own, setView, source, wear } from "./state.ts";

// Swatches come off one small press, a few in each frame, and stay printed after the book is shut.
const W = 300, H = 380, printed = new Map<string, ImageBitmap>(); type Job = { p: Plate; inks: string[]; key: string; done: (b: ImageBitmap) => void }; let press: Press | undefined, queue: Job[] = [], busy = false;
async function work() {
  if (busy) return; busy = true; press ??= new Press(document.createElement("canvas"));
  while (queue.length) { const t = performance.now(); while (queue.length && performance.now() - t < 24) { const { p, inks, key, done } = queue.shift()!; press.print(p, { ...fresh(p), inks, across: p.across * 0.82 }, { W, H, dpr: Math.min(3, Math.max(2, devicePixelRatio)), at: [W / 2, H / 2], time: 0 }); const b = await createImageBitmap(press.canvas); if (printed.size > 160) printed.delete(printed.keys().next().value!); printed.set(key, b); done(b); } await new Promise(requestAnimationFrame); }
  busy = false;
}
function Swatch(p: { p: Plate; inks: string[]; no?: number; name: string; on: boolean; go: () => void; dabs?: boolean }) {
  let cv!: HTMLCanvasElement; const [on, setOn] = createSignal(false);
  onMount(() => { const key = `${uid(p.p)}|${p.inks.join()}`, show = (b: ImageBitmap) => { cv.width = b.width; cv.height = b.height; cv.getContext("2d")!.drawImage(b, 0, 0); setOn(true); }, had = printed.get(key); if (had) show(had); else { queue.push({ p: p.p, inks: [...p.inks], key, done: show }); void work(); } });
  return <button class="swatch" aria-current={p.on} onClick={p.go}><canvas ref={cv} width={W} height={H} classList={{ on: on() }} style={{ background: p.inks[p.p.ground ?? 0] }} /><Show when={p.dabs}><em><For each={p.inks}>{(c) => <u style={{ background: c }} />}</For></em></Show><span><Show when={p.no}><b>{p.no}</b></Show><i>{p.name}</i></span></button>;
}
const Back = () => <button class="word" onClick={() => setView("sheet")}>back to the sheet</button>;
const settle = (box: HTMLElement) => { box.querySelector("[aria-current=true]")?.scrollIntoView({ block: "center" }); if (box.scrollTop < 420) box.scrollTop = 0; };
export function Book() {
  let box!: HTMLDivElement; onMount(() => settle(box)); onCleanup(() => (queue = []));
  const Plates = (q: { l: Plate[] }) => <For each={q.l}>{(p) => <Swatch p={cutOf(p)} inks={p.inks} no={all().indexOf(p) + 1} name={p.name} on={source().id === p.id} go={() => open(p)} />}</For>;
  return <div class="book" ref={box}>
    <header><h1>A Specimen Book of Patterns</h1><p>{all().length} blocks, each cut once and repeated</p><Back /></header>
    <section><h2>Yours</h2><p>Blocks you cut yourself, kept in this browser</p><div class="swatches"><button class="swatch" onClick={blank}><div class="bare"><svg viewBox="0 0 60 60"><path d="M30 14V46M14 30H46" /></svg></div><span><i>Start a bare block</i></span></button><Plates l={own()} /></div></section>
    <For each={CHAPTERS}>{(c) => <section><h2>{c.name}</h2><p>{c.says}</p><div class="swatches"><Plates l={c.plates} /></div></section>}</For>
  </div>;
}
/** The plate on the press, printed once in every set of inks. */
export function InkBook() {
  let box!: HTMLDivElement; onMount(() => settle(box)); onCleanup(() => (queue = []));
  const p = cutOf(source()), [mixed, lent] = dresses(), Set = (q: { l: typeof mixed }) => <div class="swatches"><For each={q.l}>{(s) => <Swatch p={p} inks={s.inks} name={s.name} on={look.inks.join() === s.inks.join()} go={() => wear(s.inks)} dabs />}</For></div>;
  return <div class="book" ref={box}>
    <header><h1>{p.name}</h1><p>One block in {mixed.length + lent.length} sets of ink</p><Back /></header>
    <section><h2>Mixed for it</h2><p>The lightest ink goes where the lightest was, so the drawing holds</p><Set l={mixed} /></section>
    <section><h2>Borrowed</h2><p>The inks of the other plates</p><Set l={lent} /></section>
  </div>;
}
