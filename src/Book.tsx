import { createSignal, For, onCleanup, onMount, Show, type JSX } from "solid-js";
import type { Plate } from "./plate.ts";
import { CHAPTERS } from "./plates/index.ts";
import { Press, uid } from "./press.ts";
import { all, bare, blank, cutOf, dresses, fresh, inksFor, look, open, own, setView, source, wear, worn } from "./state.ts";

// Swatches come off one small press, a few in each frame, and stay printed after the book is shut.
const W = 300, H = 380, printed = new Map<string, ImageBitmap>(); type Job = { p: Plate; inks: string[]; key: string; done: (b: ImageBitmap) => void }; let press: Press | undefined, queue: Job[] = [], busy = false;
async function work() {
  if (busy) return; busy = true; press ??= new Press(document.createElement("canvas"));
  while (queue.length) { const t = performance.now(); while (queue.length && performance.now() - t < 24) { const { p, inks, key, done } = queue.shift()!; press.print(p, { ...fresh(p), inks, across: p.across * 0.82 }, { W, H, dpr: Math.min(3, Math.max(2, devicePixelRatio)), at: [W / 2, H / 2], time: 0 }); const b = await createImageBitmap(press.canvas); if (printed.size > 160) printed.delete(printed.keys().next().value!); printed.set(key, b); done(b); } await new Promise(requestAnimationFrame); }
  busy = false;
}
// Rows stand in the middle of the page and take turns, four and then five, so each row lies half a step off the one above it. A narrow page holds fewer.
const most = () => Math.max(2, Math.min(5, Math.floor((innerWidth - 60) / 190))), [wide, setWide] = createSignal(most()); addEventListener("resize", () => setWide(most()));
function rows<T>(l: T[], M: number): T[][] {
  const n = l.length, size: number[] = [];
  if (n <= M) size.push(n); else if (n < 2 * M) size.push(Math.floor((n - 1) / 2), n - Math.floor((n - 1) / 2));
  else { let left = n; for (let k = 0; left; k++) { const q = Math.min(left, k % 2 ? M : M - 1); size.push(q); left -= q; } if (size.at(-1) === 1 && size[0] > 2) { size[0]--; size[size.length - 1]++; } }
  let at = 0; return size.map((q) => l.slice(at, (at += q)));
}
function Rows<T>(q: { l: T[]; each: (v: T) => JSX.Element }) { return <div class="swatches" style={{ "--c": wide() }}><For each={rows(q.l, wide())}>{(r) => <div><For each={r}>{q.each}</For></div>}</For></div>; }
function Swatch(p: { p: Plate; inks: string[]; no?: number; name: string; on: boolean; go: () => void; dabs?: boolean }) {
  let cv!: HTMLCanvasElement; const [on, setOn] = createSignal(false);
  onMount(() => { const key = `${uid(p.p)}|${p.inks.join()}`, show = (b: ImageBitmap) => { cv.width = b.width; cv.height = b.height; cv.getContext("2d")!.drawImage(b, 0, 0); setOn(true); }, had = printed.get(key); if (had) show(had); else { queue.push({ p: p.p, inks: [...p.inks], key, done: show }); void work(); } });
  return <button class="swatch" aria-current={p.on} onClick={p.go}><canvas ref={cv} width={W} height={H} classList={{ on: on() }} style={{ background: p.inks[p.p.ground ?? 0] }} /><Show when={p.dabs}><em><For each={p.inks}>{(c) => <u style={{ background: c }} />}</For></em></Show><span><Show when={p.no}><b>{p.no}</b></Show><i>{p.name}</i></span></button>;
}
const Back = () => <button class="word" onClick={() => setView("sheet")}>back to the sheet</button>;
const settle = (box: HTMLElement) => { box.querySelector("[aria-current=true]")?.scrollIntoView({ block: "center" }); if (box.scrollTop < 420) box.scrollTop = 0; };
export function Book() {
  let box!: HTMLDivElement; onMount(() => settle(box)); onCleanup(() => (queue = []));
  const one = (p: Plate) => <Swatch p={cutOf(p)} inks={inksFor(p)} no={all().indexOf(p) + 1} name={p.name} on={source().id === p.id} go={() => open(p)} />;
  // Your blocks come first, once you have some.
  const Yours = () => <section><h2>Yours</h2><p>Blocks you cut yourself, kept in this browser</p><Rows l={[undefined, ...own()]} each={(p) => (p ? one(p) : <button class="swatch" onClick={blank}><div class="bare"><svg viewBox="0 0 60 60"><path d="M30 14V46M14 30H46" /></svg></div><span><i>Start a new block</i></span></button>)} /></section>;
  return <div class="book" ref={box}>
    <header><h1>A Specimen Book of Patterns</h1><p>{all().length} blocks, each cut once and repeated</p><div class="backs"><Back /><Show when={worn()}><button class="word" onClick={bare}>show their own inks</button></Show></div></header>
    <Show when={own().length}><Yours /></Show>
    <For each={CHAPTERS}>{(c) => <section><h2>{c.name}</h2><p>{c.says}</p><Rows l={c.plates} each={one} /></section>}</For>
    <Show when={!own().length}><Yours /></Show>
    <footer><a class="word" href="https://byroni.us/blog/pattern-studies">where these came from</a><a class="word" href="https://byroni.us/tools">other tools by Byron Wall</a></footer>
  </div>;
}
/** The plate on the press, printed once in every set of inks. */
export function InkBook() {
  let box!: HTMLDivElement; onMount(() => settle(box)); onCleanup(() => (queue = []));
  const p = cutOf(source()), [mixed, lent] = dresses(), Set = (q: { l: typeof mixed }) => <Rows l={q.l} each={(s) => <Swatch p={p} inks={s.inks} name={s.name} on={look.inks.join() === s.inks.join()} go={() => wear(s)} dabs />} />;
  return <div class="book" ref={box}>
    <header><h1>{p.name}</h1><p>One block in {mixed.length + lent.length} sets of ink</p><Back /></header>
    <section><h2>Mixed for it</h2><p>The lightest ink goes where the lightest was, so the drawing holds</p><Set l={mixed} /></section>
    <section><h2>Borrowed</h2><p>The inks of the other plates</p><Set l={lent} /></section>
  </div>;
}
