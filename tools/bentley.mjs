// Writes src/bentley/: a round print of each Bentley photo and pairs.json, from tmp/fit.json (tools/fit.mjs). Also the pair sheet, tmp/pairs.jpg.
import { createRequire } from "node:module"; import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(new URL("../../plan-viewer/package.json", import.meta.url))("playwright-core");
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--use-mock-keychain", "--password-store=basic"] });
const p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message)); await p.routeWebSocket(/./, () => {}); await p.goto("http://localhost:5207/lab.html"); await p.waitForFunction(() => document.title === "ready");
const T = JSON.parse(readFileSync("tmp/fit.json", "utf8")), out = []; mkdirSync("src/bentley", { recursive: true });
for (const t of T) {
  const r = await p.evaluate(async (t) => ({ photo: await window.fit.print(t, 640), ours: window.grown(t.best[0].k, "Bentley", 640).url, sky: window.pack(t.best[0].k) }), t);
  writeFileSync(`src/bentley/${t.n}.webp`, Buffer.from(r.photo.split(",")[1], "base64")); writeFileSync(`src/bentley/${t.n}-ours.webp`, Buffer.from(r.ours.split(",")[1], "base64")); out.push({ ...r, n: t.n, s: +t.best[0].s.toFixed(2) });
}
writeFileSync("src/bentley/pairs.json", JSON.stringify(out.map(({ n, sky, s }) => ({ n, sky, s })), null, 1) + "\n");
const q = await b.newPage({ viewport: { width: 4 * 604, height: 400 } });
await q.setContent(`<body style="margin:0;background:#222;color:#ddd;font:14px system-ui;display:grid;grid-template-columns:repeat(4,600px);gap:4px">` + out.map((o) => `<div><img src="${o.photo}" width=300><img src="${o.ours}" width=300><br>${o.n}: photo, grown · overlap ${o.s}</div>`).join(""));
await q.screenshot({ path: "tmp/pairs.jpg", type: "jpeg", quality: 88, fullPage: true }); await b.close(); console.log(out.map((o) => `${o.n}:${o.s}`).join(" "));
