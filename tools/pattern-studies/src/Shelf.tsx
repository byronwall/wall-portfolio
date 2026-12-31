import { For, Show } from "solid-js";
import { SHELF } from "./inks.ts";
import { DABS } from "./Line.tsx";
import { CARD, reads } from "./press.ts";
/** The inks to choose from. It lies over the lines, so nothing under it moves. */
export function Shelf(p: { now?: string; to: (c: string) => void; out?: () => void }) {
  let mix!: HTMLInputElement;
  return <div class="shelf"><For each={SHELF}>{(c, i) => <button aria-label={`Ink ${c}`} aria-pressed={p.now === c} classList={{ bare: reads(c, CARD) < 1.6 }} style={{ color: c }} onClick={() => p.to(c)}><svg viewBox="0 0 37 37"><path d={DABS[i() % 3]} /></svg></button>}</For><button class="word" onClick={() => mix.click()}>mix one</button><Show when={p.out}><button class="word" onClick={() => p.out!()}>put it away</button></Show><input ref={mix} type="color" tabindex="-1" aria-label="Mix an ink" value={p.now ?? "#888888"} onInput={(e) => p.to(e.currentTarget.value)} /></div>;
}
