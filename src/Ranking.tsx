import { createEffect, createMemo, createSignal, For, on, onCleanup, Show } from "solid-js";
import { bump, comment, display, done, groupOf, idOf, notes, place, ranks, saved, unrank, type Group } from "./ranking.ts";
import { slide } from "./slide.ts";
import { size } from "./share.ts";
import { ask, cur, idsFor, model, open, group, STUDIES } from "./state.ts";

const every = [...STUDIES.map((s) => idOf(s.id)), ...STUDIES.flatMap((s) => (s.wears ?? []).map((t) => idOf(s.id, t)))];
/** One order for all pictures. The thumbnails follow the open picture; the ranking does not. */
export function Ranking() {
  const [drag, setDrag] = createSignal<string>(), [over, setOver] = createSignal<{ g: Group; i: number }>(), ols = {} as Record<Group, HTMLOListElement>;
  const rest = createMemo(() => { const r = every.filter((id) => !groupOf(id)); return [...r.filter((id) => notes()[id]), ...r.filter((id) => !notes()[id])]; });
  let pool!: HTMLDivElement; slide(() => pool, rest);
  // The row lifts once the pointer moves; the line shows where it will land, in either group.
  const lift = (e: PointerEvent & { currentTarget: HTMLElement }, id: string) => {
    if (e.button) return; e.preventDefault(); const grip = e.currentTarget, y0 = e.clientY; grip.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => { if (!drag() && Math.abs(m.clientY - y0) < 4) return; setDrag(id); if (m.clientY < 110) scrollBy(0, -14); else if (m.clientY > innerHeight - 50) scrollBy(0, 14); const g: Group = m.clientY >= ols.bad.parentElement!.getBoundingClientRect().top ? "bad" : "order", l = [...ols[g].children], i = l.findIndex((r) => { const b = r.getBoundingClientRect(); return m.clientY < b.top + b.height / 2; }); setOver({ g, i: i < 0 ? l.length : i }); };
    const end = (m: PointerEvent) => { grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", end); grip.removeEventListener("pointercancel", end); if (m.type === "pointercancel") setOver(); land(); };
    grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", end); grip.addEventListener("pointercancel", end);
  };
  const land = () => { const id = drag(), o = over(); setDrag(); setOver(); if (!id || !o) return; const from = ranks()[o.g].indexOf(id); if (from < 0 || (o.i !== from && o.i !== from + 1)) place(id, o.g, from >= 0 && from < o.i ? o.i - 1 : o.i); };
  const List = (q: { g: Group; name: string; empty: string }) => {
    const list = createMemo(() => ranks()[q.g].filter(display)), hit = (i: number) => !!drag() && over()?.g === q.g && over()!.i === i; slide(() => ols[q.g], list);
    return <section classList={{ awful: q.g === "bad" }}>
      <h2>{q.name} <em>{list().length}</em><Show when={q.g === "order"}><small classList={{ on: saved() === "order" }}>Saved</small></Show></h2>
      <Show when={!list().length}><p class="empty" classList={{ target: hit(0) }}>{q.empty}</p></Show>
      <ol ref={ols[q.g]}>
        <For each={list()}>{(id, i) => <li classList={{ held: drag() === id, before: hit(i()), after: hit(list().length) && i() === list().length - 1 }}>
          <div class="grip" title="Drag to move" onPointerDown={(e) => lift(e, id)}><b>{i() + 1}</b><i>⠿</i></div>
          <button class="thumb" aria-label={`Open ${display(id)!.name}`} onClick={() => open(display(id)!.study, display(id)!.tex)}><Thumb id={id} /></button>
          <div class="said"><b>{display(id)!.name}</b><Note id={id} /></div>
          <div class="moves"><button aria-label="One place down" title="One place down" disabled={i() === list().length - 1} onClick={() => bump(id, false)}>−</button><button aria-label="One place up" title="One place up" disabled={!i()} onClick={() => bump(id, true)}>+</button><button class="word" title={q.g === "bad" ? "Move to the end of OK" : "Send to the very end"} onClick={() => place(id, q.g === "bad" ? "order" : "bad")}>{q.g === "bad" ? "OK" : "Terrible"}</button><button class="word" title="Take out of your ranking" onClick={() => unrank(id)}>Out</button></div>
        </li>}</For>
      </ol>
    </section>;
  };
  return (
    <div class="ranking">
      <div><List g="order" name="OK, best first" empty="Press OK on the displays you like. Then drag them, or use + and −, and say why." /><List g="bad" name="Terrible, worst last" empty="Press Terrible on a display to send it to the very end." /></div>
      <section>
        <h2>Not ranked <em>{rest().length}</em></h2>
        <div class="pool" ref={pool}><For each={rest()}>{(id) => <div><button class="thumb" aria-label={`Open ${display(id)!.name}`} onClick={() => open(display(id)!.study, display(id)!.tex)}><Thumb id={id} /></button><b>{display(id)!.name}</b><Show when={notes()[id]}><em>{notes()[id]}</em></Show><div class="sort"><button onClick={() => place(id, "order")}>OK</button><button onClick={() => place(id, "bad")}>Terrible</button></div></div>}</For></div>
      </section>
    </div>);
}
export function Note(p: { id: string }) {
  return <label class="note-in"><textarea rows={2} placeholder="What do you like, or not?" value={notes()[p.id] ?? ""} onInput={(e) => comment(p.id, e.currentTarget.value)} onBlur={done} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") e.currentTarget.blur(); }} /><small classList={{ on: saved() === p.id }}>Saved</small></label>;
}
function Thumb(p: { id: string }) {
  let cv!: HTMLCanvasElement; const d = display(p.id)!;
  createEffect(on([cur, group], () => {
    if (!cur()) return; let live = true, go = false; onCleanup(() => { live = false; io.disconnect(); });
    const io = new IntersectionObserver((e) => { if (!e[0].isIntersecting || go) return; go = true; const z = size(d.study, model()!), k = Math.min(0.5, Math.max(400 / z.w, 260 / z.h)); void ask({ study: d.study.id, ids: idsFor(d.study), turn: 0, scale: k, tex: d.tex }, true).then((o) => { const b = o.bmp!; if (live) { cv.width = 400; cv.height = 260; const q = Math.max(400 / b.width, 260 / b.height); cv.getContext("2d")!.drawImage(b, (400 - b.width * q) / 2, (260 - b.height * q) * 0.4, b.width * q, b.height * q); } b.close(); }, () => {}); }, { rootMargin: "500px" }); io.observe(cv);
  }));
  return <canvas ref={cv} width={400} height={260} />;
}
