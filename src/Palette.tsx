import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js";
import { families } from "./analyze.ts";
import { css } from "./color.ts";
import { cap, inside, pct, picture } from "./study.ts";
import { cur, model, say } from "./state.ts";

/** The picture and its colors. Pointing at a color lights up where it is; a click copies it. */
export function Palette() {
  const [hot, setHot] = createSignal(-1), [lens, setLens] = createSignal<{ x: number; f: number }>(), [all, setAll] = createSignal(false), [done, setDone] = createSignal(-1);
  let cv!: HTMLCanvasElement, bar!: HTMLDivElement;
  const fams = createMemo(() => (model() ? families(model()!) : []));
  createEffect(on(cur, () => { setHot(-1); setAll(false); }));
  createEffect(() => {
    const m = model(); if (!m) return; const c = cv.getContext("2d")!, w = (cv.width = 640), h = (cv.height = 480), b = inside(m, 0, 0, w, h), k = hot();
    c.clearRect(0, 0, w, h); c.imageSmoothingQuality = "high"; c.drawImage(picture(m) as CanvasImageSource, b.x, b.y, b.w, b.h);
    if (k < 0) return;
    const o = new OffscreenCanvas(m.w, m.h), q = o.getContext("2d")!, im = q.createImageData(m.w, m.h); m.map.forEach((v, i) => { if (v !== k) { im.data[i * 4 + 3] = 215; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 24; } }); q.putImageData(im, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(o, b.x, b.y, b.w, b.h);
  });
  const over = (e: PointerEvent) => { const m = model(); if (!m) return; const r = cv.getBoundingClientRect(), b = inside(m, 0, 0, r.width, r.height), x = Math.floor(((e.clientX - r.left - b.x) / b.w) * m.w), y = Math.floor(((e.clientY - r.top - b.y) / b.h) * m.h); setHot(x < 0 || y < 0 || x >= m.w || y >= m.h ? -1 : m.map[y * m.w + x]); };
  const copy = async (i: number) => { const s = model()!.pal[i]; try { await navigator.clipboard.writeText(s.hex); setDone(i); setTimeout(() => setDone((d) => (d === i ? -1 : d)), 1100); } catch { say(`Can't copy here. The color is ${s.hex}.`); } };
  const rows = createMemo(() => { const p = model()?.pal ?? []; return all() ? p : p.slice(0, 8); });
  return (
    <aside class="side">
      <canvas ref={cv} class="pic" onPointerMove={over} onPointerLeave={() => setHot(-1)} onClick={() => hot() >= 0 && copy(hot())} aria-label="The picture. Point at it to find a color." />
      <div class="barbox" onPointerLeave={() => { setLens(); setHot(-1); }}>
        <div class="bar" ref={bar}>
          <For each={fams()}>{(f, i) => (
            <div class="fam" style={{ width: `${f.share * 100}%` }} onPointerMove={() => setLens({ x: (() => { const e = bar.children[i()] as HTMLElement; return e.offsetLeft + e.offsetWidth / 2; })(), f: i() })}>
              <For each={f.items}>{(s) => <button aria-label={`${s.name} ${pct(s.share)}`} style={{ height: `${(s.share / f.share) * 100}%`, background: s.hex }} classList={{ dim: hot() >= 0 && hot() !== s.i }} onPointerEnter={() => setHot(s.i)} onClick={() => copy(s.i)} />}</For>
            </div>)}
          </For>
        </div>
        <Show when={lens()}>{(l) => (
          <div class="lens" style={{ left: `clamp(0px, ${l().x - 90}px, calc(100% - 180px))` }}>
            <b>{cap(fams()[l().f]?.name ?? "")}</b><span>{pct(fams()[l().f]?.share ?? 0)}</span>
            <div><For each={fams()[l().f]?.items}>{(s) => <button aria-label={s.name} style={{ background: s.hex, "flex-grow": Math.sqrt(s.share) }} onPointerEnter={() => setHot(s.i)} onClick={() => copy(s.i)} />}</For></div>
          </div>)}
        </Show>
      </div>
      <ul class="colors" onPointerLeave={() => setHot(-1)}>
        <For each={rows()}>{(s) => (
          <li><button classList={{ on: hot() === s.i }} onPointerEnter={() => setHot(s.i)} onClick={() => copy(s.i)}>
            <i style={{ background: css(s.rgb) }} /><b>{cap(s.name)}</b><span classList={{ ok: done() === s.i }}>{done() === s.i ? "Copied" : s.hex}</span><em>{pct(s.share)}</em>
          </button></li>)}
        </For>
      </ul>
      <Show when={(model()?.pal.length ?? 0) > 8}><button class="more" onClick={() => setAll(!all())}>{all() ? "Show 8" : `Show all ${model()!.pal.length} colors`}</button></Show>
    </aside>);
}
