import { batch, createEffect, createMemo, createRoot, createSignal } from "solid-js";
import { createStore } from "solid-js/store";
import { DRESSES, dress } from "./inks.ts";
import type { Lay, Plate, Step } from "./plate.ts";
import { PLATES } from "./plates/index.ts";
import type { Look } from "./press.ts";

export type Setting = "cover" | "border" | "sheet";
const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) && Number.isFinite(+q.get(k)!) ? +q.get(k)! : d);
export const fresh = (p: Plate): Look => ({ step: "own", turn: 0, slip: 0, drop: 0, across: p.across, lay: p.lay ?? "flat", reg: 0.25, wear: 0.4, cut: 0.35, inks: [...p.inks] });

const first = PLATES.find((p) => p.id === q.get("p")) ?? PLATES[0], base = fresh(first), codes = q.get("i")?.split("-").map((c) => `#${c}`);
export const [look, setLook] = createStore<Look>({ ...base, step: (q.get("s") as Step) ?? base.step, lay: (q.get("l") as Lay) ?? base.lay, turn: num("t", 0), slip: num("x", 0), drop: num("y", 0), across: num("a", base.across), reg: num("r", base.reg), wear: num("w", base.wear), cut: num("c", base.cut), inks: codes?.length === base.inks.length && codes.every((c) => /^#[0-9a-f]{6}$/.test(c)) ? codes : base.inks });
export const [plate, setPlate] = createSignal(first);
export const [setting, setSetting] = createSignal<Setting>((q.get("on") as Setting) ?? "cover");
export const [book, setBook] = createSignal(q.has("book"));
/** Goes up each time the sheet should go through the press again, one ink after another. */
export const [run, setRun] = createSignal(0);
let worn = 0, later = 0;

/** Puts a plate on the press. How the ink prints and how the page is set stay; the block and its inks are the plate's own. */
export function open(p: Plate) { worn = 0; batch(() => { const { reg, wear, cut } = look; setPlate(p); setLook({ ...fresh(p), reg, wear, cut }); setBook(false); setRun((n) => n + 1); }); }
export const number = createMemo(() => PLATES.indexOf(plate()) + 1);
export const go = (d: number) => open(PLATES[(number() - 1 + d + PLATES.length) % PLATES.length]);
/** Prints the same block in the next set of inks. */
export function reink() { worn = (worn + 1) % DRESSES; setLook("inks", dress(plate().inks, worn)); setRun((n) => n + 1); }
export function reset() { worn = 0; batch(() => { setLook(fresh(plate())); setRun((n) => n + 1); }); }

createRoot(() => createEffect(() => {
  const p = plate(), b = fresh(p), u = new URLSearchParams({ p: p.id }), r = (v: number) => String(+v.toFixed(3)), put = (k: string, v: number, d: number) => { if (Math.abs(v - d) > 1e-3) u.set(k, r(v)); };
  if (look.step !== b.step) u.set("s", look.step); if (look.lay !== b.lay) u.set("l", look.lay);
  put("t", look.turn, 0); put("x", look.slip, 0); put("y", look.drop, 0); put("a", look.across, b.across); put("r", look.reg, b.reg); put("w", look.wear, b.wear); put("c", look.cut, b.cut);
  if (look.inks.join() !== b.inks.join()) u.set("i", look.inks.map((c) => c.slice(1)).join("-")); if (setting() !== "cover") u.set("on", setting()); if (book()) u.set("book", "");
  const s = `?${u}`; clearTimeout(later); later = window.setTimeout(() => history.replaceState(null, "", s), 200);
}));

