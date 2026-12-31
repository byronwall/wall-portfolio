// Draws every study and every texture on every sample, on shared-link versions and on awkward inputs: pnpm check:draw
import { readdirSync } from "node:fs";
import { cpus } from "node:os";
import { fork } from "node:child_process"; // Processes, not threads: threads share one canvas lock and take four times as long.
import { createCanvas, load } from "./node.ts";
import { analyze, type Model } from "../src/analyze.ts";
import { decode, encode, render } from "../src/share.ts";
import { aside, PICTURE, PRESETS, PRINTS, STUDIES as shown } from "../src/studies/index.ts";
const STUDIES = [...shown, ...aside, ...PRINTS];
import { blot } from "../src/studies/places.ts";
import { LAYOUTS, survey } from "../src/studies/survey.ts";
import { gradOf, jsOf, paint, SHAPES } from "../src/grad.ts";
import { TEXTURES } from "../src/textures.ts";
const files = readdirSync("public/samples").filter((f) => f.endsWith(".jpg")).map((f) => f.replace(".jpg", ""));
const odd: Record<string, [number, number, (x: number, y: number) => number[]]> = {
  "one pixel": [1, 1, () => [200, 30, 90]], "flat white": [200, 150, () => [255, 255, 255]], "flat black": [200, 150, () => [0, 0, 0]], "two halves": [200, 150, (x) => (x < 100 ? [255, 0, 0] : [0, 255, 0])],
  "very wide": [240, 8, (x) => [x, 255 - x, 128]], "very tall": [8, 240, (_x, y) => [y, 90, 255 - y]], "all noise": [240, 180, (x, y) => [(x * 7919 + y * 104729) % 256, (x * 31 + y * 977) % 256, (x * y * 13) % 256]], "gray ramp": [240, 160, (x) => [x, x, x]],
};
if (!process.argv[2]) {
  const jobs = [...files, ...files.map((f) => "link:" + f), ...Object.keys(odd)]; let n = 0, bad = 0; const slow: [number, string][] = [];
  await Promise.all(Array.from({ length: Math.min(9, cpus().length - 2) }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await new Promise<void>((ok) => { let told = false; fork(new URL(import.meta.url), [j!]).on("message", (m: any) => { told = true; n += m.n; bad += m.bad.length; slow.push(...m.slow); m.bad.forEach((b: string) => console.log("FAIL", j, b)); }).on("exit", (code) => { if (!told) { bad++; console.log("FAIL", j, `stopped with code ${code}`); } ok(); }); }); }));
  console.log(`${n} drawings, ${bad} failed. Slowest: ${slow.sort((a, b) => b[0] - a[0]).slice(0, 6).map(([t, s]) => `${s} ${t}ms`).join(", ")}`); process.exit(bad ? 1 : 0);
} else {
  const j = process.argv[2]; let m: Model;
  if (odd[j]) { const [w, h, f] = odd[j], data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) data.set([...f(i % w, (i / w) | 0), 255], i * 4); m = analyze({ w, h, data }, j); m.px = { w, h, data }; } else m = await load(`public/samples/${j.replace("link:", "")}.jpg`);
  if (j.startsWith("link:")) m = decode(encode(m))!;
  const all = [m, await load("public/samples/poppies.jpg")], bad: string[] = [], slow: [number, string][] = []; let n = 0;
  for (const [s, t, layout, set] of [...STUDIES.flatMap((s) => (s.opts ?? []).flatMap((q) => q.items.filter(([k]) => k !== (q.or ?? q.items[0][0])).map(([k]) => [s, undefined, undefined, { [q.id]: k }] as const))), ...STUDIES.filter((s) => s.dark).map((s) => [s, undefined, undefined, { night: "1" }] as const), ...STUDIES.map((s) => [s, undefined, undefined, undefined] as const), ...TEXTURES.map((t) => [PICTURE, t.id, undefined, undefined] as const), ...Object.values(PRESETS).flat().map((p) => [p.study, p.tex, undefined, p.set] as const), ...(j.startsWith("link:") ? [] : PRINTS.flatMap((s) => (s.wears ?? []).map((t) => [s, t, undefined, undefined] as const))), ...LAYOUTS.map(([l]) => [survey, undefined, l, undefined] as const), ...blot.wears!.map((t) => [blot, t, undefined, undefined] as const)]) { const t0 = Date.now(); n++; try { const r = render({ study: s, m, all, turn: 0, scale: 0.25, tex: t, layout, set, night: !!set && "night" in set }); if (!r.line || /undefined|NaN|null|Infinity/.test(r.line)) bad.push(`${s.id}: ${r.line}`); const d = r.cv.getContext("2d")! as never as CanvasRenderingContext2D; const p = d.getImageData(0, 0, r.cv.width, r.cv.height).data; let same = true; for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 250) { same = false; break; } if (!same) bad.push(`${s.id} ${t ?? ""}: see-through pixels`); } catch (e) { bad.push(`${s.id} ${t ?? ""}: ${(e as Error).message}`); } slow.push([Date.now() - t0, `${j}/${t ?? s.id}`]); }
  // "Draw again" must change the drawing, and is only offered where it does.
  if (j === "plum") for (const s of STUDIES) { const px = (turn: number) => { const v = render({ study: s, m, all, turn, scale: 0.25 }).cv, d = v.getContext("2d")! as never as CanvasRenderingContext2D; return Buffer.from(d.getImageData(0, 0, v.width, v.height).data.buffer); }, still = px(0).equals(px(54321)); n++; if (still !== !!s.still) bad.push(`${s.id}: ${still ? "is the same every time, so mark it still" : "changes with the seed, so it is not still"}`); }
  // The canvas code people copy must draw what the tool draws, for every shape.
  if (!j.startsWith("link:")) for (const [shape] of SHAPES) { const g = gradOf(m, { shape, grain: "40" }, m.seed), w = 160, h = 110, mine = new Uint8ClampedArray(w * h * 4), cv = createCanvas(w, h); paint(mine, w, h, g); new Function("canvas", jsOf(g) + ";drawGradient(canvas)")(cv); const his = cv.getContext("2d").getImageData(0, 0, w, h).data, off = mine.reduce((t, v, i) => Math.max(t, Math.abs(v - his[i])), 0); n++; if (off > 2) bad.push(`gradient ${shape}: the canvas export is off by ${off}`); }
  void createCanvas; process.send!({ n, bad, slow });
}
