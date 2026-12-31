// Draws the pictures for the blog post and the tools page: node tools/post.ts <folder>
import { writeFileSync } from "node:fs"; import { createCanvas, load } from "../tools/node.ts"; import { frame, render } from "../src/share.ts"; import { studyBy } from "../src/studies/index.ts";
const I = process.argv[2], put = (n: string, c: any) => writeFileSync(`${I}/${n}.jpg`, c.toBuffer("image/jpeg", 88)), S = (i: string) => load(`public/samples/${i}.jpg`), plum = await S("plum"), harbor = await S("harbor"), all = [harbor, plum];
const art = (id: string, m = harbor, scale = 0.5) => render({ study: studyBy(id)!, m, all: m === harbor ? all : [m, harbor], turn: 0, scale }).cv;
{ const s = studyBy("metro")!, o = render({ study: s, m: plum, all: [plum], framed: true, turn: 0, scale: 1 }); put("train-map", frame([plum], o.cv, "byroni.us")); }
const grid = (ids: string[], n: number, m = harbor) => { const w = 420, h = 525, g = 16, c = createCanvas(n * w + (n - 1) * g, Math.ceil(ids.length / n) * (h + g) - g), x = c.getContext("2d"); x.fillStyle = "#f7f7f5"; x.fillRect(0, 0, c.width, c.height); ids.forEach((id, i) => { const a: any = art(id, m), k = Math.min(w / a.width, h / a.height), W = a.width * k, H = a.height * k; x.drawImage(a, (i % n) * (w + g) + (w - W) / 2, ((i / n) | 0) * (h + g) + (h - H) / 2, W, H); }); return c; };
put("kept", grid(["islands", "pots", "tubes", "roots", "contact", "shadesin"], 3, plum));
put("rollers", art("press", harbor, 0.6)); put("blotter", art("blot", plum, 0.6)); put("gradients", art("gradients", harbor, 1.1));
{ // Six pictures, six studies, each as the tool saves it
  const list = [["cliffs", "jar"], ["poster", "pots"], ["spring", "islands"], ["birds", "metro"], ["fans", "shadesin"], ["reef", "contact"]], w = 560, h = 740, g = 28, c = createCanvas(3 * (w + g) + g, 2 * (h + g) + g), x = c.getContext("2d"); x.fillStyle = "#d9d6cf"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high";
  for (const [i, [p, id]] of list.entries()) { const m = await S(p), s = studyBy(id)!, o = render({ study: s, m, all: [m], framed: true, turn: 0, scale: 1 }); const q: any = frame([m], o.cv), k = Math.min(w / q.width, h / q.height); x.drawImage(q, g + (i % 3) * (w + g) + (w - q.width * k) / 2, g + ((i / 3) | 0) * (h + g) + (h - q.height * k) / 2, q.width * k, q.height * k); } put("six", c); }
const S2 = await Promise.all(["plum", "cliffs", "reef", "fans", "poster", "plum", "birds", "cliffs"].map(S));
{ // The card on the tools page, 16 by 10
  const c = createCanvas(1200, 750), x = c.getContext("2d"); x.fillStyle = "#f7f7f5"; x.fillRect(0, 0, 1200, 750);
  ["metro", "pots", "contact", "rug", "islands", "tubes", "comb", "jar"].forEach((id, i) => { const a: any = art(id, S2[i], 0.4); x.save(); x.beginPath(); x.roundRect(16 + (i % 4) * 294, 16 + ((i / 4) | 0) * 368, 286, 357, 8); x.clip(); x.drawImage(a, 16 + (i % 4) * 294, 16 + ((i / 4) | 0) * 368, 286, 357); x.restore(); }); put("tool", c);
}
