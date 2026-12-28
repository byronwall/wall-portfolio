// Draws the pictures for the blog post and the tools page: node tools/post.ts <folder>
import { writeFileSync } from "node:fs"; import { createCanvas, load } from "../tools/node.ts"; import { beside, render, withColors } from "../src/share.ts"; import { picture } from "../src/study.ts"; import { studyBy } from "../src/studies/index.ts";
const I = process.argv[2], put = (n: string, c: any) => writeFileSync(`${I}/${n}.jpg`, c.toBuffer("image/jpeg", 88)), S = (i: string) => load(`public/samples/${i}.jpg`), plum = await S("plum"), harbor = await S("harbor"), all = [harbor, plum];
const art = (id: string, m = harbor, scale = 0.5) => render({ study: studyBy(id)!, m, all: m === harbor ? all : [m, harbor], turn: 0, scale }).cv;
put("train-map", withColors(plum, beside(plum, art("metro", plum, 0.75))));
const grid = (ids: string[], n: number, m = harbor) => { const w = 420, h = 525, g = 16, c = createCanvas(n * w + (n - 1) * g, Math.ceil(ids.length / n) * (h + g) - g), x = c.getContext("2d"); x.fillStyle = "#191919"; x.fillRect(0, 0, c.width, c.height); ids.forEach((id, i) => { const a: any = art(id, m), k = Math.min(w / a.width, h / a.height), W = a.width * k, H = a.height * k; x.drawImage(a, (i % n) * (w + g) + (w - W) / 2, ((i / n) | 0) * (h + g) + (h - H) / 2, W, H); }); return c; };
put("cut", grid(["meadow", "reefwall", "signs"], 3)); put("kept", grid(["islands", "pots", "tubes", "roots", "contact", "job"], 3, plum));
put("rollers", art("press", harbor, 0.6));
{ // One study on six pictures, each beside its source
  const c = createCanvas(1260, 1040), x = c.getContext("2d"); x.fillStyle = "#191919"; x.fillRect(0, 0, 1260, 1040);
  for (const [i, n] of ["plum", "cliffs", "poster", "fans", "spring", "birds"].entries()) { const m = await S(n), a: any = art("comb", m, 0.5), X = 14 + (i % 3) * 412, Y = 14 + ((i / 3) | 0) * 512, p: any = picture(m), k = Math.max(130 / p.width, 500 / p.height), w = 130 / k, h = 500 / k; x.drawImage(p, (p.width - w) / 2, (p.height - h) / 2, w, h, X, Y, 130, 500); x.drawImage(a, a.width * 0.045, a.height * 0.035, a.width * 0.91, a.height * 0.83, X + 134, Y, 274, 500); }
  put("six", c);
}
const S2 = await Promise.all(["plum", "cliffs", "reef", "fans", "poster", "plum", "birds", "cliffs"].map(S));
{ // The card on the tools page, 16 by 10
  const c = createCanvas(1200, 750), x = c.getContext("2d"); x.fillStyle = "#191919"; x.fillRect(0, 0, 1200, 750);
  ["metro", "pots", "contact", "rug", "islands", "tubes", "comb", "jar"].forEach((id, i) => { const a: any = art(id, S2[i], 0.4); x.save(); x.beginPath(); x.roundRect(16 + (i % 4) * 294, 16 + ((i / 4) | 0) * 368, 286, 357, 8); x.clip(); x.drawImage(a, 16 + (i % 4) * 294, 16 + ((i / 4) | 0) * 368, 286, 357); x.restore(); }); put("tool", c);
}
