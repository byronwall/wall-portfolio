import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js";
import { families } from "./analyze.ts";
import { css } from "./color.ts";
import { cap, inside, pct, picture } from "./study.ts";
import { cur, model, say } from "./state.ts";

/** The picture and its colors. A click copies a color. */
export function Palette() {
  const [all, setAll] = createSignal(false), [done, setDone] = createSignal(-1);
  let cv!: HTMLCanvasElement;
  const fams = createMemo(() => (model() ? families(model()!) : []));
  createEffect(on(cur, () => { setAll(false); }));
  createEffect(() => {
    const m = model(); if (!m) return; const c = cv.getContext("2d")!, w = (cv.width = 640), h = (cv.height = 480), b = inside(m, 0, 0, w, h);
    c.clearRect(0, 0, w, h); c.imageSmoothingQuality = "high"; c.drawImage(picture(m) as CanvasImageSource, b.x, b.y, b.w, b.h);
  });
  const copy = async (i: number) => { const s = model()!.pal[i]; try { await navigator.clipboard.writeText(s.hex); setDone(i); setTimeout(() => setDone((d) => (d === i ? -1 : d)), 1100); } catch { say(`Can't copy here. The color is ${s.hex}.`); } };
  const rows = createMemo(() => { const p = model()?.pal ?? []; return all() ? p : p.slice(0, 8); });
  return (
    <aside class="side">
      <canvas ref={cv} class="pic" aria-label="The picture" />
      <div class="barbox">
        <div class="bar">
          <For each={fams()}>{(f) => (
            <div class="fam" style={{ width: `${f.share * 100}%` }}>
              <For each={f.items}>{(s) => <button aria-label={`${s.name} ${pct(s.share)}`} style={{ height: `${(s.share / f.share) * 100}%`, background: s.hex }} title={`${cap(s.name)}, ${pct(s.share)}`} onClick={() => copy(s.i)} />}</For>
            </div>)}
          </For>
        </div>
      </div>
      <ul class="colors" classList={{ full: all() }}>
        <For each={rows()}>{(s) => (
          <li><button onClick={() => copy(s.i)}>
            <i style={{ background: css(s.rgb) }} /><b>{cap(s.name)}</b><span classList={{ ok: done() === s.i }}>{done() === s.i ? "Copied" : s.hex}</span><em>{pct(s.share)}</em>
          </button></li>)}
        </For>
      </ul>
      <Show when={(model()?.pal.length ?? 0) > 8}><button class="more" onClick={() => setAll(!all())}>{all() ? "Show fewer" : `Show all ${model()!.pal.length} colors`}</button></Show>
    </aside>);
}
