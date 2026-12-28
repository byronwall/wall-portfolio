import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { BLOG } from "./blog.ts";
import { Palette } from "./Palette.tsx";
import { Stage } from "./Stage.tsx";
import { Wall } from "./Wall.tsx";
import { add, choose, cur, drop, items, note, stage } from "./state.ts";

export function App() {
  const [drag, setDrag] = createSignal(false); let pick!: HTMLInputElement, deep = 0;
  onMount(() => {
    const has = (e: DragEvent) => e.dataTransfer?.types.includes("Files");
    const on: [string, (e: never) => void][] = [
      ["dragenter", (e: DragEvent) => { if (has(e)) { e.preventDefault(); deep++; setDrag(true); } }], ["dragover", (e: DragEvent) => has(e) && e.preventDefault()], ["dragleave", (e: DragEvent) => { if (has(e) && --deep <= 0) { deep = 0; setDrag(false); } }],
      ["drop", (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); deep = 0; setDrag(false); void add([...e.dataTransfer!.files]); }], ["paste", (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length) void add(f); }]];
    on.forEach(([n, f]) => addEventListener(n, f as EventListener)); onCleanup(() => on.forEach(([n, f]) => removeEventListener(n, f as EventListener)));
  });
  return (
    <>
      <header>
        <h1>Color studies<Show when={BLOG}> <a href="/">by Byron Wall</a></Show></h1>
        <button class="add" onClick={() => pick.click()}>Add pictures</button><span class="hint">or drop or paste them anywhere. They stay on your device.</span>
        <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { void add([...e.currentTarget.files!]); e.currentTarget.value = ""; }} />
        <div class="items"><For each={items()}>{(it) => <span class="item" classList={{ on: cur() === it }}><button aria-label={it.name} title={it.name} onClick={() => void choose(it)}><Show when={it.src} fallback={<i style={{ background: `linear-gradient(90deg, ${it.model!.pal.map((s) => s.hex).join(",")})` }} />}><img src={it.thumb ?? it.src} alt="" /></Show></button><Show when={it.own}><button class="x" aria-label={`Remove ${it.name}`} onClick={() => drop(it)}>×</button></Show></span>}</For></div>
      </header>
      <div class="body"><Palette /><Wall /></div>
      <Show when={stage() && cur()}><Stage /></Show>
      <Show when={drag()}><div class="drop">Drop pictures to see what their colors are doing</div></Show>
      <div class="note" classList={{ on: !!note() }} role="status">{note()}</div>
    </>);
}
