import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js";
import { BLOG } from "./blog.ts";
import { css, inkOn } from "./color.ts";
import { CREDITS } from "./credits.ts";
import { PICTURE } from "./studies/index.ts";
import { cap, pct } from "./study.ts";
import { add, addColors, cur, drop, group, items, model, open, say, setShut, shut, source, stage, take, toggle, view } from "./state.ts";
import { track } from "../../track.ts";

const many = () => !!stage()?.study.many;
/** The picture you are looking at, and its colors. Open, it also holds the other pictures; closed, they wait behind one button. */
export function Side() {
  let pop!: HTMLDivElement;
  createEffect(() => document.documentElement.classList.toggle("shut", shut()));
  const credit = () => CREDITS[cur()?.of ?? ""], used = () => items().filter((i) => group().includes(i.id));
  return (
    <aside class="side" aria-label="Picture">
      <div class="top"><h1>Color studies<Show when={BLOG}> <a href="/">by Byron Wall</a></Show></h1><button class="icon" aria-label={shut() ? "Show all pictures" : "Hide the other pictures"} aria-expanded={!shut()} onClick={() => setShut(!shut())}>{shut() ? "»" : "«"}</button></div>
      <div class="now">
        <Show when={cur()}><Show when={many()} fallback={<><div class="face"><button class="pic" aria-label="See the picture large" onClick={() => open(PICTURE)}><img src={cur()!.src} alt="" /></button><Show when={credit()} fallback={<h2>{cap(cur()!.name)}</h2>}>{(c) => <div class="by"><h2>{c().title}</h2><p><Show when={c().by}>{c().by}. </Show><a href={c().url} target="_blank" rel="noopener">{c().from}</a></p></div>}</Show></div><Colors /></>}>
          <h2>In this study <em>{group().length} pictures</em></h2><div class="used"><For each={used()}>{(it) => <img src={it.thumb ?? it.src} alt={it.name} />}</For></div>
        </Show></Show>
      </div>
      <Show when={!shut()}><Shelf /></Show>
      <Show when={shut()}><button class="act swap" popovertarget="shelf">{many() ? "Change the pictures" : "Load a different image"}</button></Show>
      <div ref={pop} id="shelf" class="shelf" popover="auto"><Show when={shut()}><Shelf done={() => pop.hidePopover()} /></Show></div>
    </aside>);
}
/** Add a picture, or take one that is here. */
function Shelf(p: { done?: () => void }) {
  let pick!: HTMLInputElement;
  return <div class="pics">
    <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { void add([...e.currentTarget.files!]); e.currentTarget.value = ""; if (!many()) p.done?.(); }} />
    <Show when={many()}><p class="hint">Click pictures to put them in this study, or take them out.</p></Show>
    <div class="items"><span class="item"><button class="add" aria-label="Add your own pictures" onClick={() => pick.click()}>+</button></span><For each={items()}>{(it) => {
      const lit = () => (many() ? group().includes(it.id) : cur() === it);
      return <span class="item" classList={{ on: lit() }}><button aria-label={it.name} aria-pressed={lit()} onClick={() => { if (many()) return toggle(it); void take(it); p.done?.(); }}><img src={it.thumb ?? it.src} alt="" /></button><Show when={it.own}><button class="x" aria-label={`Remove ${it.name}`} onClick={() => drop(it)}>×</button></Show></span>;
    }}</For></div>
    <Show when={!many() && !(view() === "prints" && source() === "colors" && !stage())}><CodeBox done={p.done} /></Show>
  </div>;
}
/** Starts from typed colors, with no picture. */
export function CodeBox(p: { done?: () => void }) {
  return <input class="codes" aria-label="Start from color codes" placeholder="Or type codes: #942702 #F8F8F8" spellcheck={false} onKeyDown={async (e) => { if (e.key !== "Enter") return; const box = e.currentTarget; if (!(await addColors(box.value))) return say("Type two or more codes, such as #942702 #F8F8F8."); box.value = ""; p.done?.(); }} />;
}
/** Every color of the picture. A click copies one. */
function Colors() {
  const [done, setDone] = createSignal(-1), pal = createMemo(() => model()?.pal ?? []);
  createEffect(on(cur, () => setDone(-1)));
  const copy = async (i: number) => { const s = pal()[i]; try { await navigator.clipboard.writeText(s.hex); track("save", "hex"); setDone(i); setTimeout(() => setDone((d) => (d === i ? -1 : d)), 1100); } catch { say(`Can't copy here. The color is ${s.hex}.`); } };
  return <div class="colors"><For each={pal()}>{(s) => <button aria-label={`Copy ${s.name}, ${s.hex}, ${pct(s.share)}`} style={{ background: s.hex, color: css(inkOn(s.rgb)) }} onClick={() => copy(s.i)}><span>{done() === s.i ? "Copied" : s.hex}</span><em>{pct(s.share)}</em></button>}</For></div>;
}
