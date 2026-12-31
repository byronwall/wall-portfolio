// Grows every crystal in the tray: src/tray/NN.webp for the app, and a contact sheet at tmp/tray.jpg. Needs the dev server.
import { createRequire } from "node:module"; import { mkdirSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(new URL("../../plan-viewer/package.json", import.meta.url))("playwright-core");
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--use-mock-keychain", "--password-store=basic"] });
mkdirSync("src/tray", { recursive: true }); mkdirSync("tmp", { recursive: true });
const got = []; let next = 0, n = 1;
await Promise.all([0, 1, 2].map(async () => {
  const p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message)); await p.routeWebSocket(/./, () => {});
  await p.goto("http://localhost:5207/lab.html"); await p.waitForFunction(() => document.title === "ready"); n = await p.evaluate(() => window.count);
  while (next < n) { const i = next++; got[i] = await p.evaluate((i) => window.crystal(i, 200, 440), i); writeFileSync(`src/tray/${String(i).padStart(2, "0")}.webp`, Buffer.from(got[i].url.split(",")[1], "base64")); }
}));
const f = await b.newPage(); await f.routeWebSocket(/./, () => {}); await f.goto("http://localhost:5207/lab.html"); await f.waitForFunction(() => document.title === "ready"); mkdirSync("src/airs", { recursive: true });
for (const [i, u] of (await f.evaluate(() => window.faces(168))).entries()) writeFileSync(`src/airs/${i}.webp`, Buffer.from(u.split(",")[1], "base64")); // one small picture for each kind of ice
const p = await b.newPage({ viewport: { width: 8 * 264, height: 400 } });
await p.setContent(`<body style="margin:0;background:#222;color:#ddd;font:13px system-ui;display:grid;grid-template-columns:repeat(8,260px);gap:4px">` + got.map((g, i) => `<div><img src="${g.url}" width="260" style="display:block">${i} ${g.name} · ${g.says} · ${g.ms}ms</div>`).join(""));
await p.screenshot({ path: "tmp/tray.jpg", type: "jpeg", quality: 85, fullPage: true }); await b.close();
const slow = got.filter((g) => g.radius < 200).map((g) => g.name); console.log(n, "grown; median", got.map((g) => g.ms).sort((a, b) => a - b)[n >> 1], "ms; not finished:", slow.join(", ") || "none");
