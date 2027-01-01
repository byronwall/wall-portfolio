// Do the small pictures of scientist mode look like the crystals that they open? node tools/tiles.mjs [url] [every nth crystal]
// Every setting of the model, turned down and up, for each of the 48. "Filled" is the share of the open sky between the ice that a small picture shows as ice.
import { createRequire } from "node:module"; import { mkdirSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(process.env.PW ?? new URL("../../plan-viewer/package.json", import.meta.url))("playwright-core");
const [, , base = "http://localhost:5207/", nth = "1"] = process.argv, b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--use-mock-keychain", "--password-store=basic"] });
const p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message)); await p.routeWebSocket(/./, () => {}); await p.goto(base + "lab.html");
const r = await p.evaluate(async (nth) => {
  const [{ Bed }, { Painter, LIGHTS }, { weather }, { CRYSTALS }, { turned }, { chalk }, { SIZE, VIEW }] = await Promise.all(["sim", "render", "weather", "crystals", "lab", "tile", "field"].map((m) => import(`/src/${m}.ts`)));
  const gl = document.createElement("canvas").getContext("webgl2"), bed = new Bed(gl, SIZE), painter = new Painter(gl), n = 256, K = 4, small = painter.card(n), big = painter.card(n * K), read = (c) => { const a = new Uint8ClampedArray(c.n * c.n * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.readPixels(0, 0, c.n, c.n, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
  const jobs = CRYSTALS.filter((_, i) => i % nth === 0).flatMap((c) => [0, 1, 2, 3, 4].flatMap((d) => [-.3, -.15, .15, .3].map((by) => ({ name: `${c.name}, ${["Vapor", "Flat side", "Loss", "Gaps", "Direct freezing"][d]} ${by}`, sky: turned(c.sky, "model", d, by * (d > 2 ? 1.7 : 1)) })))), out = [];
  for (let i = 0; i < jobs.length; i += 48) {
    const part = jobs.slice(i, i + 48), seeds = part.map((j) => bed.plant(weather(j.sky, SIZE))); bed.grow();
    part.forEach((j, q) => {
      const s = seeds[q], body = { texture: s.leaf.t, ghost: s.leaf, held: 0, radius: s.radius, size: SIZE }, look = { light: LIGHTS[0], q: j.sky.branch, view: SIZE * VIEW }; painter.fill(small, body, look); painter.fill(big, body, look);
      const t = read(small), a = read(big); chalk(t); let sky = 0, filled = 0, ice = 0, lost = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (Math.hypot(x - n / 2, y - n / 2) > n / 2 / VIEW) continue; let m = 0; for (let v = 0; v < K; v++) for (let u = 0; u < K; u++) m += a[((y * K + v) * n * K + x * K + u) * 4 + 3]; m /= K * K * 255; const o = t[(y * n + x) * 4 + 3] / 255; if (m < .25) { sky++; if (o > .5) filled++; } if (m > .75) { ice++; if (o < .5) lost++; } }
      const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"); g.putImageData(new ImageData(t, n, n), 0, 0); const c2 = document.createElement("canvas"); c2.width = c2.height = n; const full = document.createElement("canvas"); full.width = full.height = n * K; full.getContext("2d").putImageData(new ImageData(a, n * K, n * K), 0, 0); c2.getContext("2d").drawImage(full, 0, 0, n, n);
      out.push({ name: j.name, filled: filled / Math.max(1, sky), lost: lost / Math.max(1, ice), tile: c.toDataURL("image/webp", .8), real: c2.toDataURL("image/webp", .8) }); bed.free(s);
    });
  }
  return out;
}, +nth);
const by = (k) => r.map((q) => q[k]).sort((a, b) => a - b), at = (v, q) => (v[Math.min(v.length - 1, Math.floor(v.length * q))] * 100).toFixed(1) + "%"; for (const k of ["filled", "lost"]) { const v = by(k); console.log(k.padEnd(7), "median", at(v, .5), " p95", at(v, .95), " worst", at(v, 1), ` over 10%: ${v.filter((x) => x > .1).length} of ${v.length}`); }
const worst = [...r].sort((a, b) => b.filled + b.lost - a.filled - a.lost).slice(0, 20); mkdirSync("tmp", { recursive: true }); const q = await b.newPage({ viewport: { width: 1300, height: 900 } });
await q.setContent(`<body style="margin:8px;font:12px sans-serif;display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${worst.map((w) => `<div>${w.name}<br>${["tile", "real"].map((k) => `<img src="${w[k]}" width=150 style="background:#345078;margin-right:3px">`).join("")}</div>`).join("")}`); await q.screenshot({ path: process.env.OUT ?? "tmp/tiles-worst.png", fullPage: true }); await b.close();
process.exitCode = by("filled").at(-1) > .1 || by("lost").at(-1) > .1 ? 1 : 0;
