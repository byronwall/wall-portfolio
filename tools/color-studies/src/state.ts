import { gradOf, packLine, packStops } from "./grad.ts";
import { batch, createEffect, createMemo, createSignal, on } from "solid-js";
import { analyze, fit, MAX, modelOf, type Model } from "./analyze.ts";
import { fromHex } from "./color.ts";
import { dropWall, know, ask as send } from "./pool.ts";
import { decode, encode, readSet } from "./share.ts";
import { PRINTS, sourceOf, STUDIES, studyBy, type Preset, type Source } from "./studies/index.ts";
import { LAYOUTS } from "./studies/survey.ts";
import { texture } from "./textures.ts";
import type { Layout } from "./studies/survey.ts";
import type { Brief } from "./brief.ts";
import { creditLine } from "./credits.ts";
import { BLOG } from "./blog.ts";
import { track } from "../../track.ts";
import { packBrief, unpackBrief } from "./agent.ts";
import { picture, type Study } from "./study.ts";

export type Item = { id: number; name: string; src: string; own: boolean; of?: string; thumb?: string; model?: Model; flat?: boolean };
const files = import.meta.glob<string>("../public/samples/*.jpg", { eager: true, query: "?url", import: "default" });
const thumbs = import.meta.glob<string>("../public/thumbs/*.jpg", { eager: true, query: "?url", import: "default" });
const order = ["plum", "dance", "cliffs", "market", "violet", "robe", "neon", "poster", "tunnel", "reef", "herakles", "epikouros", "youth", "fans", "river", "doors", "lunch", "spring", "orange", "flowers", "tokyo", "birds", "panels", "mural", "harbor", "night", "table", "poppies", "dashboard", "fog"];
let next = 1;
const samples = Object.entries(files).map(([p, src]): Item => ({ id: next++, name: p.split("/").pop()!.replace(".jpg", ""), src, thumb: thumbs[p.replace("samples", "thumbs")], own: false })).map((i) => ({ ...i, of: i.name })).sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));

const q = new URLSearchParams(location.search), shared = q.get("c") ? decode(q.get("c")!) : undefined;
// A link can say which sample its colors came from, so the picture keeps its credit.
const from = shared && samples.find((s) => s.name === q.get("p"))?.name; if (shared) shared.by = creditLine(from);
/** A link holds a color map, not a picture, so its thumbnail is that map. */
function asUrl(m: Model) { const p = picture(m), c = document.createElement("canvas"); c.width = p.width; c.height = p.height; c.getContext("2d")!.drawImage(p as CanvasImageSource, 0, 0); return c.toDataURL(); }
/** Colors to begin with, for when you have no picture. Written for this tool. */
const PALETTES: [string, string][] = [["dunes", "1d1a2f 5b2a4e b23a48 e9724c f4b860 f9e4c8"], ["deep sea", "06141f 0b3c49 16697a 82c0cc ede7e3 ffa62b"], ["blue press", "0b1a5c 1f3fd6 a9b8f2 f3ead7"], ["woods", "10231c 2f5d43 7fa650 d7cf8b f2ebd3 c8553d"], ["citrus", "17301c 1b998b d7263d ff8c42 ffd23f fff4d6"], ["candy", "2b1a4f 7b4dff ff5fa2 ffb3c7 ffe9d6 35d0ba"], ["clay", "2a1d1a 7a3e2b c26a46 e0a77a efdcc3 56706a"], ["late show", "0a0b14 25275e 6c3bd1 f0387d ff9d3c 8be9fd"]];
export const starters = PALETTES.map(([name, l]) => { let it: Item | undefined; const codes = l.split(" ").map((c) => "#" + c); return { name, codes, item: () => { if (!it) { const m = modelOf(codes.map(fromHex), name); it = { id: next++, name, src: asUrl(m), own: false, model: m, flat: true }; } return it; } }; });
export const [items, setItems] = createSignal<Item[]>([...(shared ? [{ id: next++, name: "From a link", src: asUrl(shared), own: true, of: from, model: shared }] : []), ...samples]);
export const [cur, setCur] = createSignal<Item>();
const [chosen, setChosen] = createSignal<number[]>();
export const MOST = 9;
/** The pictures used by a study that takes several: the ones you chose, else your own, else the first samples. */
export const group = createMemo(() => { const l = items(), own = l.filter((i) => i.own), c = chosen()?.filter((id) => l.some((i) => i.id === id)); return c ?? (own.length > 1 ? own.slice(0, MOST) : [...own, ...l.filter((i) => !i.own)].slice(0, 6)).map((i) => i.id); });
/** Puts a picture in or takes it out. One always stays. */
export const toggle = (it: Item) => { const g = group(); if (!g.includes(it.id)) return g.length < MOST ? setChosen([...g, it.id]) : say(`${MOST} pictures is the most this study takes.`); if (g.length > 1) setChosen(g.filter((id) => id !== it.id)); };
const dark = matchMedia("(prefers-color-scheme: dark)"), [system, setSystem] = createSignal(dark.matches), [asked, setAsked] = createSignal<boolean>(); dark.addEventListener("change", (e) => { setSystem(e.matches); setAsked(); });
/** Whether studies are drawn on a dark ground: like the page, until you choose. */
export const night = () => asked() ?? system();
export const setNight = (v: boolean) => { track("action", "background", v ? "dark" : "light"); setAsked(v); };
export const [shut, setShut] = createSignal(innerWidth < 1500);
export const [big, setBig] = createSignal<"S" | "M" | "L">("S");
/** Shows and saves a study as an art page: with the picture, its colors and their codes. */
export const [page, setPage] = createSignal(false);
type Wall = "studies" | "prints" | "themes" | "ranking";
const [view, putView] = createSignal<Wall>("studies"); export { view };
export const setView = (v: Wall) => { if (v !== view()) track("view", v); putView(v); };
/** Which half of Prints is open: the ones that need only colors, or the ones that need a picture. */
export const [source, setSource] = createSignal<Source>("colors");
let photo: Item | undefined, mine = !!shared || q.has("p"); // mine: you chose this picture, or a link did
/** What each view opens on, until you choose for yourself. */
const first = () => (view() !== "prints" ? samples[0] : source() === "colors" ? starters.find((s) => s.name === "late show")!.item() : samples.find((s) => s.name === "herakles")!);
/** Colors alone make a poor picture, so the second half goes back to the last real one. */
export const startFrom = (s: Source) => { track("action", "start_from", s); setSource(s); if (mine && s === "picture" && cur()?.flat) void choose(photo && items().includes(photo) ? photo : first()); };
export const [note, setNote] = createSignal("");
type Tune = { turn: number; tex?: string; grain: number; set?: Record<string, string> };
export const [stage, setStage] = createSignal<{ study: Study; picks?: string[]; layout?: Layout; from?: string } & Tune>();
/** What you changed on each study. It stays when you go back to the wall or change the picture. */
export const [kept, setKept] = createSignal<Record<string, Tune>>({});
export const tune = (p: Partial<Tune> & { picks?: string[] }) => { const s = stage()!, { study, picks, layout, from: _, ...t } = { ...s, ...p }; batch(() => { setStage({ ...s, ...p }); if (!isPrint(study)) setKept({ ...kept(), [study.id]: t }); }); };
export const [picks, setPicks] = createSignal<string[]>([]);
export const [layout, setLayout] = createSignal<Layout>("strips");
let timer = 0;
export const say = (s: string) => { setNote(s); clearTimeout(timer); timer = window.setTimeout(() => setNote(""), 3200); };

async function pixelsOf(src: Blob | string) {
  const im = typeof src === "string" ? await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }) : await createImageBitmap(src);
  const get = (side: number) => { const { w, h } = fit(im.width, im.height, side), c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true })!; x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, w, h); return { w, h, data: x.getImageData(0, 0, w, h).data }; };
  return { small: get(240), px: get(1000) };
}
async function load(it: Item, src: Blob | string = it.src) {
  if (it.model) { know(it.id, it.model); return it; }
  const p = await pixelsOf(src), m = analyze(p.small, it.name); m.px = p.px; m.by = creditLine(it.of); it.model = m; know(it.id, m); return it;
}
let want = 0;
export async function choose(it: Item, own = true) {
  if (own) mine = true;
  const n = ++want; dropWall(); await load(it); if (n !== want) return;
  // Stops belong to the picture they came from. The line can stay.
  const s = stage(), free = (t: Tune) => { if (!t.set?.stops) return t; const { stops: _, ...set } = t.set; return { ...t, set: Object.keys(set).length ? set : undefined }; };
  batch(() => { if (cur() && cur() !== it) { setKept(Object.fromEntries(Object.entries(kept()).map(([k, t]) => [k, free(t)]))); if (s?.set?.stops) setStage({ ...s, ...free(s) }); } setCur(it); if (!it.flat) photo = it; });
}
export async function add(list: Iterable<File>) {
  const ok: Item[] = [], bad: string[] = [];
  for (const f of list) { const it: Item = { id: next++, name: f.name.replace(/\.\w+$/, "") || "image", src: "", own: true }; try { await load(it, f); it.src = URL.createObjectURL(f); ok.push(it); } catch { bad.push(f.name); } }
  if (ok.length) { track("action", "picture_add"); setChosen(); setItems([...ok, ...items()]); await choose(ok[0]); }
  if (bad.length) track("error", "picture_add"); if (bad.length) say(`Can't read ${bad.join(", ")}. Use a JPEG, PNG, WebP or GIF.`);
}
/** Starts from color codes in some text, with or without the #. Says whether there were enough. */
export async function addColors(s: string) {
  const l = [...new Set([...s.matchAll(/(?:#|\b)([0-9a-f]{6}|(?<=#)[0-9a-f]{3})\b/gi)].map(([, c]) => "#" + (c.length === 3 ? [...c].map((x) => x + x).join("") : c).toLowerCase()))].slice(0, MAX);
  if (l.length < 2) return false;
  const m = modelOf(l.map(fromHex)), it: Item = { id: next++, name: "Your colors", src: asUrl(m), own: true, model: m, flat: true };
  track("action", "colors_add"); setChosen(); setItems([it, ...items()]); setSource("colors"); await choose(it); return true;
}
/** A person picks a picture, or a set of colors. Their own picture has no name in Analytics. */
export const take = (it: Item) => { track("action", it.flat ? "colors_pick" : "picture_pick", it.own ? "own" : it.name); return choose(it); };
export function drop(it: Item) { const l = items().filter((i) => i !== it); setItems(l); if (cur() === it) void choose(l[0]); }

/** What an agent, or you, said about each picture. The samples come with one. */
const written = import.meta.glob<Brief>("./briefs/*.json", { eager: true, import: "default" });
const [briefs, setBriefs] = createSignal<Record<number, Brief>>(Object.fromEntries(samples.flatMap((s) => { const b = written[`./briefs/${s.name}.json`]; return b ? [[s.id, b]] : []; })));
export const brief = () => (cur() ? briefs()[cur()!.id] : undefined);
export const setBrief = (b: Brief) => cur() && setBriefs({ ...briefs(), [cur()!.id]: b });
export const ask = async (a: Parameters<typeof send>[0], wall?: boolean) => { if (a.ids.length > 1) await Promise.all(items().filter((i) => a.ids.includes(i.id)).map((i) => load(i))); return send(studyBy(a.study)?.theme ? { ...a, brief: briefs()[a.ids[0]] } : a, wall); };
export const model = () => cur()?.model;
export const idsFor = (s: Study) => (s.many ? group() : cur() ? [cur()!.id] : []);
const HOME = "/tools/color-studies";
export const isPrint = (s: Study) => PRINTS.includes(s);
/** Opens a card of the Prints wall. */
export const openPreset = (p: Preset) => { track("view", "print", p.name); enterStudy(p.study, p.tex, p.turn, p.set); setStage({ ...stage()!, from: p.name }); };
/** A person opens a study. A link and the Back button use `enterStudy`, which says nothing. */
export const open = (study: Study, t?: string) => { track("view", "study", study.id); enterStudy(study, t); };
const enterStudy = (study: Study, t?: string, turn = 0, set?: Record<string, string>) => setStage({ study, turn, grain: 1, ...(isPrint(study) ? { set } : (kept()[study.id] as Tune | undefined ?? {})), ...(t ? { tex: t } : {}), ...(study.id === "survey" ? { picks: picks().length ? picks() : undefined, layout: layout() } : {}) });
export const link = createMemo(() => { const m = model(), s = stage(); if (!m) return ""; const p = new URLSearchParams({ c: encode(m) }); if (cur()!.of) p.set("p", cur()!.of!); // so the credit travels with it
  if (s) { p.set("s", s.study.id); if (s.turn) p.set("r", String(s.turn)); if (s.tex) p.set("t", s.tex); if (s.picks) p.set("x", s.picks.join(".")); if (s.layout) p.set("l", s.layout); // A link holds no picture, so a gradient carries the stops it found.
  const set = s.study.id === "gradient" ? (() => { const g = gradOf(m, s.set, m.seed + s.turn * 7919); return { ...s.set, line: packLine(g.line), stops: packStops(g.stops), a: String(g.angle), ph: String(Math.round(g.phase * 100)) }; })() : s.set; if (set) p.set("k", Object.entries(set).map((e) => e.join(".")).join("_")); const b = brief(); if (s.study.theme && b) p.set("b", packBrief(b)); } return `${location.origin}${BLOG ? HOME : "/s"}?${p}`; });
export const canLink = /^https?:/.test(location.protocol) && !document.documentElement.hasAttribute("data-artifact") && self === top;
export { STUDIES };
/** Opens the study a link or an address names, with its settings, or closes the one that is open. */
const enter = (q: URLSearchParams) => { const s = studyBy(q.get("s")), x = q.get("x")?.split(".").filter((t) => texture(t)).slice(0, 5), l = LAYOUTS.find(([l]) => l === q.get("l")); if (x?.length) setPicks(x); if (l) setLayout(l[0]); putView(s ? (isPrint(s) ? "prints" : view() === "prints" ? "studies" : view()) : /^(prints|photo)$/.test(q.get("v") ?? "") ? "prints" : view() === "prints" ? "studies" : view()); if (s ? isPrint(s) : q.has("v")) setSource(s ? sourceOf(s) : q.get("v") === "photo" ? "picture" : "colors"); if (!s) return setStage(); batch(() => { enterStudy(s, texture(q.get("t") ?? "") ? q.get("t")! : undefined, +(q.get("r") ?? 0) || 0); const set = readSet(s, q.get("k")); if (Object.keys(set).length) tune({ set }); }); };
// The address follows the sample, the study and the view, so a refresh changes nothing. A picture of your own never goes in it.
const [ready, setReady] = createSignal(false); let leaving = false;
function sync() {
  const s = stage(), it = cur()!, p = new URLSearchParams(), had = new URLSearchParams(location.search).has("s");
  if (it.model && it.model === shared) { p.set("c", q.get("c")!); if (it.of) p.set("p", it.of); } else if (!it.own && mine) p.set("p", it.name);
  if (s) { p.set("s", s.study.id); if (s.turn) p.set("r", String(s.turn)); if (s.tex) p.set("t", s.tex); if (s.picks) p.set("x", s.picks.join(".")); if (s.layout) p.set("l", s.layout); const set = Object.entries(s.set ?? {}); if (set.length) p.set("k", set.map((e) => e.join(".")).join("_")); }
  if (view() === "prints" && !s) p.set("v", source() === "picture" ? "photo" : "prints"); if (big() !== "S") p.set("z", big()); if (asked() !== undefined) p.set("d", asked() ? "1" : "0"); if (page()) p.set("f", "1");
  const to = location.pathname + (p.size ? `?${p}` : "") + location.hash;
  // Opening a study adds a step, so Back closes it. Closing one takes that step back.
  if (!s && had && history.state?.over) { leaving = true; history.back(); } else if (s && !had) history.pushState({ over: true }, "", to); else if (to !== location.pathname + location.search + location.hash) history.replaceState(history.state, "", to);
}
export const address = () => { if (!/^https?:/.test(location.protocol) || self !== top) return; createEffect(on([ready, view, source], () => { if (ready() && !mine && cur() !== first()) void choose(first(), false); })); createEffect(on([ready, cur, stage, view, source, big, asked, page], () => { if (ready() && cur()) sync(); })); addEventListener("popstate", () => { if (!leaving) enter(new URLSearchParams(location.search)); leaving = false; sync(); }); };
{ const z = q.get("z"), d = q.get("d"); if (z === "M" || z === "L") setBig(z); if (q.get("f") === "1") setPage(true); if (d) setAsked(d === "1"); }
if (!mine) { const s = studyBy(q.get("s")); if (s ? isPrint(s) : /^(prints|photo)$/.test(q.get("v") ?? "")) { putView("prints"); setSource(s ? sourceOf(s) : q.get("v") === "photo" ? "picture" : "colors"); } }
void choose((!shared && samples.find((s) => s.name === q.get("p"))) || starters.find((s) => s.name === q.get("p"))?.item() || (mine ? items()[0] : first()), mine).then(() => { const b = unpackBrief(q.get("b")); if (shared && b) setBrief(b); batch(() => { enter(q); setReady(true); }); });
