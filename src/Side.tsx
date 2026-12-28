import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js";
import { BLOG } from "./blog.ts";
import { cap, pct } from "./study.ts";
import { add, big, choose, cur, drop, group, items, model, night, say, setBig, setNight, setShut, shut, stage, STUDIES, toggle } from "./state.ts";

/** Every control lives here: the pictures, then what the wall or the open study offers. */
export function Side(p: { slot: (e: HTMLDivElement) => void }) {
  let pick!: HTMLInputElement;
  const many = () => !!stage()?.study.many, n = () => STUDIES.filter((s) => s.dark).length;
  createEffect(() => document.documentElement.classList.toggle("shut", shut()));
  return (
    <aside class="side" aria-label="Controls">
      <div class="top"><h1>Color studies<Show when={BLOG}> <a href="/">by Byron Wall</a></Show></h1><button class="icon" aria-label={shut() ? "Show controls" : "Hide controls"} title={shut() ? "Show controls" : "Hide controls"} aria-expanded={!shut()} onClick={() => setShut(!shut())}>{shut() ? "»" : "«"}</button></div>
      <div class="pics">
        <button class="add" aria-label="Add pictures" title="Add pictures" onClick={() => pick.click()}><span>Add pictures</span></button>
        <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { void add([...e.currentTarget.files!]); e.currentTarget.value = ""; }} />
        <p class="hint">{many() ? `Click pictures to use them here. ${group().length} chosen.` : "Or drop or paste them. They stay on your device."}</p>
        <div class="items"><For each={items()}>{(it) => {
          const lit = () => (many() ? group().includes(it.id) : cur() === it);
          return <span class="item" classList={{ on: lit() }}><button aria-label={it.name} title={it.name} aria-pressed={lit()} onClick={() => (many() ? toggle(it) : void choose(it))}><img src={it.thumb ?? it.src} alt="" /></button><Show when={it.own}><button class="x" aria-label={`Remove ${it.name}`} onClick={() => drop(it)}>×</button></Show></span>;
        }}</For></div>
      </div>
      <div class="tools" ref={p.slot} />
      <Show when={!stage()}>
        <div class="tools">
          <img class="pic" src={cur()?.src} alt={cur()?.name ?? ""} />
          <Colors />
          <Pick name="Study size" value={big()} items={[["S", "Small"], ["M", "Medium"], ["L", "Large"]]} set={(v) => setBig(v as "S")} />
          <Pick name="Background" value={night() ? "dark" : "light"} items={[["light", "Light"], ["dark", "Dark"]]} set={(v) => setNight(v === "dark")} />
          <p class="hint">Dark changes the {n()} studies it suits.</p>
        </div>
      </Show>
    </aside>);
}
/** A row of choices, one of them on. */
export function Pick(p: { name: string; value: string; items: [string, string][]; set: (v: string) => void }) {
  return <div class="choice" role="group" aria-label={p.name}><h3>{p.name}</h3><div><For each={p.items}>{([id, name]) => <button class="act" aria-pressed={p.value === id} classList={{ on: p.value === id }} onClick={() => p.set(id)}>{name}</button>}</For></div></div>;
}
/** Every color of the picture. A click copies one. */
function Colors() {
  const [done, setDone] = createSignal(-1), pal = createMemo(() => model()?.pal ?? []);
  createEffect(on(cur, () => setDone(-1)));
  const copy = async (i: number) => { const s = pal()[i]; try { await navigator.clipboard.writeText(s.hex); setDone(i); setTimeout(() => setDone((d) => (d === i ? -1 : d)), 1100); } catch { say(`Can't copy here. The color is ${s.hex}.`); } };
  return <div class="choice"><h3>Colors</h3><div class="colors"><For each={pal()}>{(s) => <button title={`${cap(s.name)}, ${pct(s.share)}. Click to copy.`} aria-label={`Copy ${s.name}, ${s.hex}, ${pct(s.share)}`} onClick={() => copy(s.i)}><i style={{ background: s.hex }} /><span>{done() === s.i ? "Copied" : s.hex}</span></button>}</For></div></div>;
}
