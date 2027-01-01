// node tools/lab.mjs <spec.json> <out.png>  — spec: {N,end,most,cols,tiles:[{name,air}]}. Needs the dev server.
import { createRequire } from "node:module"; import { readFileSync } from "node:fs";
const { chromium } = createRequire(new URL("../../plan-viewer/package.json", import.meta.url))("playwright-core");
const [, , spec, out] = process.argv, s = JSON.parse(readFileSync(spec, "utf8"));
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--use-mock-keychain", "--password-store=basic"] });
const queue = s.tiles.map((t, i) => [t, i]), got = [];
await Promise.all([...Array(s.pages ?? 3)].map(async () => {
  const p = await b.newPage(); p.on("pageerror", e => console.log("ERR", e.message));
  await p.routeWebSocket(/./, () => {}); /* no reload in a run */ await p.goto("http://localhost:5207/lab.html"); await p.waitForFunction(() => document.title === "ready");
  while (queue.length) { const [t, i] = queue.shift(), r = await p.evaluate(([t, s]) => t.air ? window.tile(t.air, t.size ?? s.size, t.most ?? s.most) : window.ice(t.turns, t.light ?? s.light ?? "Dusk", t.size ?? s.size, s.px * 2, t.most ?? s.most), [t, s]); got[i] = { ...t, ...r }; }
}));
for (const g of got) console.log(g.name, g.steps, "steps r", g.radius, g.ms, "ms");
const p = await b.newPage({ viewport: { width: s.cols * ((s.px ?? 300) + 4), height: 400 } });
await p.setContent(`<body style="margin:0;background:#000;color:#ccc;font:12px sans-serif;display:grid;grid-template-columns:repeat(${s.cols},${s.px ?? 300}px);gap:4px">` + got.map(g => `<div><img src="${g.url}" width="${s.px ?? 300}" style="display:block">${g.name} · ${g.steps}</div>`).join(""));
await p.screenshot({ path: out, fullPage: true }); await b.close();
