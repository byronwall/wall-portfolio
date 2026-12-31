import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { creditLine } from "../src/credits.ts";
import { analyze, fit } from "../src/analyze.ts";
const f = new URL("../node_modules/@fontsource/schibsted-grotesk/files/", import.meta.url).pathname;
for (const w of [500, 700]) GlobalFonts.registerFromPath(`${f}schibsted-grotesk-latin-${w}-normal.woff2`, "Schibsted Grotesk");
GlobalFonts.registerFromPath(new URL("../node_modules/@fontsource/newsreader/files/newsreader-latin-400-normal.woff2", import.meta.url).pathname, "Newsreader");
(globalThis as Record<string, unknown>).OffscreenCanvas = function (w: number, h: number) { return createCanvas(w, h); };
export { createCanvas };

export async function load(path: string, name = path.split("/").pop()!.replace(/\.\w+$/, "")) {
  const im = await loadImage(path), get = (side: number) => { const { w, h } = fit(im.width, im.height, side), c = createCanvas(w, h), x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, w, h); return { w, h, data: x.getImageData(0, 0, w, h).data }; };
  const m = analyze(get(240), name);
  m.px = get(1000); m.by = creditLine(name);
  return m;
}
