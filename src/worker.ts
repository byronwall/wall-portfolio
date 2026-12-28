import type { Model } from "./analyze.ts";
import { beside, render, shareCard, stripsOf, withColors } from "./share.ts";
import { canvas, ctxOf, type Pick5 } from "./study.ts";
import { studyBy } from "./studies/index.ts";
import type { Brief } from "./brief.ts";
import { texture } from "./textures.ts";
export type Ask = Pick5 & { brief?: Partial<Brief>; tex?: string; n: number; study: string; ids: number[]; turn: number; scale: number; guess?: [number, number, number][]; as?: "png" | "card" | "strips" | "beside"; credit?: string; foot?: boolean; list?: boolean };
const ms = new Map<number, Model>(); let fonts: Promise<unknown> = Promise.resolve();
export async function answer(a: Ask, get: (id: number) => Model) {
  const all = a.ids.map(get), study = studyBy(a.study)!, r = render({ study, m: all[0], all, turn: a.turn, scale: a.scale, guess: a.guess, tex: a.tex, grain: a.grain, picks: a.picks, layout: a.layout, set: a.set, night: a.night, brief: a.brief });
  let cv = r.cv as OffscreenCanvas; const blobs: Blob[] = [];
  if (a.as === "card") { const c = canvas(1200, 630); shareCard(ctxOf(c), all[0], r, study.id === "picture" ? texture(a.tex)?.name ?? study.name : study.name); cv = c as OffscreenCanvas; }
  if (a.as === "beside") cv = beside(all[0], cv) as OffscreenCanvas;
  if (a.foot || a.as === "png" || a.as === "beside") cv = withColors(all[0], cv, a.credit, a.list) as OffscreenCanvas;
  if (a.as === "strips") { const n = stripsOf(study, all[0], a); for (let i = 0; i < n; i++) { const sw = cv.width / n, c = canvas(sw, cv.height); ctxOf(c).drawImage(cv, -i * sw, 0); blobs.push(await (c as OffscreenCanvas).convertToBlob({ type: "image/png" })); } }
  else if (a.as) blobs.push(await cv.convertToBlob({ type: "image/png" }));
  return { line: r.line, bmp: a.as ? undefined : cv.transferToImageBitmap(), blobs };
}
if (typeof document === "undefined" && typeof self !== "undefined") self.onmessage = async (e: MessageEvent) => {
  const d = e.data;
  if (d.fonts) { fonts = Promise.all(d.fonts.map(async ([w, u]: [string, string]) => { const f = new FontFace("Schibsted Grotesk", `url(${u})`, { weight: w }); (self as unknown as { fonts: FontFaceSet }).fonts.add(await f.load()); })).catch(() => {}); return; }
  if (d.model) { ms.set(d.id, d.model); return; }
  await fonts;
  try { const r = await answer(d, (id) => ms.get(id)!); postMessage({ n: d.n, ...r }, { transfer: r.bmp ? [r.bmp] : [] }); } catch (err) { console.error(d.study, err); postMessage({ n: d.n, bad: String(err) }); }
};
