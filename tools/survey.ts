// The texture survey in every layout: node tools/survey.ts <image> [tex,tex,…] -> tmp/survey-<image>-<layout>.png
import { mkdirSync, writeFileSync } from "node:fs";
import { load } from "./node.ts";
import { render } from "../src/share.ts";
import { LAYOUTS, survey } from "../src/studies/survey.ts";
const [img, p] = process.argv.slice(2), m = await load(img.includes("/") ? img : `public/samples/${img}.jpg`); mkdirSync("tmp", { recursive: true });
for (const [layout] of LAYOUTS) { const r = render({ study: survey, m, all: [m], turn: 0, scale: 0.5, picks: p?.split(","), layout }); writeFileSync(`tmp/survey-${m.name}-${layout}.png`, (r.cv as never as { toBuffer: (t: string) => Buffer }).toBuffer("image/png")); console.log(layout, r.line); }
