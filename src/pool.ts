import W from "./worker.ts?worker&inline";
import f5 from "@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-500-normal.woff2?url";
import fs from "@fontsource/newsreader/files/newsreader-latin-400-normal.woff2?url";
import f7 from "@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-700-normal.woff2?url";
import type { Model } from "./analyze.ts";
import type { Ask } from "./worker.ts";

export type Out = { line: string; bmp?: ImageBitmap; blobs: Blob[] };
type Task = Omit<Ask, "n"> & { ok: (o: Out) => void; no: (e: Error) => void; wall: boolean };
const models = new Map<number, Model>(), queue: Task[] = [];
let count = 0;
const N = Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 2));
const pool = Array.from({ length: N }, () => { const w = new W(); w.postMessage({ fonts: [["Schibsted Grotesk", "500", f5], ["Schibsted Grotesk", "700", f7], ["Newsreader", "400", fs]].map(([n, k, f]) => [n, k, new URL(f, location.href).href]) }); return { w, busy: undefined as Task | undefined, has: new Set<number>() }; });
for (const p of pool) {
  p.w.onmessage = (e) => { const t = p.busy; p.busy = undefined; if (t) e.data.bad ? t.no(new Error(e.data.bad)) : t.ok(e.data); next(); };
  p.w.onerror = () => { const t = p.busy; p.busy = undefined; t?.no(new Error("The drawing worker stopped.")); next(); };
}
function next() {
  for (const p of pool) {
    if (p.busy) continue;
    const t = queue.shift(); if (!t) return;
    for (const id of t.ids) if (!p.has.has(id)) { p.has.add(id); p.w.postMessage({ id, model: models.get(id) }); }
    p.busy = t; const { ok: _o, no: _n, wall: _w, ...ask } = t; p.w.postMessage({ n: ++count, ...ask });
  }
}
export const know = (id: number, m: Model) => models.set(id, m);
/** Stage and export work goes ahead of the wall. */
export const ask = (a: Omit<Ask, "n">, wall = false) => new Promise<Out>((ok, no) => { queue[wall ? "push" : "unshift"]({ ...a, ok, no, wall }); next(); });
export const dropWall = () => { for (let i = queue.length - 1; i >= 0; i--) if (queue[i].wall) queue.splice(i, 1); };
