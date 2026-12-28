import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, untrack } from "solid-js";
import { size } from "./share.ts";
import { Survey } from "./Survey.tsx";
import type { Model } from "./analyze.ts";
import { Themes } from "./Themes.tsx";
import type { Study } from "./study.ts";
import { texture, TEXTURES } from "./textures.ts";
import { ask, brief, setLayout, setPicks, cur, idsFor, model, open, setView, STUDIES, view, pair } from "./state.ts";
import { THEMES } from "./brief.ts";
import { dropWall } from "./pool.ts";

export type Tile = { key: string; study: Study; tex?: string; name: string; group: string; picks?: string[] };
export const found = new Map<string, string>(); // findings by image and study
const LEAD = ["loud", "same", "across", "tubes", "plate", "handshakes", "matter", "metro"];
const dull = /^(No strong|Nothing here|Every color here is perfectly|This picture holds up)/;

export function justify(ts: Tile[], m: Model, w: number, want: number) {
  const gap = 14, out: { h: number; ts: { t: Tile; w: number }[] }[] = []; let row: { t: Tile; a: number }[] = [], a = 0;
  const flush = (last: boolean) => { const h = Math.min((w - gap * (row.length - 1)) / a, last ? want : want * 1.52); out.push({ h, ts: row.map((r) => ({ t: r.t, w: Math.floor(r.a * h * 10) / 10 })) }); row = []; a = 0; };
  for (const t of ts) { const z = size(t.study, m), k = Math.min(z.w / z.h, w / want); row.push({ t, a: k }); a += k; if (a * want + gap * (row.length - 1) >= w * 0.94) flush(false); }
  if (row.length) flush(true); return out;
}
export function Wall() {
  const [w, setW] = createSignal(1000), [group, setGroup] = createSignal("All"), [lines, setLines] = createSignal<Record<string, string>>({});
  let box!: HTMLDivElement;
  onMount(() => { const ro = new ResizeObserver(() => setW(box.clientWidth)); ro.observe(box); onCleanup(() => ro.disconnect()); });
  const all = createMemo((): Tile[] => STUDIES.flatMap((s) => [{ key: s.id, study: s, name: s.name, group: s.group }, ...(s.wears ?? []).slice(0, 2).map((t) => ({ key: `${s.id}-${t}`, study: s, tex: t, name: `${s.name}, ${texture(t)!.name.toLowerCase()}`, group: s.group }))]));
  const groups = createMemo(() => { const m = new Map<string, number>([["All", STUDIES.length]]); STUDIES.forEach((t) => m.set(t.group, (m.get(t.group) ?? 0) + 1)); return [...m]; });
  createEffect(on(view, () => setGroup("All")));
  createEffect(on([cur, pair], () => { dropWall(); setLines({}); }));
  // Rows of equal height that fill the width, so nothing moves when a drawing arrives.
  const rows = createMemo(() => (model() ? justify(all().filter((t) => group() === "All" || t.group === group()), model()!, w(), w() < 700 ? 210 : 290) : []));
  const lead = createMemo(() => LEAD.map((id) => ({ s: STUDIES.find((s) => s.id === id)!, l: lines()[id] })).filter((f) => !f.l || !dull.test(f.l)).slice(0, 4));
  return (
    <main ref={box}>
      <Show when={view() === "studies"}>
        <div class="lead"><For each={lead()}>{(f) => <button onClick={() => open(f.s)}><b classList={{ wait: !f.l }}>{f.l ?? "\u00a0"}</b><span>{f.s.name}</span></button>}</For></div>
      </Show>
      <nav>
        <div class="tabs"><button classList={{ on: view() === "studies" }} onClick={() => setView("studies")}>Studies <em>{STUDIES.length}</em></button><button classList={{ on: view() === "themes" }} onClick={() => setView("themes")}>Themes <em>{THEMES.length}</em></button><button classList={{ on: view() === "textures" }} onClick={() => setView("textures")}>Textures <em>{TEXTURES.length}</em></button></div>
        <div class="groups"><For each={view() === "studies" ? groups() : []}>{([g, n]) => <button classList={{ on: group() === g }} onClick={() => setGroup(g)}>{g} <em>{n}</em></button>}</For></div>
      </nav>
      <Show when={view() === "studies"} fallback={view() === "themes" ? <Themes w={w()} /> : <Survey />}><For each={rows()}>{(r) => <div class="row"><For each={r.ts}>{(c) => <Card t={c.t} w={c.w} h={r.h} say={(k, l) => setLines((o) => ({ ...o, [k]: l }))} line={lines()[c.t.key]} />}</For></div>}</For></Show>
    </main>);
}

export function Card(p: { t: Tile; w: number; h: number; line?: string; say: (k: string, l: string) => void }) {
  const [bad, setBad] = createSignal(false), [ready, setReady] = createSignal(false); let cv!: HTMLCanvasElement, root!: HTMLButtonElement, seen = false, go = () => {};
  createEffect(on([cur, pair, brief], () => {
    setReady(false); setBad(false); let live = true; onCleanup(() => (live = false)); if (!cur()) return;
    go = async () => {
      const s = p.t.study, z = size(s, model()!), scale = Math.min(0.7, (untrack(() => p.h) * Math.min(2, devicePixelRatio)) / z.h);
      try { const o = await ask({ study: s.id, ids: idsFor(s), turn: 0, scale, tex: p.t.tex, picks: p.t.picks, layout: p.t.picks ? "strips" : undefined }, true); if (!live) return o.bmp?.close(); cv.width = o.bmp!.width; cv.height = o.bmp!.height; cv.getContext("bitmaprenderer")!.transferFromImageBitmap(o.bmp!); setReady(true); p.say(p.t.key, o.line); found.set(`${cur()!.id}-${p.t.key}`, o.line); } catch { if (live) setBad(true); }
    };
    if (seen || LEAD.includes(p.t.key)) void go();
  }));
  onMount(() => { const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && !seen) { seen = true; io.disconnect(); if (!ready() && !LEAD.includes(p.t.key)) void go(); } }, { rootMargin: "900px" }); io.observe(root); onCleanup(() => io.disconnect()); });
  return (
    <button ref={root} class="card" style={{ width: `${p.w}px` }} onClick={() => { if (p.t.picks) { setPicks(p.t.picks); setLayout("strips"); } open(p.t.study, p.t.tex); }}>
      <span class="art" style={{ height: `${p.h}px` }}><canvas ref={cv} classList={{ in: ready() }} /><Show when={bad()}><span class="bad">This one could not be drawn for this picture.</span></Show></span>
      <b>{p.t.name}</b><span class="line">{p.line ?? p.t.study.says}</span>
    </button>);
}
