import { batch, createMemo, createSignal } from "solid-js";
import { analyze, fit, type Model } from "./analyze.ts";
import { dropWall, know, ask as send } from "./pool.ts";
import { decode, encode } from "./share.ts";
import { STUDIES, studyBy } from "./studies/index.ts";
import { LAYOUTS } from "./studies/survey.ts";
import { texture } from "./textures.ts";
import type { Layout } from "./studies/survey.ts";
import type { Brief } from "./brief.ts";
import { BLOG, count } from "./blog.ts";
import { packBrief, unpackBrief } from "./agent.ts";
import type { Study } from "./study.ts";

export type Item = { id: number; name: string; src: string; own: boolean; thumb?: string; model?: Model };
const files = import.meta.glob<string>("../public/samples/*.jpg", { eager: true, query: "?url", import: "default" });
const thumbs = import.meta.glob<string>("../public/thumbs/*.jpg", { eager: true, query: "?url", import: "default" });
const order = ["plum", "cliffs", "poster", "reef", "fans", "spring", "birds", "harbor", "night", "table", "poppies", "dashboard", "fog"];
let next = 1;
const samples = Object.entries(files).map(([p, src]): Item => ({ id: next++, name: p.split("/").pop()!.replace(".jpg", ""), src, thumb: thumbs[p.replace("samples", "thumbs")], own: false })).sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));

const q = new URLSearchParams(location.search), shared = q.get("c") ? decode(q.get("c")!) : undefined;
export const [items, setItems] = createSignal<Item[]>([...(shared ? [{ id: next++, name: "Shared palette", src: "", own: true, model: shared }] : []), ...samples]);
export const [cur, setCur] = createSignal<Item>();
export const [pair, setPair] = createSignal<number[]>([]); // others used by the studies that take several images
export const [view, setView] = createSignal<"studies" | "themes" | "textures" | "ranking">("studies");
export const [note, setNote] = createSignal("");
export const [stage, setStage] = createSignal<{ study: Study; turn: number; tex?: string; grain: number; picks?: string[]; layout?: Layout; kind?: string }>();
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
  const p = await pixelsOf(src), m = analyze(p.small, it.name); m.px = p.px; it.model = m; know(it.id, m); return it;
}
let want = 0;
export async function choose(it: Item) {
  const n = ++want; dropWall();
  const list = items(), own = list.filter((i) => i.own && i !== it), rest = own.length ? own : [list[(list.indexOf(it) + 1) % list.length]];
  await Promise.all([load(it), ...rest.slice(0, 9).map((i) => load(i))]);
  if (n === want) batch(() => { setPair(rest.slice(0, 9).map((i) => i.id)); setCur(it); });
}
export async function add(list: Iterable<File>) {
  const ok: Item[] = [], bad: string[] = [];
  for (const f of list) { const it: Item = { id: next++, name: f.name.replace(/\.\w+$/, "") || "image", src: "", own: true }; try { await load(it, f); it.src = URL.createObjectURL(f); ok.push(it); } catch { bad.push(f.name); } }
  if (ok.length) { count("color_study_add"); setItems([...ok, ...items()]); await choose(ok[0]); }
  if (bad.length) say(`Can't read ${bad.join(", ")}. Use a JPEG, PNG, WebP or GIF.`);
}
export function drop(it: Item) { const l = items().filter((i) => i !== it); setItems(l); if (cur() === it) void choose(l[0]); }

/** What an agent, or you, said about each picture. The samples come with one. */
const written = import.meta.glob<Brief>("./briefs/*.json", { eager: true, import: "default" });
const [briefs, setBriefs] = createSignal<Record<number, Brief>>(Object.fromEntries(samples.flatMap((s) => { const b = written[`./briefs/${s.name}.json`]; return b ? [[s.id, b]] : []; })));
export const brief = () => (cur() ? briefs()[cur()!.id] : undefined);
export const setBrief = (b: Brief) => cur() && setBriefs({ ...briefs(), [cur()!.id]: b });
export const ask = (a: Parameters<typeof send>[0], wall?: boolean) => send(studyBy(a.study)?.theme ? { ...a, brief: briefs()[a.ids[0]] } : a, wall);
export const model = () => cur()?.model;
export const idsFor = (s: Study) => (cur() ? [cur()!.id, ...(s.many ? pair() : [])] : []);
const HOME = "/tools/color-studies";
export const open = (study: Study, t?: string, turn = 0) => setStage({ study, turn, tex: t, grain: 1, ...(study.dims ? { picks: picks().length ? picks() : undefined, layout: layout() } : {}) });
export const link = createMemo(() => { const m = model(), s = stage(); if (!m) return ""; const p = new URLSearchParams({ c: encode(m) }); if (s) { p.set("s", s.study.id); if (s.turn) p.set("r", String(s.turn)); if (s.tex) p.set("t", s.tex); if (s.picks) p.set("x", s.picks.join(".")); if (s.layout) p.set("l", s.layout); if (s.kind) p.set("k", s.kind); const b = brief(); if (s.study.theme && b) p.set("b", packBrief(b)); } return `${location.origin}${BLOG ? HOME : "/s"}?${p}`; });
export const canLink = /^https?:/.test(location.protocol) && !document.documentElement.hasAttribute("data-artifact") && self === top;
export { STUDIES };
void choose(items()[0]).then(() => { const b = unpackBrief(q.get("b")); if (shared && b) setBrief(b); const s = studyBy(q.get("s")); const x = q.get("x")?.split(".").filter((t) => texture(t)).slice(0, 5), l = LAYOUTS.find(([l]) => l === q.get("l")); if (x?.length) setPicks(x); if (l) setLayout(l[0]); if (shared && s) { open(s, q.get("t") ?? undefined, +(q.get("r") ?? 0) || 0); const k = q.get("k"); if (s.kinds?.some(([id]) => id === k)) setStage({ ...stage()!, kind: k! }); } });
