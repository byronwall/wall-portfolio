import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { Side } from "./Side.tsx";
import { Stage } from "./Stage.tsx";
import { View } from "./View.tsx";
import { Wall } from "./Wall.tsx";
import { add, addColors, cur, note, stage, address } from "./state.ts";

export function App() {
  const [drag, setDrag] = createSignal(false); let deep = 0; address();
  onMount(() => {
    const has = (e: DragEvent) => e.dataTransfer?.types.includes("Files");
    const on: [string, (e: never) => void][] = [
      ["dragenter", (e: DragEvent) => { if (has(e)) { e.preventDefault(); deep++; setDrag(true); } }], ["dragover", (e: DragEvent) => has(e) && e.preventDefault()], ["dragleave", (e: DragEvent) => { if (has(e) && --deep <= 0) { deep = 0; setDrag(false); } }],
      ["drop", (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); deep = 0; setDrag(false); void add([...e.dataTransfer!.files]); }], ["paste", (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length) return void add(f); if (!(e.target as HTMLElement).matches("input,textarea")) void addColors(e.clipboardData?.getData("text") ?? ""); }]];
    on.forEach(([n, f]) => addEventListener(n, f as EventListener)); onCleanup(() => on.forEach(([n, f]) => removeEventListener(n, f as EventListener)));
  });
  return (
    <>
      <div class="body"><Side /><Wall /></div>
      <Show when={stage() && cur()}><Show when={stage()!.study.id === "picture" && !stage()!.tex} fallback={<Stage />}><View /></Show></Show>
      <Show when={drag()}><div class="drop">Drop pictures to see what their colors are doing</div></Show>
      <div class="note" classList={{ on: !!note() }} role="status">{note()}</div>
    </>);
}
