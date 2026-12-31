import { createSignal } from "solid-js";
import { PICTURE, STUDIES, studyBy } from "./studies/index.ts";
import { BLOG } from "./blog.ts";
import lineup from "./lineup.json";
import { say } from "./state.ts";
import { texture } from "./textures.ts";
/** The same ranking whatever picture is open. A display is a study, or a study in one texture: "blot" or "blot-riso". */
type Ranks = { order: string[]; bad: string[] };
export type Group = keyof Ranks;
export const [ranks, setRanks] = createSignal<Ranks>(BLOG ? { order: lineup.order, bad: [] } : { order: [], bad: [] });
/** OK, best first. */
export const order = () => ranks().order;
/** Terrible, worst last. */
export const bad = () => ranks().bad;
export const [notes, setNotes] = createSignal<Record<string, string>>({});
export const [canRank, setCanRank] = createSignal(false);
export const [saved, setSaved] = createSignal("");
export const idOf = (study: string, tex?: string) => (tex ? `${study}-${tex}` : study);
export const display = (id: string) => { const [s, t] = id.split("-"), study = studyBy(s); return study && { study, tex: t, name: t ? `${study.name}, ${texture(t)?.name.toLowerCase()}` : study.name }; };
const load = async () => { const r = await fetch("/api/feedback"); if (!r.ok || !r.headers.get("content-type")?.includes("json")) throw 0; const f = await r.json(); setRanks({ order: f.order, bad: f.bad }); setNotes(f.notes); setCanRank(true); };
if (!BLOG && /^https?:/.test(location.protocol)) load().catch(() => {});
let line: Promise<unknown> = Promise.resolve();
const send = (o: object, id = "") => { line = line.then(async () => { const r = await fetch("/api/feedback", { method: "POST", body: JSON.stringify(o), keepalive: true }); if (!r.ok) throw 0; setSaved(id); setTimeout(() => setSaved((s) => (s === id ? "" : s)), 1400); }).catch(() => say("That was not saved. Is the local server running?")); };
const put = (r: Ranks) => { const at = document.activeElement as HTMLElement | null; setRanks(r); if (at?.isConnected) at.focus({ preventScroll: true }); send(r, "order"); }; // a moved element loses focus
const without = (id: string): Ranks => ({ order: order().filter((x) => x !== id), bad: bad().filter((x) => x !== id) });
export const groupOf = (id: string): Group | undefined => (order().includes(id) ? "order" : bad().includes(id) ? "bad" : undefined);
/** Puts a display in a group, at the end unless told where. The end of Terrible is the worst. */
export const place = (id: string, g: Group, at = 1e9) => { const r = without(id); r[g].splice(Math.max(0, at), 0, id); put(r); };
/** Plus is one place better, minus one place worse, inside its group. */
export const bump = (id: string, better: boolean) => { const g = groupOf(id); if (g) place(id, g, ranks()[g].indexOf(id) + (better ? -1 : 1)); };
export const unrank = (id: string) => put(without(id));
/** OK first, then everything unranked, then Terrible. */
export const byRank = <T>(l: T[], id: (t: T) => string | undefined): T[] => { const at = new Map([...order().map((x, i) => [x, i] as const), ...bad().map((x, i) => [x, 2e9 + i] as const)]), r = (t: T) => at.get(id(t) ?? "") ?? 1e9; return [...l].sort((a, b) => r(a) - r(b)); };
/** The studies in the order the wall shows them, Terrible last. */
export const wall = () => { const b = new Set(bad()); return [...STUDIES.filter((s) => !b.has(s.id)), ...STUDIES.filter((s) => b.has(s.id))]; };
/** What Previous and Next step through: the picture by itself, then the wall. */
export const inOrder = () => [PICTURE, ...wall()];
const wait = new Map<string, number>();
const flush = (id: string) => { if (!wait.has(id)) return; clearTimeout(wait.get(id)); wait.delete(id); send({ note: { id, text: notes()[id] ?? "" } }, id); };
export const comment = (id: string, text: string) => { setNotes({ ...notes(), [id]: text }); clearTimeout(wait.get(id)); wait.set(id, window.setTimeout(() => flush(id), 500)); };
export const done = () => [...wait.keys()].forEach(flush);
addEventListener("pagehide", () => [...wait.keys()].forEach((id) => { const text = notes()[id] ?? ""; clearTimeout(wait.get(id)); wait.delete(id); void fetch("/api/feedback", { method: "POST", body: JSON.stringify({ note: { id, text } }), keepalive: true }); }));
