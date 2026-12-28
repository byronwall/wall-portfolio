import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, untrack } from "solid-js";
import { size } from "./share.ts";
import { Survey } from "./Survey.tsx";
import type { Model } from "./analyze.ts";
import { Ranking } from "./Ranking.tsx";
import { bad as terrible, bump, byRank, canRank, display, groupOf, idOf, order, place, ranks, unrank } from "./ranking.ts";
import { slide } from "./slide.ts";
import { Themes } from "./Themes.tsx";
import type { Study } from "./study.ts";
import { texture, TEXTURES } from "./textures.ts";
import { ask, brief, setLayout, setPicks, cur, idsFor, model, open, setView, STUDIES, view, pair } from "./state.ts";
import { THEMES } from "./brief.ts";
import { BLOG } from "./blog.ts";
import { dropWall } from "./pool.ts";

export type Tile = { key: string; study: Study; tex?: string; name: string; group: string; picks?: string[] };
export const found = new Map<string, string>(); // findings by image and study
const LEAD = ["shadesin", "tubes", "metro", "handshakes", "houses", "roots", "jar", "race"];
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
  // A finished version you ranked joins the wall, even when it is not one of the first two.
  const made = new Map<string, Tile>(), extra = (id: string) => { const d = display(id); if (!d || all().some((t) => t.key === id)) return []; if (!made.has(id)) made.set(id, { key: id, study: d.study, tex: d.tex, name: d.name, group: d.study.group }); return [made.get(id)!]; };
  const tiles = createMemo(() => byRank([...all(), ...[...order(), ...terrible()].flatMap(extra)], (t) => t.key).filter((t) => group() === "All" || t.group === group()));
  const groups = createMemo(() => { const m = new Map<string, number>([["All", STUDIES.length]]); STUDIES.forEach((t) => m.set(t.group, (m.get(t.group) ?? 0) + 1)); return [...m]; });
  createEffect(on(view, () => setGroup("All")));
  createEffect(on([cur, pair], () => { dropWall(); setLines({}); }));
  const lead = createMemo(() => LEAD.map((id) => ({ s: STUDIES.find((s) => s.id === id)!, l: lines()[id] })).filter((f) => groupOf(f.s.id) !== "bad" && (!f.l || !dull.test(f.l))).slice(0, 4));
  return (
    <main ref={box}>
      <Show when={view() === "studies"}>
        <div class="lead"><For each={lead()}>{(f) => <button onClick={() => open(f.s)}><b classList={{ wait: !f.l }}>{f.l ?? "\u00a0"}</b><span>{f.s.name}</span></button>}</For></div>
      </Show>
      <Show when={!BLOG}><nav>
        <div class="tabs"><button classList={{ on: view() === "studies" }} onClick={() => setView("studies")}>Studies <em>{STUDIES.length}</em></button><button classList={{ on: view() === "themes" }} onClick={() => setView("themes")}>Themes <em>{THEMES.length}</em></button><button classList={{ on: view() === "textures" }} onClick={() => setView("textures")}>Textures <em>{TEXTURES.length}</em></button><Show when={canRank()}><button classList={{ on: view() === "ranking" }} onClick={() => setView("ranking")}>Your ranking <em>{order().length + terrible().length}</em></button></Show></div>
        <div class="groups"><For each={view() === "studies" ? groups() : []}>{([g, n]) => <button classList={{ on: group() === g }} onClick={() => setGroup(g)}>{g} <em>{n}</em></button>}</For></div>
      </nav></Show>
      <Show when={view() === "studies"} fallback={view() === "themes" ? <Themes w={w()} /> : view() === "ranking" ? <Ranking /> : <Survey />}><Grid tiles={tiles()} w={w()} want={w() < 700 ? 210 : 290} lines={lines()} say={(k, l) => setLines((o) => ({ ...o, [k]: l }))} /></Show>
    </main>);
}

/** Rows of equal height that fill the width, so nothing moves when a drawing arrives. Cards keep their drawing when the order changes, and slide. */
export function Grid(p: { tiles: Tile[]; w: number; want: number; lines: Record<string, string>; say: (k: string, l: string) => void }) {
  let box!: HTMLDivElement;
  const spots = createMemo(() => { const m = new Map<string, { x: number; y: number; w: number; h: number }>(); let y = 0; for (const r of model() ? justify(p.tiles, model()!, p.w, p.want) : []) { let x = 0; for (const c of r.ts) { m.set(c.t.key, { x, y, w: c.w, h: r.h }); x += c.w + 14; } y += r.h + 87; } return { m, y }; }), at = (k: string) => spots().m.get(k) ?? { x: 0, y: 0, w: 0, h: 0 };
  slide(() => box, spots);
  return <div ref={box} class="grid" style={{ height: `${spots().y}px` }}><For each={model() ? p.tiles : []}>{(t) => <Card t={t} x={at(t.key).x} y={at(t.key).y} w={at(t.key).w} h={at(t.key).h} say={p.say} line={p.lines[t.key]} />}</For></div>;
}
export function Card(p: { t: Tile; x: number; y: number; w: number; h: number; line?: string; say: (k: string, l: string) => void }) {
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
    <div class="card" style={{ width: `${p.w}px`, left: `${p.x}px`, top: `${p.y}px` }}><button ref={root} onClick={() => { if (p.t.picks) { setPicks(p.t.picks); setLayout("strips"); } open(p.t.study, p.t.tex); }}>
      <span class="art" style={{ height: `${p.h}px` }}><canvas ref={cv} classList={{ in: ready() }} /><Show when={bad()}><span class="bad">This one could not be drawn for this picture.</span></Show></span>
      <b>{p.t.name}</b><span class="line">{p.line ?? p.t.study.says}</span>
    </button><Show when={canRank() && !p.t.picks}><RankButton id={idOf(p.t.study.id, p.t.tex)} /></Show></div>);
}

/** Sorts a display into OK or Terrible. Once it has a place: minus is worse, plus is better, and the middle takes it out. */
export function RankButton(p: { id: string }) {
  const g = () => groupOf(p.id), l = () => (g() ? ranks()[g()!] : []), n = () => l().indexOf(p.id) + 1;
  return <div class="rank" classList={{ on: g() === "order", awful: g() === "bad" }}><Show when={g()} fallback={<><button class="vote" title="Add to the end of OK" onClick={() => place(p.id, "order")}>OK</button><button class="vote" title="Send to the very end" onClick={() => place(p.id, "bad")}>Terrible</button></>}>
    <button aria-label="One place down" title="One place down" disabled={n() === l().length} onClick={() => bump(p.id, false)}>−</button><button class="n" aria-label={`${g() === "bad" ? "Terrible" : "OK"}, number ${n()}. Take it out`} title="Take out of your ranking" onClick={() => unrank(p.id)}>{g() === "bad" ? "Terrible " : "#"}{n()}</button><button aria-label="One place up" title="One place up" disabled={n() === 1} onClick={() => bump(p.id, true)}>+</button>
  </Show></div>;
}
