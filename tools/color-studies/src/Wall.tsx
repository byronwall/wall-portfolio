import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, untrack } from "solid-js";
import { size } from "./share.ts";
import { CodeBox } from "./Side.tsx";
import type { Model } from "./analyze.ts";
import { Ranking } from "./Ranking.tsx";
import { bad as terrible, bump, canRank, groupOf, idOf, order, place, ranks, unrank, wall } from "./ranking.ts";
import { slide } from "./slide.ts";
import { Themes } from "./Themes.tsx";
import type { Study } from "./study.ts";
import { PRESETS, type Preset, type Source } from "./studies/index.ts";
import { add, ask, brief, openPreset, take, source, startFrom, starters, setLayout, setPicks, cur, idsFor, model, open, setView, STUDIES, view, group, night, setNight, kept, big, setBig } from "./state.ts";
import { track } from "../../track.ts";
import { Pick } from "./Controls.tsx";
import { THEMES } from "./brief.ts";
import { BLOG } from "./blog.ts";

/** Whether a study has something to change. Its card shows the sliders for that. */
const tunes = (s: Study) => !!(s.own || s.wears || s.opts?.length);
export type Tile = { key: string; study: Study; tex?: string; name: string; picks?: string[]; preset?: Preset };
/** What a card draws: the choices it was made with, or the ones you left on its study. */
const tuned = (t: Tile) => (t.preset ? { set: t.preset.set } : t.picks ? {} : kept()[t.study.id]);
export function justify(ts: Tile[], m: Model, w: number, want: number) {
  const gap = 14, out: { h: number; ts: { t: Tile; w: number }[] }[] = []; let row: { t: Tile; a: number }[] = [], a = 0;
  const flush = (last: boolean) => { const h = Math.min((w - gap * (row.length - 1)) / a, last ? want : want * 1.52); out.push({ h, ts: row.map((r) => ({ t: r.t, w: Math.floor(r.a * h * 10) / 10 })) }); row = []; a = 0; };
  for (const t of ts) { const z = size(t.study, m, tuned(t)), k = Math.min(z.w / z.h, w / want); row.push({ t, a: k }); a += k; if (a * want + gap * (row.length - 1) >= w * 0.94) flush(false); }
  if (row.length) flush(true); return out;
}
export function Wall() {
  const [w, setW] = createSignal(1000);
  let box!: HTMLDivElement;
  onMount(() => { const ro = new ResizeObserver(() => setW(box.clientWidth)); ro.observe(box); onCleanup(() => ro.disconnect()); });
  const tiles = createMemo(() => wall().map((s): Tile => ({ key: s.id, study: s, name: s.name })));
  const cards = (s: Source) => PRESETS[s].map((p): Tile => ({ key: p.name, study: p.study, name: p.name, tex: p.tex, preset: p })), prints = { colors: cards("colors"), picture: cards("picture") };
  return (
    <main ref={box}>
      <nav>
        <div class="tabs"><button classList={{ on: view() === "studies" }} onClick={() => setView("studies")}>Studies <em>{STUDIES.length}</em></button><button classList={{ on: view() === "prints" }} onClick={() => setView("prints")}>Prints <em>{PRESETS.colors.length + PRESETS.picture.length}</em></button><Show when={!BLOG}><button classList={{ on: view() === "themes" }} onClick={() => setView("themes")}>Themes <em>{THEMES.length}</em></button><Show when={canRank()}><button classList={{ on: view() === "ranking" }} onClick={() => setView("ranking")}>Your ranking <em>{order().length + terrible().length}</em></button></Show></Show></div>
        <Show when={view() === "studies" || view() === "prints"}><div class="looks"><Pick quiet name="Size" value={big()} items={[["S", "S"], ["M", "M"], ["L", "L"]]} set={(v) => { track("action", "size", v); setBig(v as "S"); }} /><Show when={view() === "studies" && STUDIES.some((s) => s.dark)}><Pick quiet name="Background" value={night() ? "dark" : "light"} items={[["light", "Light"], ["dark", "Dark"]]} set={(v) => setNight(v === "dark")} /></Show></div></Show>
      </nav>
      <Show when={view() === "prints"}><Bring /></Show>
      <Show when={view() === "studies" || view() === "prints"} fallback={view() === "themes" ? <Themes w={w()} /> : <Ranking />}><Grid tiles={view() === "prints" ? prints[source()] : tiles()} w={w()} want={(w() < 700 ? { S: 180, M: 230, L: 320 } : { S: 200, M: 290, L: 440 })[big()]} /></Show>
    </main>);
}

/** The two ways into a print. Some need only colors, and the picture is made here. The others need a picture of yours. */
function Bring() {
  let pick!: HTMLInputElement;
  return <div class="bring">
    <Pick quiet name="Start from" value={source()} items={[["colors", "From colors"], ["picture", "From your picture"]]} set={(v) => startFrom(v as Source)} />
    <Show when={source() === "colors"} fallback={<><input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { void add([...e.currentTarget.files!]); e.currentTarget.value = ""; }} /><button class="act main" onClick={() => pick.click()}>Use your own picture</button><p>Or drop or paste one anywhere. It stays in your browser.</p></>}>
      <div class="pals" role="group" aria-label="Colors to begin with"><For each={starters}>{(s) => <button aria-label={`Use the colors ${s.name}`} aria-pressed={cur()?.flat && cur()!.name === s.name} onClick={() => void take(s.item())}><For each={s.codes}>{(c) => <i style={{ background: c }} />}</For></button>}</For></div><CodeBox />
    </Show>
  </div>;
}

/** Rows of equal height that fill the width, so nothing moves when a drawing arrives. Cards keep their drawing when the order changes, and slide. */
export function Grid(p: { tiles: Tile[]; w: number; want: number }) {
  let box!: HTMLDivElement;
  const spots = createMemo(() => { const m = new Map<string, { x: number; y: number; w: number; h: number }>(); let y = 0; for (const r of model() ? justify(p.tiles, model()!, p.w, p.want) : []) { let x = 0; for (const c of r.ts) { m.set(c.t.key, { x, y, w: c.w, h: r.h }); x += c.w + 14; } y += r.h + 42; } return { m, y }; }), at = (k: string) => spots().m.get(k) ?? { x: 0, y: 0, w: 0, h: 0 };
  slide(() => box, spots);
  return <div ref={box} class="grid" style={{ height: `${spots().y}px` }}><For each={model() ? p.tiles : []}>{(t) => <Card t={t} x={at(t.key).x} y={at(t.key).y} w={at(t.key).w} h={at(t.key).h} />}</For></div>;
}
export function Card(p: { t: Tile; x: number; y: number; w: number; h: number }) {
  const [bad, setBad] = createSignal(false), [ready, setReady] = createSignal(false); let cv!: HTMLCanvasElement, root!: HTMLButtonElement, seen = false, go = () => {};
  createEffect(on([() => (p.t.study.many ? group() : cur()), brief, () => p.t.study.dark && night(), () => tuned(p.t), big], () => {
    setReady(false); setBad(false); let live = true; onCleanup(() => (live = false)); if (!cur()) return;
    go = async () => {
      const s = p.t.study, z = size(s, model()!, tuned(p.t)), scale = Math.min(0.7, (untrack(() => p.h) * Math.min(2, devicePixelRatio)) / z.h);
      try { const o = await ask({ study: s.id, ids: idsFor(s), turn: p.t.preset?.turn ?? 0, scale, night: night(), framed: true, ...tuned(p.t), tex: p.t.tex ?? (p.t.preset ? undefined : kept()[s.id]?.tex), picks: p.t.picks, layout: p.t.picks ? "strips" : undefined }, true); if (!live) return o.bmp?.close(); cv.width = o.bmp!.width; cv.height = o.bmp!.height; cv.getContext("bitmaprenderer")!.transferFromImageBitmap(o.bmp!); setReady(true); } catch { if (live) setBad(true); }
    };
    if (seen) void go();
  }));
  onMount(() => { const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && !seen) { seen = true; io.disconnect(); if (!ready()) void go(); } }, { rootMargin: "900px" }); io.observe(root); onCleanup(() => io.disconnect()); });
  return (
    <div class="card" style={{ width: `${p.w}px`, left: `${p.x}px`, top: `${p.y}px` }}><button ref={root} onClick={() => { if (p.t.picks) { setPicks(p.t.picks); setLayout("strips"); } p.t.preset ? openPreset(p.t.preset) : open(p.t.study, p.t.tex); }}>
      <span class="art" style={{ height: `${p.h}px` }}><canvas ref={cv} classList={{ in: ready() }} /><Show when={bad()}><span class="bad">This one could not be drawn for this picture.</span></Show></span>
      <b>{p.t.name}<Show when={tunes(p.t.study)}><svg role="img" aria-label="Has options" viewBox="0 0 16 16"><path d="M1.5 4.5h6m4 0h3M1.5 11.5h3m4 0h6" /><circle cx="9.5" cy="4.5" r="2" /><circle cx="6.5" cy="11.5" r="2" /></svg></Show></b>
    </button><Show when={canRank() && !p.t.picks && !p.t.preset}><RankButton id={idOf(p.t.study.id, p.t.tex)} /></Show></div>);
}

/** Sorts a display into OK or Terrible. Once it has a place: minus is worse, plus is better, and the middle takes it out. */
export function RankButton(p: { id: string }) {
  const g = () => groupOf(p.id), l = () => (g() ? ranks()[g()!] : []), n = () => l().indexOf(p.id) + 1;
  return <div class="rank" classList={{ on: g() === "order", awful: g() === "bad" }}><Show when={g()} fallback={<><button class="vote" onClick={() => place(p.id, "order")}>OK</button><button class="vote" onClick={() => place(p.id, "bad")}>Terrible</button></>}>
    <button aria-label="One place down" disabled={n() === l().length} onClick={() => bump(p.id, false)}>−</button><button class="n" aria-label={`${g() === "bad" ? "Terrible" : "OK"}, number ${n()}. Take it out`} onClick={() => unrank(p.id)}>{g() === "bad" ? "Terrible " : "#"}{n()}</button><button aria-label="One place up" disabled={n() === 1} onClick={() => bump(p.id, true)}>+</button>
  </Show></div>;
}
