import { batch, createEffect, createMemo, createRoot, createSignal, on } from "solid-js";
import { createStore } from "solid-js/store";
import { SETS, dress } from "./inks.ts";
import type { Lay, Plate, Step } from "./plate.ts";
import { PLATES } from "./plates/index.ts";
import { apart, rgb, type Look } from "./press.ts";
import type { Mark } from "./shapes.ts";
import { track } from "../../track.ts";

export type Setting = "cover" | "border";
/** The sheet, or one of the things you can open from its label. */
export type View = "sheet" | "book" | "inks" | "block" | "layers" | "keep" | "original";
const VIEWS: View[] = ["sheet", "book", "inks", "block", "layers", "keep", "original"];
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
export const [view, setView] = createSignal<View>(VIEWS.find((v) => v === q.get("v") && (v !== "original" || first.traced)) ?? "sheet");
/** Goes up each time the sheet should go through the press again, one ink after another. */
export const [run, setRun] = createSignal(0);

const put = (id: string, e: Edit | undefined) => { const c = { ...cuts() }; if (e) c[id] = e; else delete c[id]; setCuts(c); keep("cuts", c); }, clean = () => { setLive([]); setUpTo(undefined); };
/** Puts new marks in the block, and remembers the ones before. With no marks, the block goes back to how it was first cut. */
export function recut(marks: Mark[] | undefined) { batch(() => { clean(); const p = source(); put(p.id, marks && { ...cuts()[p.id], marks }); if (!marks && look.inks.length !== p.inks.length) { setLook("inks", p.inks.map((c, i) => look.inks[i] ?? c)); still(); } }); }
/** The most inks the press can hold, with the paper. */
export const FULL = 7;
export function addInk(c: string) { if (look.inks.length >= FULL) return; batch(() => { clean(); const p = cutOf(source()); put(p.id, { ...cuts()[p.id], inks: [...p.inks, c] }); setLook("inks", [...look.inks, c]); still(); }); }
/** An ink can go when you added it and nothing is cut in it. */
export const spare = (i: number) => { const p = source(), least = p.id.startsWith("own-") ? 2 : p.inks.length; return i > 0 && i >= least && !cutOf(p).marks.some((k) => k.i === i); };
export function dropInk(i: number) { if (!spare(i)) return; batch(() => { clean(); const p = cutOf(source()), less = (l: string[]) => l.filter((_, k) => k !== i); put(p.id, { marks: p.marks.map((k) => (k.i > i ? { ...k, i: k.i - 1 } : k)), inks: less(p.inks) }); setLook("inks", less(look.inks)); still(); }); }
/** Changes an ink. A block of your own keeps the change. */
export function paint(i: number, c: string) { batch(() => { const p = cutOf(source()); if (p.id.startsWith("own-")) put(p.id, { ...cuts()[p.id], inks: p.inks.map((o, k) => (k === i ? c : o)) }); setLook("inks", i, c); if (p.id.startsWith("own-")) still(); else hold([...look.inks]); }); }
export const changed = () => !!cuts()[source().id];

/** The set of inks that you chose. It stays on the press when the pattern changes. `inks` is how it lay on the plate `id`, and "as it was" puts it away. */
type Worn = { id: string; inks: string[]; set: string[] };
export const [worn, setWorn] = createSignal<Worn | undefined>((() => { const w = kept<Worn | null>("worn", null), now = look.inks.join(), id = source().id; return w?.set?.length && (w.id === id ? w.inks : dress(base.inks, w.set)).join() === now ? w : now === base.inks.join() ? undefined : { id, inks: [...look.inks], set: [...look.inks] }; })());
const hold = (set: string[] | undefined) => setWorn(set && look.inks.join() !== cutOf(source()).inks.join() ? { id: source().id, inks: [...look.inks], set: [...set] } : undefined);
/** An ink was added, or taken out, or changed in a block of your own: what you chose for this plate keeps up. */
const still = () => { const w = worn(); if (w?.id === source().id) setWorn({ ...w, inks: [...look.inks] }); };
/** The inks that a plate goes on the press with. A block of your own has the inks that you cut it for. */
export function inksFor(p: Plate): string[] { const c = cutOf(p), w = worn(); return !w ? c.inks : w.id === p.id && w.inks.length === c.inks.length ? w.inks : p.id.startsWith("own-") ? c.inks : dress(c.inks, w.set); }
/** Puts a plate on the press. How the page is set stays, and so do the inks you chose, and how the ink prints if you changed it; the rest is the plate's own. */
export function open(p: Plate, to: View = "sheet") { batch(() => { const was = fresh(source()), f = { ...fresh(cutOf(p)), inks: [...inksFor(p)] }, { reg, wear, cut } = look, mine = reg !== was.reg || wear !== was.wear || cut !== was.cut; setLive([]); setUpTo(undefined); setSource(p); setLook(mine ? { ...f, reg, wear, cut } : f); setView(to); if (to === "sheet") setRun((n) => n + 1); }); }
/** A bare block in the inks on the press now, with a few more if there are not many. If you left one bare, you get that one. */
export function blank() {
  const left = own().find((p) => !cutOf(p).marks.length); if (left) return open(left, "block");
  const inks = [...look.inks]; while (inks.length < 4) inks.push(SETS.flatMap((s) => s.inks).reduce((a, c) => { const far = (q: string) => Math.min(...inks.map((o) => apart(rgb(o), rgb(q)))); return far(c) > far(a) ? c : a; }));
  const n = own().reduce((a, p) => Math.max(a, +p.id.slice(4)), 0) + 1, p: Plate = { id: `own-${n}`, name: n > 1 ? `My block ${n}` : "My block", by: "Cut by you", w: 200, h: 200, inks, marks: [], across: 5 }; setOwn([...own(), p]); keep("own", own()); as("block_new"); open(p, "block");
}
export const number = createRoot(() => createMemo(() => all().findIndex((p) => p.id === source().id) + 1));
/** The plate before or after. The editor stays open, and so do the originals, which only the traced plates have. */
export const go = (d: number) => { const v = view(), l = all(); let i = number() - 1; do i = (i + d + l.length) % l.length; while (v === "original" && !l[i].traced); as(d > 0 ? "pattern_next" : "pattern_previous", id(l[i])); open(l[i], v === "block" || v === "original" ? v : "sheet"); };
type Dress = { name: string; inks: string[]; set?: string[] };
export function wear(s: Dress) { as("palette_pick", s.name); batch(() => { setLook("inks", [...s.inks]); hold(s.set); setView("sheet"); setRun((n) => n + 1); }); }
/** Every set this plate can be printed in: its own, the mixed sets, then the inks of the other plates. */
export function dresses(): Dress[][] { const p = cutOf(source()); return [[{ name: "Its own inks", inks: p.inks }, ...SETS.map((s) => ({ name: s.name, inks: dress(p.inks, s.inks), set: s.inks }))], PLATES.filter((o) => o.id !== p.id && o.inks.length >= p.inks.length).map((o) => ({ name: o.name, inks: dress(p.inks, o.inks), set: o.inks }))]; }
/** Prints the same block in the next set of inks. */
export function reink() { const l = dresses()[0], now = look.inks.join(), s = l[(l.findIndex((s) => s.inks.join() === now) + 1) % l.length]; as("ink_shuffle", s.name); batch(() => { setLook("inks", [...s.inks]); hold(s.set); setRun((n) => n + 1); }); }
/** Puts the chosen inks away, so every plate has its own again. */
export function bare() { as("palette_clear"); batch(() => { setWorn(undefined); setLook("inks", [...cutOf(source()).inks]); }); }
export function reset() { as("reset"); batch(() => { setWorn(undefined); setLook(fresh(cutOf(source()))); setRun((n) => n + 1); }); }

// One list of steps to take back, for every view. A step is what the press looked like: the plate, your cuts in it, the inks and the settings. One pull of a line or one roll of the wheel is one step.
type Snap = { p: Plate; edit?: Edit; look: Look; setting: Setting; worn?: Worn };
const snap = (): Snap => ({ p: source(), edit: cuts()[source().id], look: { ...look, pull: [...look.pull], inks: [...look.inks] }, setting: setting(), worn: worn() });
const NUMS = ["turn", "pull", "across", "reg", "wear", "cut"] as const;
/** What differs between two steps, by name. */
function differs(a: Snap, b: Snap): string[] {
  const o: string[] = NUMS.filter((k) => String(a.look[k]) !== String(b.look[k])); for (const k of ["step", "lay"] as const) if (a.look[k] !== b.look[k]) o.push(k);
  if (a.p.id !== b.p.id) o.push("plate"); else if (a.edit?.marks !== b.edit?.marks) o.push("marks"); if (a.look.inks.join() !== b.look.inks.join() || String(a.edit?.inks) !== String(b.edit?.inks) && a.p.id === b.p.id) o.push("inks"); if (a.setting !== b.setting) o.push("setting"); return o;
}
let past: Snap[] = [], next: Snap[] = [], now: Snap, hand = { n: 0, down: false, key: false }, last = { what: "", n: -1, t: 0 }; const [undos, setUndos] = createSignal(0), [turned, setTurned] = createSignal(0);
/** How many steps you can take back, and a count that goes up when you take one back. */
export { undos, turned };
let settle = () => {}; /** Ends what still moves on the sheet, so a step is never half a turn. */ export const onHand = (f: () => void) => (settle = f);
/** What to call the next step in Analytics, when the change alone does not say how it was made. It holds until the press of a key or button is over. */
let why: [string, string?] | undefined; const as = (action: string, item?: string) => { why = [action, item]; queueMicrotask(() => (why = undefined)); };
/** Blocks that a person made have no name in Analytics. */
const id = (p: Plate) => (p.id.startsWith("own-") ? "own" : p.id);
const STEPS: Record<string, () => [string, string?]> = { plate: () => ["pattern_open", id(source())], marks: () => ["block_edit", id(source())], inks: () => ["ink_mix"], step: () => ["repeat", look.step], lay: () => ["laid", look.lay], setting: () => ["set_as", setting()], turn: () => ["turn"], pull: () => ["pull"], across: () => ["scale"], reg: () => ["register"], wear: () => ["ink_wear"], cut: () => ["cut"] };
// A step is sent when it is over, so a drag is one event with the value that it ended on.
let told = 0, tell: (() => void) | undefined; const say = (d: string[], joined: boolean) => { clearTimeout(told); if (!joined) tell?.(); const w = why ?? STEPS[["plate", "marks", "step", "lay", "setting", "inks"].find((k) => d.includes(k)) ?? d[0]](); tell = () => { tell = undefined; track("action", ...w); }; const over = () => { if (hand.down) told = window.setTimeout(over, 300); else tell?.(); }; told = window.setTimeout(over, 600); };
addEventListener("pagehide", () => tell?.());
const touch = (down: boolean, key: boolean) => { settle(); hand = { n: hand.n + 1, down, key }; };
addEventListener("pointerdown", () => touch(true, false), true); for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => (hand.down = false), true); addEventListener("keydown", () => touch(false, true), true);
createRoot(() => createEffect(() => {
  const s = snap(), was = now; now = s; if (!was) return; const d = differs(was, s); if (!d.length) return; const what = d.join(), t = performance.now(), soon = t - last.t < 500, whole = d.includes("plate") || d.includes("marks");
  const joined = !whole && what === last.what && (hand.n === last.n ? hand.down || soon : hand.key && soon && d.every((k) => (NUMS as readonly string[]).includes(k))); last = { what, n: hand.n, t };
  say(d, joined); if (!joined) { past.push(was); if (past.length > 200) past.shift(); } next = []; setUndos(past.length);
}));
function back(from: Snap[], to: Snap[]) { settle(); let s = from.pop(); while (s && !differs(s, now).length) s = from.pop(); const q = s; if (q) { to.push(now); now = q; last.what = ""; batch(() => { clean(); put(q.p.id, q.edit); setSource(q.p); setLook({ ...q.look, pull: [...q.look.pull], inks: [...q.look.inks] }); setSetting(q.setting); setWorn(q.worn); setTurned((n) => n + 1); }); } setUndos(past.length); }
export const undo = () => { track("action", "undo"); back(past, next); }, redo = () => { track("action", "redo"); back(next, past); };
/** Takes a step back, or forward with shift, when the keys say so. */
export const undoKey = (e: KeyboardEvent) => { if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return false; e.preventDefault(); if (e.shiftKey) redo(); else undo(); return true; };

createRoot(() => { createEffect(on(view, (v) => { if (v !== "sheet") track("view", v); }, { defer: true })); createEffect(on(away, (a) => track("view", a ? "controls_hidden" : "controls_shown"), { defer: true })); });

let later = 0;
createRoot(() => createEffect(() => {
  const p = cutOf(source()), b = fresh(p), u = new URLSearchParams({ p: p.id }), r = (v: number) => String(+v.toFixed(3)), put = (k: string, v: number, d: number) => { if (Math.abs(v - d) > 1e-3) u.set(k, r(v)); };
  if (look.step !== b.step) u.set("s", look.step); if (look.lay !== b.lay) u.set("l", look.lay);
  put("t", look.turn, 0); if (look.pull.join() !== "1,0,0,1") u.set("m", look.pull.map((v) => +v.toFixed(5)).join("_")); put("a", look.across, b.across); put("r", look.reg, b.reg); put("w", look.wear, b.wear); put("c", look.cut, b.cut);
  if (look.inks.join() !== b.inks.join()) u.set("i", look.inks.map((c) => c.slice(1)).join("-")); if (setting() !== "cover") u.set("on", setting()); if (away()) u.set("bare", "1"); keep("side", side()); keep("worn", worn() ?? null); if (view() !== "sheet") u.set("v", view());
  const s = `?${u}`; clearTimeout(later); later = window.setTimeout(() => history.replaceState(null, "", s), 200);
}));
