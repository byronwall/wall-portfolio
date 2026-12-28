import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, untrack } from "solid-js";
import { size } from "./share.ts";
import { PICTURE } from "./studies/index.ts";
import type { Study } from "./study.ts";
import { TEXTURES } from "./textures.ts";
import { ask, cur, idsFor, model, open, setTex, setView, STUDIES, tex, view, pair } from "./state.ts";
import { dropWall } from "./pool.ts";

type Tile = { key: string; study: Study; tex?: string; name: string; group: string };
export const found = new Map<string, string>(); // findings by image and study
const LEAD = ["loud", "same", "across", "tubes", "plate", "handshakes", "matter", "metro"];
const dull = /^(No strong|Nothing here|Every color here is perfectly|This picture holds up)/;

export function Wall() {
  const [w, setW] = createSignal(1000), [group, setGroup] = createSignal("All"), [lines, setLines] = createSignal<Record<string, string>>({});
  let box!: HTMLDivElement;
  onMount(() => { const ro = new ResizeObserver(() => setW(box.clientWidth)); ro.observe(box); onCleanup(() => ro.disconnect()); });
  const all = createMemo((): Tile[] => view() === "studies" ? STUDIES.map((s) => ({ key: s.id, study: s, name: s.name, group: s.group })) : TEXTURES.map((t) => ({ key: "t-" + t.id, study: PICTURE, tex: t.id, name: t.name, group: t.group })));
  const groups = createMemo(() => { const m = new Map<string, number>([["All", all().length]]); all().forEach((t) => m.set(t.group, (m.get(t.group) ?? 0) + 1)); return [...m]; });
  createEffect(on(view, () => setGroup("All")));
  createEffect(on([cur, pair, tex], () => { dropWall(); setLines({}); }));
  // Rows of equal height that fill the width, so nothing moves when a drawing arrives.
  const rows = createMemo(() => {
    const m = model(); if (!m) return [];
    const gap = 14, want = w() < 700 ? 210 : 290, out: { h: number; ts: { t: Tile; w: number }[] }[] = []; let row: { t: Tile; a: number }[] = [], a = 0;
    const flush = (last: boolean) => { const h = Math.min((w() - gap * (row.length - 1)) / a, last ? want : 440); out.push({ h, ts: row.map((r) => ({ t: r.t, w: Math.floor(r.a * h * 10) / 10 })) }); row = []; a = 0; };
    for (const t of all()) { if (group() !== "All" && t.group !== group()) continue; const z = size(t.study, m), k = Math.min(z.w / z.h, w() / want); row.push({ t, a: k }); a += k; if (a * want + gap * (row.length - 1) >= w() * 0.94) flush(false); }
    if (row.length) flush(true); return out;
  });
  const lead = createMemo(() => LEAD.map((id) => ({ s: STUDIES.find((s) => s.id === id)!, l: lines()[id] })).filter((f) => !f.l || !dull.test(f.l)).slice(0, 4));
  return (
    <main ref={box}>
      <Show when={view() === "studies"}>
        <div class="lead"><For each={lead()}>{(f) => <button onClick={() => open(f.s)}><b classList={{ wait: !f.l }}>{f.l ?? "\u00a0"}</b><span>{f.s.name}</span></button>}</For></div>
      </Show>
      <nav>
        <div class="tabs"><button classList={{ on: view() === "studies" }} onClick={() => setView("studies")}>Studies <em>{STUDIES.length}</em></button><button classList={{ on: view() === "textures" }} onClick={() => setView("textures")}>Textures <em>{TEXTURES.length}</em></button></div>
        <div class="groups"><For each={groups()}>{([g, n]) => <button classList={{ on: group() === g }} onClick={() => setGroup(g)}>{g} <em>{n}</em></button>}</For></div>
        <label class="wear" classList={{ off: view() !== "studies" }}>Made of <select value={tex() ?? ""} onChange={(e) => setTex(e.currentTarget.value || undefined)}><option value="">as drawn</option><For each={[...new Set(TEXTURES.map((t) => t.group))]}>{(g) => <optgroup label={g}><For each={TEXTURES.filter((t) => t.group === g)}>{(t) => <option value={t.id}>{t.name}</option>}</For></optgroup>}</For></select></label>
      </nav>
      <For each={rows()}>{(r) => <div class="row"><For each={r.ts}>{(c) => <Card t={c.t} w={c.w} h={r.h} say={(k, l) => setLines((o) => ({ ...o, [k]: l }))} line={lines()[c.t.key]} />}</For></div>}</For>
    </main>);
}

function Card(p: { t: Tile; w: number; h: number; line?: string; say: (k: string, l: string) => void }) {
  const [bad, setBad] = createSignal(false), [ready, setReady] = createSignal(false); let cv!: HTMLCanvasElement, root!: HTMLButtonElement, seen = false, go = () => {};
  createEffect(on([cur, pair, tex], () => {
    setReady(false); setBad(false); let live = true; onCleanup(() => (live = false)); if (!cur()) return;
    go = async () => {
      const s = p.t.study, z = size(s, model()!), scale = Math.min(0.7, (untrack(() => p.h) * Math.min(2, devicePixelRatio)) / z.h);
      try { const o = await ask({ study: s.id, ids: idsFor(s), turn: 0, scale, tex: p.t.tex ?? tex() }, true); if (!live) return o.bmp?.close(); cv.width = o.bmp!.width; cv.height = o.bmp!.height; cv.getContext("bitmaprenderer")!.transferFromImageBitmap(o.bmp!); setReady(true); p.say(p.t.key, o.line); found.set(`${cur()!.id}-${p.t.key}`, o.line); } catch { if (live) setBad(true); }
    };
    if (seen || LEAD.includes(p.t.key)) void go();
  }));
  onMount(() => { const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && !seen) { seen = true; io.disconnect(); if (!ready() && !LEAD.includes(p.t.key)) void go(); } }, { rootMargin: "900px" }); io.observe(root); onCleanup(() => io.disconnect()); });
  return (
    <button ref={root} class="card" style={{ width: `${p.w}px` }} onClick={() => open(p.t.study, p.t.tex)}>
      <span class="art" style={{ height: `${p.h}px` }}><canvas ref={cv} classList={{ in: ready() }} /><Show when={bad()}><span class="bad">This one could not be drawn for this picture.</span></Show></span>
      <b>{p.t.name}</b><Show when={!p.t.tex}><span class="line">{p.line ?? p.t.study.says}</span></Show>
    </button>);
}
