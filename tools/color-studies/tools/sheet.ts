// Join rendered shots: node tools/sheet.ts <out> <cellW> <cellH> <cols> <png...>
import { writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
const [out, w, h, n, ...fs] = process.argv.slice(2), W = +w, H = +h, N = +n, c = createCanvas(W * N, H * Math.ceil(fs.length / N)), x = c.getContext("2d");
x.fillStyle = "#555"; x.fillRect(0, 0, c.width, c.height);
for (const [i, f] of fs.entries()) { const im = await loadImage(f), k = Math.min((W - 8) / im.width, (H - 8) / im.height); x.drawImage(im, (i % N) * W + (W - im.width * k) / 2, ((i / N) | 0) * H + 4, im.width * k, im.height * k); }
writeFileSync(out, c.toBuffer("image/png"));
