import { batch, createEffect, createMemo, createRoot, createSignal } from "solid-js";
import { createStore } from "solid-js/store";
import { SETS, dress } from "./inks.ts";
import type { Lay, Plate, Step } from "./plate.ts";
import { PLATES } from "./plates/index.ts";
import { apart, rgb, type Look } from "./press.ts";
import type { Mark } from "./shapes.ts";

export type Setting = "cover" | "border";
/** The sheet, or one of the things you can open from its label. */
export type View = "sheet" | "book" | "inks" | "block" | "layers" | "keep";
const VIEWS: View[] = ["sheet", "book", "inks", "block", "layers", "keep"];
const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) && Number.isFinite(+q.get(k)!) ? +q.get(k)! : d);
export function kept<T>(k: string, d: T): T { try { return (JSON.parse(localStorage.getItem(`pattern-studies.${k}`) ?? "null") as T | null) ?? d; } catch { return d; } }
export const keep = (k: string, v: unknown) => localStorage.setItem(`pattern-studies.${k}`, JSON.stringify(v));
export const fresh = (p: Plate): Look => ({ step: "own", turn: 0, pull: [1, 0, 0, 1], across: p.across, lay: p.lay ?? "flat", reg: p.traced ? 0 : 0.25, wear: p.traced ? 0.12 : 0.4, cut: p.traced ? 0 : 0.35, inks: [...p.inks] });

/** Blocks you started, and the cuts you made in any block. This browser keeps both. */
export const [own, setOwn] = createSignal<Plate[]>(kept("own", []));
type Edit = { marks?: Mark[]; inks?: string[] };
const [cuts, setCuts] = createSignal<Record<string, Edit>>(Object.fromEntries(Object.entries(kept<Record<string, Edit | Mark[]>>("cuts", {})).map(([k, v]) => [k, Array.isArray(v) ? { marks: v } : v])));
export const all = createRoot(() => createMemo(() => [...PLATES, ...own()]));
const made = new WeakMap<Edit, Plate>();
/** A plate with your cuts and your inks in it. */
export function cutOf(p: Plate): Plate { const e = cuts()[p.id]; if (!e) return p; let c = made.get(e); if (!c) made.set(e, (c = { ...p, ...e })); return c; }

const first = all().find((p) => p.id === q.get("p")) ?? PLATES[0], base = fresh(cutOf(first)), pulls = q.get("m")?.split("_").map(Number), codes = q.get("i")?.split("-").map((c) => `#${c}`);
export const [look, setLook] = createStore<Look>({ ...base, step: (q.get("s") as Step) ?? base.step, lay: (q.get("l") as Lay) ?? base.lay, turn: num("t", 0), pull: pulls?.length === 4 && pulls.every(Number.isFinite) ? (pulls as Look["pull"]) : base.pull, across: num("a", base.across), reg: num("r", base.reg), wear: num("w", base.wear), cut: num("c", base.cut), inks: codes?.length === base.inks.length && codes.every((c) => /^#[0-9a-f]{6}$/.test(c)) ? codes : base.inks });
export const [source, setSource] = createSignal(first);
/** Marks still under your hand, and how many cuts to show while the block is cut again from the start. */
export const [live, setLive] = createSignal<Mark[]>([]);
export const [upTo, setUpTo] = createSignal<number>();
export const plate = createRoot(() => createMemo<Plate>(() => { const p = cutOf(source()), l = live(), n = upTo(); return n !== undefined ? { ...p, marks: p.marks.slice(0, n) } : l.length ? { ...p, marks: [...p.marks, ...l] } : p; }));
export const [setting, setSetting] = createSignal<Setting>(q.get("on") === "border" ? "border" : "cover");
/** The label can be put away. Its lines show the layout, or how the ink prints. */
export const [away, setAway] = createSignal(q.has("bare"));
export type Side = "layout" | "print";
export const [side, setSide] = createSignal<Side>(kept<Side>("side", "layout"));
export const [view, setView] = createSignal<View>(VIEWS.find((v) => v === q.get("v")) ?? "sheet");
/** Goes up each time the sheet should go through the press again, one ink after another. */
export const [run, setRun] = createSignal(0);

let past: { id: string; edit?: Edit; inks: string[] }[] = []; const [undos, setUndos] = createSignal(0); export { undos };
const put = (id: string, e: Edit | undefined) => { const c = { ...cuts() }; if (e) c[id] = e; else delete c[id]; setCuts(c); keep("cuts", c); };
const note = () => { past.push({ id: source().id, edit: cuts()[source().id], inks: [...look.inks] }); if (past.length > 200) past.shift(); setLive([]); setUpTo(undefined); setUndos(past.length); };
/** Puts new marks in the block, and remembers the ones before. With no marks, the block goes back to how it was first cut. */
export function recut(marks: Mark[] | undefined) { batch(() => { note(); const p = source(); put(p.id, marks && { ...cuts()[p.id], marks }); if (!marks && look.inks.length !== p.inks.length) setLook("inks", p.inks.map((c, i) => look.inks[i] ?? c)); }); }
export function undo() { const b = past.pop(); if (b) batch(() => { setUpTo(undefined); put(b.id, b.edit); setLook("inks", b.inks); setUndos(past.length); }); }
/** The most inks the press can hold, with the paper. */
export const FULL = 7;
export function addInk(c: string) { if (look.inks.length >= FULL) return; batch(() => { note(); const p = cutOf(source()); put(p.id, { ...cuts()[p.id], inks: [...p.inks, c] }); setLook("inks", [...look.inks, c]); }); }
/** An ink can go when you added it and nothing is cut in it. */
export const spare = (i: number) => { const p = source(), least = p.id.startsWith("own-") ? 2 : p.inks.length; return i > 0 && i >= least && !cutOf(p).marks.some((k) => k.i === i); };
export function dropInk(i: number) { if (!spare(i)) return; batch(() => { note(); const p = cutOf(source()), less = (l: string[]) => l.filter((_, k) => k !== i); put(p.id, { marks: p.marks.map((k) => (k.i > i ? { ...k, i: k.i - 1 } : k)), inks: less(p.inks) }); setLook("inks", less(look.inks)); }); }
/** Changes an ink. A block of your own keeps the change. */
export function paint(i: number, c: string) { batch(() => { const p = cutOf(source()); if (p.id.startsWith("own-")) put(p.id, { ...cuts()[p.id], inks: p.inks.map((o, k) => (k === i ? c : o)) }); setLook("inks", i, c); }); }
export const changed = () => !!cuts()[source().id];
const clearPast = () => { past = []; setUndos(0); };

/** Puts a plate on the press. How the page is set stays, and so does how the ink prints if you changed it; the rest is the plate's own. */
export function open(p: Plate, to: View = "sheet") { clearPast(); batch(() => { const was = fresh(source()), f = fresh(cutOf(p)), { reg, wear, cut } = look, mine = reg !== was.reg || wear !== was.wear || cut !== was.cut; setLive([]); setUpTo(undefined); setSource(p); setLook(mine ? { ...f, reg, wear, cut } : f); setView(to); if (to !== "block") setRun((n) => n + 1); }); }
/** A bare block in the inks on the press now, with a few more if there are not many. If you left one bare, you get that one. */
export function blank() {
  const left = own().find((p) => !cutOf(p).marks.length); if (left) return open(left, "block");
  const inks = [...look.inks]; while (inks.length < 4) inks.push(SETS.flatMap((s) => s.inks).reduce((a, c) => { const far = (q: string) => Math.min(...inks.map((o) => apart(rgb(o), rgb(q)))); return far(c) > far(a) ? c : a; }));
  const n = own().reduce((a, p) => Math.max(a, +p.id.slice(4)), 0) + 1, p: Plate = { id: `own-${n}`, name: n > 1 ? `My block ${n}` : "My block", by: "Cut by you", w: 200, h: 200, inks, marks: [], across: 5 }; setOwn([...own(), p]); keep("own", own()); open(p, "block");
}
export const number = createRoot(() => createMemo(() => all().findIndex((p) => p.id === source().id) + 1));
export const go = (d: number) => open(all()[(number() - 1 + d + all().length) % all().length], view() === "block" ? "block" : "sheet");
export function wear(inks: string[]) { batch(() => { setLook("inks", [...inks]); setView("sheet"); setRun((n) => n + 1); }); }
/** Every set this plate can be printed in: its own, the mixed sets, then the inks of the other plates. */
export function dresses(): { name: string; inks: string[] }[][] { const p = cutOf(source()); return [[{ name: "Its own inks", inks: p.inks }, ...SETS.map((s) => ({ name: s.name, inks: dress(p.inks, s.inks) }))], PLATES.filter((o) => o.id !== p.id && o.inks.length >= p.inks.length).map((o) => ({ name: o.name, inks: dress(p.inks, o.inks) }))]; }
/** Prints the same block in the next set of inks. */
export function reink() { const l = dresses()[0], now = look.inks.join(), i = l.findIndex((s) => s.inks.join() === now); setLook("inks", [...l[(i + 1) % l.length].inks]); setRun((n) => n + 1); }
export function reset() { batch(() => { setLook(fresh(cutOf(source()))); setRun((n) => n + 1); }); }

let later = 0;
createRoot(() => createEffect(() => {
  const p = cutOf(source()), b = fresh(p), u = new URLSearchParams({ p: p.id }), r = (v: number) => String(+v.toFixed(3)), put = (k: string, v: number, d: number) => { if (Math.abs(v - d) > 1e-3) u.set(k, r(v)); };
  if (look.step !== b.step) u.set("s", look.step); if (look.lay !== b.lay) u.set("l", look.lay);
  put("t", look.turn, 0); if (look.pull.join() !== "1,0,0,1") u.set("m", look.pull.map((v) => +v.toFixed(5)).join("_")); put("a", look.across, b.across); put("r", look.reg, b.reg); put("w", look.wear, b.wear); put("c", look.cut, b.cut);
  if (look.inks.join() !== b.inks.join()) u.set("i", look.inks.map((c) => c.slice(1)).join("-")); if (setting() !== "cover") u.set("on", setting()); if (away()) u.set("bare", "1"); keep("side", side()); if (view() !== "sheet") u.set("v", view());
  const s = `?${u}`; clearTimeout(later); later = window.setTimeout(() => history.replaceState(null, "", s), 200);
}));
