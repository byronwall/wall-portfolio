// Draws the pictures for the blog post and the tools page: node tools/post.ts <folder>
import { writeFileSync } from "node:fs"; import { createCanvas, load } from "../tools/node.ts"; import { beside, render } from "../src/share.ts"; import { studyBy } from "../src/studies/index.ts";
const I = process.argv[2], put = (n: string, c: any) => writeFileSync(`${I}/${n}.jpg`, c.toBuffer("image/jpeg", 88)), S = (i: string) => load(`public/samples/${i}.jpg`), reef = await S("reef"), harbor = await S("harbor"), all = [harbor, reef];
const art = (id: string, m = harbor, scale = 0.5) => render({ study: studyBy(id)!, m, all: m === harbor ? all : [m, harbor], turn: 0, scale }).cv;
put("train-map", beside(reef, art("metro", reef, 0.75)));
const grid = (ids: string[], n: number, m = harbor) => { const w = 420, h = 525, g = 16, c = createCanvas(n * w + (n - 1) * g, Math.ceil(ids.length / n) * (h + g) - g), x = c.getContext("2d"); x.fillStyle = "#191919"; x.fillRect(0, 0, c.width, c.height); ids.forEach((id, i) => { const a: any = art(id, m), k = Math.min(w / a.width, h / a.height), W = a.width * k, H = a.height * k; x.drawImage(a, (i % n) * (w + g) + (w - W) / 2, ((i / n) | 0) * (h + g) + (h - H) / 2, W, H); }); return c; };
put("cut", grid(["meadow", "reefwall", "signs"], 3)); put("kept", grid(["islands", "pots", "tubes", "roots", "contact", "job"], 3));
put("rollers", art("press", harbor, 0.6));
{ // The card on the tools page, 16 by 10
  const c = createCanvas(1200, 750), x = c.getContext("2d"); x.fillStyle = "#191919"; x.fillRect(0, 0, 1200, 750);
  ["metro", "pots", "contact", "rug", "islands", "tubes", "comb", "jar"].forEach((id, i) => { const a: any = art(id, reef, 0.4); x.save(); x.beginPath(); x.roundRect(16 + (i % 4) * 294, 16 + ((i / 4) | 0) * 368, 286, 357, 8); x.clip(); x.drawImage(a, 16 + (i % 4) * 294, 16 + ((i / 4) | 0) * 368, 286, 357); x.restore(); }); put("tool", c);
}
