import { createSignal, For, onCleanup, onMount } from "solid-js";
import type { Plate } from "./plate.ts";
import { CHAPTERS, PLATES } from "./plates/index.ts";
import { Press } from "./press.ts";
import { fresh, open, plate, setBook } from "./state.ts";

// Swatches come off one small press, a few in each frame, and stay printed after the book is shut.
const W = 300, H = 380, printed = new Map<string, ImageBitmap>(); let press: Press | undefined, queue: { p: Plate; done: (b: ImageBitmap) => void }[] = [], busy = false;
async function work() {
  if (busy) return; busy = true; press ??= new Press(document.createElement("canvas"));
  while (queue.length) { const t = performance.now(); while (queue.length && performance.now() - t < 24) { const { p, done } = queue.shift()!; press.print(p, { ...fresh(p), across: p.across * 0.82 }, { W, H, dpr: Math.min(3, Math.max(2, devicePixelRatio)), at: [W / 2, H / 2], time: 0 }); const b = await createImageBitmap(press.canvas); printed.set(p.id, b); done(b); } await new Promise(requestAnimationFrame); }
  busy = false;
}
function Swatch(p: { p: Plate }) {
  let cv!: HTMLCanvasElement; const [on, setOn] = createSignal(false);
  onMount(() => { const show = (b: ImageBitmap) => { cv.width = b.width; cv.height = b.height; cv.getContext("2d")!.drawImage(b, 0, 0); setOn(true); }, had = printed.get(p.p.id); if (had) show(had); else { queue.push({ p: p.p, done: show }); void work(); } });
  return <button class="swatch" aria-current={plate() === p.p} onClick={() => open(p.p)}><canvas ref={cv} width={W} height={H} classList={{ on: on() }} style={{ background: p.p.inks[p.p.ground ?? 0] }} /><span><b>{PLATES.indexOf(p.p) + 1}</b><i>{p.p.name}</i></span></button>;
}
export function Book() {
  let box!: HTMLDivElement;
  onMount(() => { box.querySelector("[aria-current=true]")?.scrollIntoView({ block: "center" }); if (box.scrollTop < 420) box.scrollTop = 0; });
  onCleanup(() => (queue = []));
  return <div class="book" ref={box}>
    <header><h1>A Specimen Book of Patterns</h1><p>{PLATES.length} blocks, each cut once and repeated</p><button class="word" onClick={() => setBook(false)}>back to the sheet</button></header>
    <For each={CHAPTERS}>{(c) => <section><h2>{c.name}</h2><p>{c.says}</p><div class="swatches"><For each={c.plates}>{(p) => <Swatch p={p} />}</For></div></section>}</For>
  </div>;
}
