import { createEffect, createMemo, createSignal, For, on, onCleanup } from "solid-js";
import { autoPicks, LAYOUTS, MOST, survey } from "./studies/survey.ts";
import { texture, TEXTURES } from "./textures.ts";
import { ask, cur, layout, model, open, picks, say, setLayout, setPicks } from "./state.ts";

const KINDS = [...new Set(TEXTURES.map((t) => t.group))];
/** Patches of texture in the picture's colors. Pick up to five and they share one surface. */
export function Survey() {
  const [mix, setMix] = createSignal(0), [line, setLine] = createSignal(""); let cv!: HTMLCanvasElement;
  const shown = createMemo(() => (picks().length ? picks() : model() ? autoPicks(model()!, mix()) : []));
  createEffect(on([cur, shown, layout], () => {
    if (!cur()) return; let live = true; onCleanup(() => (live = false));
    void ask({ study: survey.id, ids: [cur()!.id], turn: 0, scale: layout() === "strips" || layout() === "blots" ? 0.4 : 0.6, picks: shown(), layout: layout() }).then((o) => { if (!live) return o.bmp?.close(); cv.width = o.bmp!.width; cv.height = o.bmp!.height; cv.getContext("bitmaprenderer")!.transferFromImageBitmap(o.bmp!); setLine(o.line); }, () => live && say("This surface could not be drawn."));
  }));
  const flip = (id: string) => { const p = picks(); if (p.includes(id)) setPicks(p.filter((x) => x !== id)); else if (p.length < MOST) setPicks([...p, id]); else say("Five is the most. Take one out first."); };
  return (
    <>
      <div class="mix">
        <button class="surface" aria-label={line()} onClick={() => { if (!picks().length) setPicks(shown()); open(survey); }}><canvas ref={cv} /></button>
        <aside>
          <div class="layouts"><For each={LAYOUTS}>{([id, name]) => <button class="act" classList={{ on: layout() === id }} onClick={() => setLayout(id)}>{name}</button>}</For></div>
          <For each={Array.from({ length: MOST }, (_, i) => i)}>{(i) => { const id = () => picks()[i]; return <button class="slot" classList={{ empty: !id() }} disabled={!id()} onClick={() => flip(id())}>{id() ? texture(id())!.name : picks().length ? "Pick another below" : `${texture(shown()[i])?.name ?? ""}, suggested`}{id() ? <em>Remove</em> : ""}</button>; }}</For>
          <div class="two"><button class="act" onClick={() => { setPicks([]); setMix(mix() + 1); }}>Suggest five</button><button class="act" disabled={!picks().length} onClick={() => setPicks([])}>Clear</button></div>
          <button class="act main" onClick={() => { if (!picks().length) setPicks(shown()); open(survey); }}>Open and save</button>
        </aside>
      </div>
      <div class="kinds"><For each={KINDS}>{(k) => <><h3>{k} <em>{TEXTURES.filter((t) => t.group === k).length}</em></h3><div class="patches"><For each={TEXTURES.filter((t) => t.group === k)}>{(t) => <Patch id={t.id} name={t.name} n={picks().indexOf(t.id) + 1} flip={() => flip(t.id)} />}</For></div></>}</For></div>
    </>);
}
function Patch(p: { id: string; name: string; n: number; flip: () => void }) {
  let cv!: HTMLCanvasElement;
  createEffect(on(cur, (it) => { if (!it) return; let live = true; onCleanup(() => (live = false)); void ask({ study: survey.id, ids: [it.id], turn: 0, scale: 0.9, picks: [p.id], layout: "patch" }, true).then((o) => { if (!live) return o.bmp?.close(); cv.width = o.bmp!.width; cv.height = o.bmp!.height; cv.getContext("bitmaprenderer")!.transferFromImageBitmap(o.bmp!); }, () => {}); }));
  return <button class="patch" classList={{ on: p.n > 0 }} aria-pressed={p.n > 0} onClick={p.flip}><canvas ref={cv} /><i>{p.n || ""}</i><b>{p.name}</b></button>;
}
