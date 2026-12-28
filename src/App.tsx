import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { Side } from "./Side.tsx";
import { Stage } from "./Stage.tsx";
import { Wall } from "./Wall.tsx";
import { add, cur, note, stage } from "./state.ts";

export function App() {
  const [drag, setDrag] = createSignal(false); const [slot, setSlot] = createSignal<HTMLDivElement>(); let deep = 0;
  onMount(() => {
    const has = (e: DragEvent) => e.dataTransfer?.types.includes("Files");
    const on: [string, (e: never) => void][] = [
      ["dragenter", (e: DragEvent) => { if (has(e)) { e.preventDefault(); deep++; setDrag(true); } }], ["dragover", (e: DragEvent) => has(e) && e.preventDefault()], ["dragleave", (e: DragEvent) => { if (has(e) && --deep <= 0) { deep = 0; setDrag(false); } }],
      ["drop", (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); deep = 0; setDrag(false); void add([...e.dataTransfer!.files]); }], ["paste", (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length) void add(f); }]];
    on.forEach(([n, f]) => addEventListener(n, f as EventListener)); onCleanup(() => on.forEach(([n, f]) => removeEventListener(n, f as EventListener)));
  });
  return (
    <>
      <div class="body"><Side slot={setSlot} /><Wall /></div>
      <Show when={stage() && cur() && slot()}><Stage slot={slot()!} /></Show>
      <Show when={drag()}><div class="drop">Drop pictures to see what their colors are doing</div></Show>
      <div class="note" classList={{ on: !!note() }} role="status">{note()}</div>
    </>);
}
