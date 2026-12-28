// Draws the public version's link preview: dist-blog/card.png
import { writeFileSync } from "node:fs";
import { createCanvas, load } from "./node.ts";
import { render } from "../src/share.ts";
import { studyBy } from "../src/studies/index.ts";
import { text, type Study } from "../src/study.ts";
const cv = createCanvas(1200, 630), c = cv.getContext("2d") as never as CanvasRenderingContext2D;
c.fillStyle = "#191919"; c.fillRect(0, 0, 1200, 630);
for (const [i, [name, id]] of [["plum", "metro"], ["cliffs", "pots"], ["reef", "contact"], ["birds", "comb"], ["poster", "islands"]].entries()) { const m = await load(`public/samples/${name}.jpg`), a = render({ study: studyBy(id) as Study, m, all: [m], turn: 0, scale: 0.4 }).cv, w = 226, h = (w * a.height) / a.width; c.save(); c.beginPath(); c.roundRect(23 + i * 232, 40, w, h, 8); c.clip(); c.drawImage(a as CanvasImageSource, 23 + i * 232, 40, w, h); c.restore(); }
text(c as never, "Color studies", 23, 440, 84, [241, 241, 240], { bold: true }); text(c as never, "Drop in a picture. See what its colors are doing.", 25, 498, 34, [241, 241, 240]); text(c as never, "byroni.us/tools", 25, 578, 26, [169, 169, 167]);
writeFileSync("dist-blog/card.png", (cv as never as { toBuffer(t: string): Buffer }).toBuffer("image/png"));
