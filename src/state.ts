import { batch, createEffect, createMemo, createRoot, createSignal } from "solid-js";
import { createStore } from "solid-js/store";
import { SETS, dress } from "./inks.ts";
import type { Lay, Plate, Step } from "./plate.ts";
import { PLATES } from "./plates/index.ts";
import type { Look } from "./press.ts";
import type { Mark } from "./shapes.ts";

export type Setting = "cover" | "border" | "sheet";
/** The sheet, or one of the things you can open from its label. */
export type View = "sheet" | "book" | "inks" | "block" | "layers" | "keep";
const VIEWS: View[] = ["sheet", "book", "inks", "block", "layers", "keep"];
const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) && Number.isFinite(+q.get(k)!) ? +q.get(k)! : d);
export function kept<T>(k: string, d: T): T { try { return (JSON.parse(localStorage.getItem(`pattern-studies.${k}`) ?? "null") as T | null) ?? d; } catch { return d; } }
export const keep = (k: string, v: unknown) => localStorage.setItem(`pattern-studies.${k}`, JSON.stringify(v));
export const fresh = (p: Plate): Look => ({ step: "own", turn: 0, pull: [1, 0, 0, 1], across: p.across, lay: p.lay ?? "flat", reg: 0.25, wear: 0.4, cut: 0.35, inks: [...p.inks] });

/** Blocks you started, and the cuts you made in any block. This browser keeps both. */
export const [own, setOwn] = createSignal<Plate[]>(kept("own", []));
const [cuts, setCuts] = createSignal<Record<string, Mark[]>>(kept("cuts", {}));
export const all = createRoot(() => createMemo(() => [...PLATES, ...own()]));
const made = new WeakMap<Mark[], Plate>();
/** A plate with your cuts in it. */
export function cutOf(p: Plate): Plate { const m = cuts()[p.id]; if (!m) return p; let c = made.get(m); if (!c) made.set(m, (c = { ...p, marks: m })); return c; }

const first = all().find((p) => p.id === q.get("p")) ?? PLATES[0], base = fresh(first), pulls = q.get("m")?.split("_").map(Number), codes = q.get("i")?.split("-").map((c) => `#${c}`);
export const [look, setLook] = createStore<Look>({ ...base, step: (q.get("s") as Step) ?? base.step, lay: (q.get("l") as Lay) ?? base.lay, turn: num("t", 0), pull: pulls?.length === 4 && pulls.every(Number.isFinite) ? (pulls as Look["pull"]) : base.pull, across: num("a", base.across), reg: num("r", base.reg), wear: num("w", base.wear), cut: num("c", base.cut), inks: codes?.length === base.inks.length && codes.every((c) => /^#[0-9a-f]{6}$/.test(c)) ? codes : base.inks });
export const [source, setSource] = createSignal(first);
/** Marks still under your hand, and how many cuts to show while the block is cut again from the start. */
export const [live, setLive] = createSignal<Mark[]>([]);
export const [upTo, setUpTo] = createSignal<number>();
export const plate = createRoot(() => createMemo<Plate>(() => { const p = cutOf(source()), l = live(), n = upTo(); return n !== undefined ? { ...p, marks: p.marks.slice(0, n) } : l.length ? { ...p, marks: [...p.marks, ...l] } : p; }));
export const [setting, setSetting] = createSignal<Setting>((q.get("on") as Setting) ?? "cover");
export const [view, setView] = createSignal<View>(VIEWS.find((v) => v === q.get("v")) ?? "sheet");
/** Goes up each time the sheet should go through the press again, one ink after another. */
export const [run, setRun] = createSignal(0);

let past: { id: string; marks: Mark[] | undefined }[] = []; const [undos, setUndos] = createSignal(0); export { undos };
const put = (id: string, m: Mark[] | undefined) => { const c = { ...cuts() }; if (m) c[id] = m; else delete c[id]; setCuts(c); keep("cuts", c); };
/** Puts new marks in the block, and remembers the ones before. */
export function recut(m: Mark[] | undefined) { const id = source().id; past.push({ id, marks: cuts()[id] }); if (past.length > 200) past.shift(); batch(() => { setLive([]); setUpTo(undefined); put(id, m); setUndos(past.length); }); }
export function undo() { const b = past.pop(); if (b) batch(() => { setUpTo(undefined); put(b.id, b.marks); setUndos(past.length); }); }
export const changed = () => !!cuts()[source().id];
const clearPast = () => { past = []; setUndos(0); };

/** Puts a plate on the press. How the ink prints and how the page is set stay; the block and its inks are the plate's own. */
export function open(p: Plate, to: View = "sheet") { clearPast(); batch(() => { const { reg, wear, cut } = look; setLive([]); setUpTo(undefined); setSource(p); setLook({ ...fresh(p), reg, wear, cut }); setView(to); setRun((n) => n + 1); }); }
/** A bare block in the inks on the press now. */
export function blank() { const n = own().reduce((a, p) => Math.max(a, +p.id.slice(4)), 0) + 1, p: Plate = { id: `own-${n}`, name: n > 1 ? `My block ${n}` : "My block", by: "Cut by you", w: 200, h: 200, inks: [...look.inks], marks: [], across: 5 }; setOwn([...own(), p]); keep("own", own()); open(p, "block"); }
export const number = createRoot(() => createMemo(() => all().findIndex((p) => p.id === source().id) + 1));
export const go = (d: number) => open(all()[(number() - 1 + d + all().length) % all().length], view() === "block" ? "block" : "sheet");
export function wear(inks: string[]) { batch(() => { setLook("inks", [...inks]); setView("sheet"); setRun((n) => n + 1); }); }
/** Every set this plate can be printed in: its own, the mixed sets, then the inks of the other plates. */
export function dresses(): { name: string; inks: string[] }[][] { const p = source(); return [[{ name: "Its own inks", inks: p.inks }, ...SETS.map((s) => ({ name: s.name, inks: dress(p.inks, s.inks) }))], PLATES.filter((o) => o.id !== p.id && o.inks.length >= p.inks.length).map((o) => ({ name: o.name, inks: dress(p.inks, o.inks) }))]; }
/** Prints the same block in the next set of inks. */
export function reink() { const l = dresses()[0], now = look.inks.join(), i = l.findIndex((s) => s.inks.join() === now); setLook("inks", [...l[(i + 1) % l.length].inks]); setRun((n) => n + 1); }
export function reset() { batch(() => { setLook(fresh(source())); setRun((n) => n + 1); }); }

let later = 0;
createRoot(() => createEffect(() => {
  const p = source(), b = fresh(p), u = new URLSearchParams({ p: p.id }), r = (v: number) => String(+v.toFixed(3)), put = (k: string, v: number, d: number) => { if (Math.abs(v - d) > 1e-3) u.set(k, r(v)); };
  if (look.step !== b.step) u.set("s", look.step); if (look.lay !== b.lay) u.set("l", look.lay);
  put("t", look.turn, 0); if (look.pull.join() !== "1,0,0,1") u.set("m", look.pull.map((v) => +v.toFixed(5)).join("_")); put("a", look.across, b.across); put("r", look.reg, b.reg); put("w", look.wear, b.wear); put("c", look.cut, b.cut);
  if (look.inks.join() !== b.inks.join()) u.set("i", look.inks.map((c) => c.slice(1)).join("-")); if (setting() !== "cover") u.set("on", setting()); if (view() !== "sheet") u.set("v", view());
  const s = `?${u}`; clearTimeout(later); later = window.setTimeout(() => history.replaceState(null, "", s), 200);
}));
