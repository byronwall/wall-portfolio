import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js";
import { THEMES, type Brief } from "./brief.ts";
import { drawings, INSTRUCTIONS, readBrief } from "./agent.ts";
import { studyBy } from "./studies/index.ts";
import { texture } from "./textures.ts";
import { brief, cur, model, say, setBrief } from "./state.ts";
import { Card, justify, type Tile } from "./Wall.tsx";

const blank: Brief = { theme: "garden", why: "" };
/** One picture dressed as a world. An agent writes the brief, or you turn the dials. */
export function Themes(p: { w: number }) {
  const [lines, setLines] = createSignal<Record<string, string>>({}), [paste, setPaste] = createSignal(false), [txt, setTxt] = createSignal(""), [bad, setBad] = createSignal(""), [did, setDid] = createSignal(false);
  const b = () => brief() ?? blank, set = (o: Partial<Brief>) => setBrief({ ...b(), ...o }), clean = (o: Brief) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ""));
  createEffect(on([cur, brief], () => { setLines({}); setBad(""); setTxt(brief() ? JSON.stringify(clean(brief()!), null, 2) : ""); }));
  const tiles = createMemo((): Tile[] => drawings({ ...b(), why: b().why || "-" }).out.map((d) => { const s = studyBy(d.study)!; return { key: `${d.study}${d.tex ?? ""}${d.picks?.join() ?? ""}`, study: s, tex: d.tex, picks: d.picks, name: d.tex ? `${s.name}, ${texture(d.tex)!.name.toLowerCase()}` : s.name, group: s.group }; }));
  const rows = createMemo(() => (model() ? justify(tiles(), model()!, p.w < 700 ? p.w : p.w - 310, p.w < 700 ? 360 : 470) : []));
  const Dial = <K extends "time" | "air" | "busy">(q: { k: K; name: string; of: [Brief[K], string][] }) => <div class="pickrow"><span>{q.name}</span><div><For each={q.of}>{([v, n]) => <button classList={{ on: b()[q.k] === v }} aria-pressed={b()[q.k] === v} onClick={() => set({ [q.k]: b()[q.k] === v ? undefined : v })}>{n}</button>}</For></div></div>;
  const copy = async () => { try { await navigator.clipboard.writeText(INSTRUCTIONS); setDid(true); setTimeout(() => setDid(false), 1300); } catch { say("The browser did not allow copying."); } };
  return (
    <div class="themes">
      <div class="worlds"><For each={THEMES}>{(t) => <button classList={{ on: b().theme === t.id }} onClick={() => b().theme !== t.id && set({ theme: t.id, studies: undefined, texture: undefined, why: "" })}><b>{t.name}</b><span>{t.for}</span></button>}</For></div>
      <div><For each={rows()}>{(r) => <div class="row"><For each={r.ts}>{(c) => <Card t={c.t} w={c.w} h={r.h} say={(k, l) => setLines((o) => ({ ...o, [k]: l }))} line={lines()[c.t.key]} />}</For></div>}</For></div>
      <aside class="brief">
        <p class="why">{b().why || "No brief for this theme yet. The defaults are measured from the picture."}</p>
        <Show when={b().keep?.length}><div class="pickrow"><span>Kept from the picture</span><div class="kept"><For each={b().keep}>{(k) => <span>{k.what}</span>}</For></div></div></Show>
        <Dial k="time" name="Time" of={[["day", "Day"], ["dusk", "Dusk"], ["night", "Night"]]} />
        <Dial k="air" name="Air" of={[["clear", "Clear"], ["rain", "Rain"], ["snow", "Snow"], ["wind", "Wind"]]} />
        <Dial k="busy" name="How much" of={[[1, "1"], [2, "2"], [3, "3"], [4, "4"], [5, "5"]]} />
        <div class="two"><button class="act" onClick={copy}>{did() ? "Copied" : "Copy agent prompt"}</button><button class="act" classList={{ on: paste() }} onClick={() => setPaste(!paste())}>{paste() ? "Hide brief" : "Edit brief"}</button></div>
        <Show when={paste()}>
          <textarea spellcheck={false} aria-label="Brief" placeholder="Give an agent your picture and the prompt, then paste its answer here." value={txt()} onInput={(e) => { setTxt(e.currentTarget.value); setBad(""); }} />
          <button class="act main" disabled={!txt().trim()} onClick={() => { const r = readBrief(txt()); if (r.b) setBrief(r.b); else setBad(r.bad.join(" ")); }}>Use this brief</button><p class="wrong" role="alert">{bad()}</p>
        </Show>
      </aside>
    </div>);
}
