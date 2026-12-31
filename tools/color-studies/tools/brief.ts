// An agent's way in. node tools/brief.ts draw <brief.json> [out folder]  |  change <brief.json> <change.json> [out folder]  |  prompt
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createCanvas, load } from "./node.ts";
import { drawings, INSTRUCTIONS, wrong } from "../src/agent.ts";
import { density, look, type Brief } from "../src/brief.ts";
import { hex } from "../src/color.ts";
import { render } from "../src/share.ts";
import { studyBy } from "../src/studies/index.ts";
import { ctxOf, FONT, pct } from "../src/study.ts";
const [cmd, file, ...rest] = process.argv.slice(2), stop = (s: string) => { console.error(s); process.exit(1); };
if (cmd === "prompt") { console.log(INSTRUCTIONS); process.exit(0); }
if (!file || (cmd !== "draw" && cmd !== "change")) stop("Use: brief.ts draw <brief.json> [out] | change <brief.json> <change.json> [out] | prompt");
const read = (f: string) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch (e) { return stop(`${f}: ${(e as Error).message}`) as never; } };
let b = read(file) as Brief; if (cmd === "change") { const c = read(rest.shift() ?? stop("Give a change file.") as never); if (!c.set) stop('A change is { "see": "…", "set": { … } }.'); b = { ...b, ...c.set }; writeFileSync(file, JSON.stringify(b, null, 2)); }
const bad = wrong(b); if (!b.image) bad.push("image is missing."); if (bad.length) stop(bad.join("\n"));
const out = resolve(rest[0] ?? "tmp/brief"), at = [resolve(dirname(file), b.image!), resolve(b.image!), resolve("public/samples", b.image!)]; mkdirSync(out, { recursive: true });
let m; for (const p of at) { try { m = await load(p); break; } catch { /* try the next place */ } } if (!m) stop(`Can't open ${b.image}. Looked in: ${at.join(", ")}`);
const model = m!, { out: list, skipped } = drawings(b), l = look(model, b), H = 1000, done = list.map((d) => { const s = studyBy(d.study)!, r = render({ study: s, m: model, all: [model], turn: 0, scale: s.strips ? 0.5 : 0.75, tex: d.tex, picks: d.picks, layout: d.picks ? "strips" : undefined, brief: b }), name = d.study + (d.tex ? "-" + d.tex : ""); writeFileSync(`${out}/${name}.png`, (r.cv as never as { toBuffer(t: string): Buffer }).toBuffer("image/png")); return { name, ...r }; });
// The picture first, then each drawing, at one height, so an agent can judge them in one look.
const px = model.px!, src = createCanvas(px.w, px.h); { const c = src.getContext("2d"), im = c.createImageData(px.w, px.h); im.data.set(px.data); c.putImageData(im, 0, 0); }
const cells = [{ name: "the picture", cv: src as never as (typeof done)[0]["cv"] }, ...done].map((c) => ({ ...c, w: Math.round((c.cv.width / c.cv.height) * H) })), sheet = createCanvas(cells.reduce((t, c) => t + c.w + 20, 20), H + 80), x = ctxOf(sheet as never); x.fillStyle = "#222"; x.fillRect(0, 0, sheet.width, sheet.height); let X = 20; for (const c of cells) { x.drawImage(c.cv as never, X, 60, c.w, H); x.fillStyle = "#fff"; x.font = `700 26px ${FONT}`; x.fillText(c.name, X, 42); X += c.w + 20; }
writeFileSync(`${out}/sheet.png`, sheet.toBuffer("image/png"));
const report = { used: { theme: b.theme, ...Object.fromEntries((["goal", "horizon", "light", "time", "air", "busy"] as const).map((k) => [k, { value: l.look[k] ?? "none", from: b[k] === undefined ? "measured or default" : "brief" }])) }, keep: l.look.keep.map((k) => ({ what: k.what, color: hex(k.rgb), share: pct(k.share), patches: k.patches })), measured: { density: +density(model).toFixed(3), patches: model.blobs.length, colors: model.pal.map((s) => `${s.name} ${pct(s.share)}`) }, drawings: done.map((d) => ({ id: d.name, says: d.line })), warnings: [...l.notes, ...skipped.map((s) => `${s} is planned but not built, so another study took its place.`), ...(model.pal.length < 3 ? ["Fewer than 3 colors: scenes will be sparse."] : [])] };
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2)); console.log(`${out}/sheet.png`);
