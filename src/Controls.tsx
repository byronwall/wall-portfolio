import { For, type JSX } from "solid-js";

// Three kinds of control, and they never look alike. A button does something once, and one per view is filled. A Pick
// chooses one of a few: a well with the choice raised in it. A Switch turns one thing on or off.

/** A row of choices, one of them on. Without a visible name, screen readers still get it. */
export function Pick(p: { name: string; quiet?: boolean; row?: boolean; value?: string; items: readonly (readonly [string, string])[]; set: (v: string) => void }) {
  return <div class="choice" classList={{ row: p.row }} role="group" aria-label={p.name}>{p.quiet ? undefined : <h3>{p.name}</h3>}<div class="seg"><For each={p.items}>{([id, name]) => <button aria-pressed={p.value === id} onClick={() => p.set(id)}>{name}</button>}</For></div></div>;
}
export function Switch(p: { on: boolean; set: (v: boolean) => void; children: JSX.Element }) {
  return <button class="switch" role="switch" aria-checked={p.on} onClick={() => p.set(!p.on)}><i />{p.children}</button>;
}
const ICONS = {
  plus: "M8 3v10M3 8h10", minus: "M3 8h10",
  save: "M8 2v8M4.8 7 8 10.2 11.2 7M2.5 13.5h11", copy: "M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3", strips: "M2.5 2.5h3v11h-3zM6.5 2.5h3v11h-3zM10.5 2.5h3v11h-3z",
  link: "M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.2-2.2A2.6 2.6 0 0 0 9 3.3l-.9.9M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.3 9A2.6 2.6 0 0 0 7 12.7l.9-.9",
  again: "M13.2 8a5.2 5.2 0 1 1-1.6-3.7M13.2 2v3h-3", reset: "M4 4l8 8M12 4l-8 8", undo: "M5.5 3 2.5 6l3 3M2.5 6h6.8a3.7 3.7 0 0 1 0 7.4H6",
};
export type IconName = keyof typeof ICONS;
export const Icon = (p: { is: IconName }) => <svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d={ICONS[p.is]} /></svg>;
