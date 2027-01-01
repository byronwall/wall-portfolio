import { createSignal, For, Match, Show, Switch } from "solid-js";
import { ICONS } from "./Icons.tsx";
import { DOORS, Lines } from "./Label.tsx";
import { DABS } from "./Line.tsx";
import { CARD, reads } from "./press.ts";
import { Shelf } from "./Shelf.tsx";
import { all, blank, go, look, number, paint, plate, reink, reset, setAway, setSide, setView, side, undo, undos, type Side } from "./state.ts";
import { track } from "../../track.ts";

type Tab = Side | "inks" | "more";
const TABS: Tab[] = ["layout", "print", "inks", "more"];
const [open, setOpen] = createSignal(false), [tab, setTab] = createSignal<Tab>(side()), [ink, setInk] = createSignal(1);

/** The label on a phone: a strip with the name and the next plate, and the rest of the controls above it when you ask for them. */
export function Dock() {
  const by = () => plate().short ?? plate().by, now = () => Math.min(ink(), look.inks.length - 1), show = (t: Tab) => { setTab(t); if (t === "layout" || t === "print") setSide(t); };
  return <div class="dock">
    <Show when={open()}>
      <div class="tabs" role="tablist"><For each={TABS}>{(t) => <button class="word" role="tab" aria-selected={tab() === t} onClick={() => show(t)}>{t}</button>}</For></div>
      <div class="panel"><Switch fallback={<Lines side={tab() as Side} />}>
        <Match when={tab() === "inks"}>
          <div class="dabs"><For each={look.inks.map((_, i) => i)}>{(i) => <button aria-label={i ? `Ink ${i}, ${look.inks[i]}` : `Paper, ${look.inks[0]}`} aria-pressed={now() === i} classList={{ bare: !i || reads(look.inks[i], CARD) < 1.6 }} style={{ color: look.inks[i] }} onClick={() => setInk(i)}><svg viewBox="0 0 37 37"><path d={DABS[i % 3]} /></svg></button>}</For></div>
          <Shelf now={look.inks[now()]} to={(c) => paint(now(), c)} />
        </Match>
        <Match when={tab() === "more"}>
          <div class="rest"><button class="door" onClick={() => setView("inks")}>{ICONS.inks()}<i>palettes</i></button><For each={DOORS.filter(([v]) => v !== "book")}>{([v, n]) => <button class="door" disabled={v === "original" && !plate().traced} onClick={() => (v === "new" ? blank() : setView(v))}>{ICONS[v]()}<i>{n}</i></button>}</For></div>
          <div class="ends"><span class="num">No. {number()} of {all().length}</span><button class="word" disabled={!undos()} onClick={undo}>undo</button><button class="word" onClick={reset}>as it was</button><button class="word" onClick={() => setAway(true)}>hide</button></div>
        </Match>
      </Switch></div>
    </Show>
    <div class="name"><h1 classList={{ long: plate().name.length + by().length > 30 }}>{plate().name}</h1><p class="by"><Show when={plate().link} fallback={by()}><a href={plate().link} target="_blank" rel="noreferrer">{by()}</a></Show></p></div>
    <div class="strip"><button class="word turn" aria-label="Plate before" onClick={() => go(-1)}>‹</button><button class="word turn" aria-label="Next plate" onClick={() => go(1)}>›</button><button class="door" onClick={reink}>{ICONS.mix()}<i>shuffle</i></button><button class="door" onClick={() => setView("book")}>{ICONS.book()}<i>patterns</i></button><button class="word" classList={{ open: open() }} aria-expanded={open()} onClick={() => { if (setOpen(!open())) track("view", "adjust"); }}>{open() ? "done" : "adjust"}</button></div>
  </div>;
}
