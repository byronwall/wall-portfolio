import { createSignal } from "solid-js";
import { studyBy } from "./studies/index.ts";
import { say } from "./state.ts";
import { texture } from "./textures.ts";
/** The same ranking whatever picture is open. A display is a study, or a study in one texture: "blot" or "blot-riso". */
export const [order, setOrder] = createSignal<string[]>([]);
export const [notes, setNotes] = createSignal<Record<string, string>>({});
export const [canRank, setCanRank] = createSignal(false);
export const [saved, setSaved] = createSignal("");
export const idOf = (study: string, tex?: string) => (tex ? `${study}-${tex}` : study);
export const display = (id: string) => { const [s, t] = id.split("-"), study = studyBy(s); return study && { study, tex: t, name: t ? `${study.name}, ${texture(t)?.name.toLowerCase()}` : study.name }; };
const load = async () => { const r = await fetch("/api/feedback"); if (!r.ok || !r.headers.get("content-type")?.includes("json")) throw 0; const f = await r.json(); setOrder(f.order); setNotes(f.notes); setCanRank(true); };
if (/^https?:/.test(location.protocol)) load().catch(() => {});
let line: Promise<unknown> = Promise.resolve();
const send = (o: object, id = "") => { line = line.then(async () => { const r = await fetch("/api/feedback", { method: "POST", body: JSON.stringify(o), keepalive: true }); if (!r.ok) throw 0; setSaved(id); setTimeout(() => setSaved((s) => (s === id ? "" : s)), 1400); }).catch(() => say("That was not saved. Is the local server running?")); };
const put = (o: string[]) => { const at = document.activeElement as HTMLElement | null; setOrder(o); if (at?.isConnected) at.focus({ preventScroll: true }); send({ order: o }, "order"); }; // a moved element loses focus
export const place = (id: string, at = order().length) => { const o = order().filter((x) => x !== id); o.splice(Math.max(0, at), 0, id); put(o); };
/** Plus is one place better, minus one place worse. */
export const bump = (id: string, better: boolean) => { const i = order().indexOf(id); if (i >= 0) place(id, i + (better ? -1 : 1)); };
/** Ranked first, best at the top. The rest keep their order. */
export const byRank = <T>(l: T[], id: (t: T) => string | undefined): T[] => { const at = new Map(order().map((x, i) => [x, i])), r = (t: T) => at.get(id(t) ?? "") ?? 1e9; return [...l].sort((a, b) => r(a) - r(b)); };
export const unrank = (id: string) => put(order().filter((x) => x !== id));
export const toggle = (id: string) => (order().includes(id) ? unrank(id) : place(id));
const wait = new Map<string, number>();
const flush = (id: string) => { if (!wait.has(id)) return; clearTimeout(wait.get(id)); wait.delete(id); send({ note: { id, text: notes()[id] ?? "" } }, id); };
export const comment = (id: string, text: string) => { setNotes({ ...notes(), [id]: text }); clearTimeout(wait.get(id)); wait.set(id, window.setTimeout(() => flush(id), 500)); };
export const done = () => [...wait.keys()].forEach(flush);
addEventListener("pagehide", () => [...wait.keys()].forEach((id) => { const text = notes()[id] ?? ""; clearTimeout(wait.get(id)); wait.delete(id); void fetch("/api/feedback", { method: "POST", body: JSON.stringify({ note: { id, text } }), keepalive: true }); }));
