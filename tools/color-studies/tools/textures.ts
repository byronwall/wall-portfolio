// Every texture on one picture: node tools/textures.ts <image> [ids|all] [cell width] -> tmp/tex-<image>.png
import { mkdirSync, writeFileSync } from "node:fs";
import { createCanvas, load } from "./node.ts";
import { applyTexture, TEXTURES } from "../src/textures.ts";
import { cover, text } from "../src/study.ts";
const [img, which = "all", cw = "300"] = process.argv.slice(2), m = await load(img.includes("/") ? img : `public/samples/${img}.jpg`), ts = which === "all" ? TEXTURES : TEXTURES.filter((t) => which.split(",").includes(t.id)), w = +cw, h = Math.round(w * 0.8), cols = Math.min(ts.length, Math.floor(2000 / w)), sheet = createCanvas(cols * (w + 8), Math.ceil(ts.length / cols) * (h + 34)), s = sheet.getContext("2d");
s.fillStyle = "#222"; s.fillRect(0, 0, sheet.width, sheet.height);
const slow: string[] = [];
ts.forEach((t, i) => { const c = createCanvas(w, h), x = (i % cols) * (w + 8), y = Math.floor(i / cols) * (h + 34), t0 = performance.now(); cover(c.getContext("2d") as never, m, 0, 0, w, h); applyTexture(c as never, m, t, w / 700); const us = ((performance.now() - t0) * 1000) / (w * h); if (us > 0.6) slow.push(`${t.id} ${us.toFixed(2)}`); s.drawImage(c, x, y); text(s as never, t.name, x + 4, y + h + 22, 17, "#eee"); });
mkdirSync("tmp", { recursive: true }); writeFileSync(`tmp/tex-${m.name}.png`, sheet.toBuffer("image/png")); console.log(ts.length, "textures; microseconds per pixel over 0.6:", slow.join(", ") || "none");
