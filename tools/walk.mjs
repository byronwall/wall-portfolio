// Walks the running app with a real mouse and saves tmp/walk-*.png. node tools/walk.mjs
import { createRequire } from "node:module"; import { mkdirSync, statSync, readFileSync } from "node:fs";
const { chromium } = createRequire(new URL("../../plan-viewer/package.json", import.meta.url))("playwright-core");
const base = process.env.URL_ ?? "http://localhost:5207/"; mkdirSync("tmp", { recursive: true });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--use-mock-keychain", "--password-store=basic"] });
const errors = [], grown = (p) => p.waitForFunction(() => document.querySelector("canvas.ice").dataset.grown === "1", null, { timeout: 30000 });
const open = async (w, h, dpr = 1) => { const x = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] }), p = await x.newPage(); p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && errors.push(m.text())); await p.routeWebSocket(/./, () => {}); await p.goto(base); await grown(p); return p; };
const hash = (p) => p.evaluate(() => location.hash);
const desk = async () => {
  const p = await open(1440, 900), h0 = await hash(p); await p.waitForTimeout(150); await p.screenshot({ path: "tmp/walk-1-first.png" });
  const c = { x: 720, y: 371 }, at = (r) => [c.x + r * Math.cos(Math.PI / 6), c.y - r * Math.sin(Math.PI / 6)];
  const now = () => p.evaluate(() => window.ice?.()), late = (h) => p.waitForFunction((h) => location.hash !== h, h, { timeout: 2000 });
  await p.mouse.click(60, 60); console.log("a click off the crystal changes nothing:", await hash(p) === h0);
  await p.waitForTimeout(1600); await p.mouse.move(...at(150)); await p.waitForTimeout(100); await p.screenshot({ path: "tmp/walk-2-hover.png" });
  const t0 = Date.now(); await p.mouse.click(...at(150)); await late(h0); await p.waitForTimeout(120); await p.screenshot({ path: "tmp/walk-3-melt.png" }); await grown(p); console.log("a click grows new ice in", Date.now() - t0, "ms");
  const h1 = await hash(p); console.log("the past stays:", h0.slice(1, 11) === h1.slice(1, 11), "the rest is new:", h0.slice(11, 25) !== h1.slice(11, 25)); await p.mouse.move(5, 5); await p.waitForTimeout(80); await p.screenshot({ path: "tmp/walk-4-clicked.png" });
  await p.mouse.move(...at(140)); await p.waitForTimeout(60); await p.mouse.click(...at(140)); await late(h1); console.log("the same ice again is a new crystal:", h1 !== await hash(p)); await grown(p); await p.keyboard.press("Meta+z"); await grown(p);
  await p.keyboard.press("Meta+z"); await p.waitForTimeout(80); await p.screenshot({ path: "tmp/walk-4-undo.png" }); await grown(p); console.log("undo returns it:", await hash(p) === h0); await p.keyboard.press("Meta+Shift+z"); await grown(p); console.log("redo:", await hash(p) === h1);
  await p.click(".airs button:nth-child(1)"); await p.mouse.move(...at(230)); await p.mouse.down(); await p.mouse.move(...at(120), { steps: 8 }); console.log("a drag waits for the release:", await hash(p) === h1); await p.mouse.up(); await late(h1); await grown(p);
  const h2 = await hash(p); await p.mouse.move(5, 5); await p.mouse.move(...at(150)); await p.mouse.down(); await p.mouse.move(60, 60, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(100); console.log("a drag off the crystal cancels:", await hash(p) === h2);
  const a0 = await now(); await p.keyboard.press("Meta+z"); await p.waitForTimeout(50); await p.keyboard.press("Meta+Shift+z"); await grown(p); console.log("undo and redo in haste grow the same crystal:", await now() === a0);
  const lane = await p.locator(".lane.web").boundingBox(); await p.mouse.move(lane.x + 4, lane.y + 10); await p.mouse.down(); await p.mouse.move(lane.x + lane.width * .4, lane.y + 10, { steps: 8 }); await p.mouse.up(); await grown(p); await p.waitForTimeout(80); await p.screenshot({ path: "tmp/walk-5-web.png" });
  const was = await p.evaluate(() => window.ice?.()); await p.reload(); await grown(p); console.log("the link grows the same crystal, site for site:", was, await p.evaluate(() => window.ice?.()) === was); console.log("reload keeps it:", (await hash(p)).length === 51);
  await p.click('[aria-label="Tray of 48"]'); await p.waitForTimeout(300); await p.screenshot({ path: "tmp/walk-6-tray.png" });
  await p.click(".grid button:nth-child(3)"); await grown(p); await p.waitForTimeout(100); await p.screenshot({ path: "tmp/walk-7-pick.png" });
  for (const [i, label] of ["Picture", "No background", "Cut file", "Film"].entries()) { await p.click('[aria-label="Save"]'); if (!i) await p.screenshot({ path: "tmp/walk-8-save.png" }); const [d] = await Promise.all([p.waitForEvent("download", { timeout: 20000 }), p.click(`.menu button:has-text("${label}")`)]); const f = `tmp/save-${d.suggestedFilename()}`; await d.saveAs(f); console.log(f, statSync(f).size); }
  await p.click('[aria-label="Bentley\'s photos"]'); await p.waitForTimeout(400); await p.screenshot({ path: "tmp/walk-12-photos.png" }); await p.click(".pairs button:nth-of-type(9)"); await p.waitForTimeout(200); await grown(p); await p.mouse.move(1420, 20); await p.waitForTimeout(400); await p.screenshot({ path: "tmp/walk-13-print.png" });
  await p.mouse.move(...at(150)); await p.mouse.click(...at(150)); await p.waitForTimeout(200); await grown(p); console.log("his photo stays through an edit:", await p.locator(".print").count() === 1, (await hash(p)).endsWith(".898")); await p.reload(); await grown(p); console.log("and a reload:", await p.locator(".print").count() === 1);
  await p.click('[aria-label="Copy link"]'); console.log("link copied:", (await p.evaluate(() => navigator.clipboard.readText())).includes("#"));
};
const files = async () => { const p = await open(1100, 700); await p.waitForTimeout(1500); // draws each saved file, once the walk has made them
  while (!done) await p.waitForTimeout(200); const u = (f, t) => `data:${t};base64,${readFileSync(f).toString("base64")}`;
  await p.setContent(`<body style="margin:0;background:linear-gradient(90deg,#c55,#5c5)"><img width=540 src="${u("tmp/save-porthole-clear.png", "image/png")}"><img width=540 style="background:#fff" src="${u("tmp/save-porthole.svg", "image/svg+xml")}">`); await p.waitForTimeout(500); await p.screenshot({ path: "tmp/walk-11-files.png" });
  console.log("svg pieces to cut:", (readFileSync("tmp/save-porthole.svg", "utf8").match(/id="cut"[^>]*d="([^"]*)"/)[1].match(/M/g) ?? []).length); };
let done = false;
const small = async () => { const p = await open(390, 844, 2); await p.waitForTimeout(150); await p.screenshot({ path: "tmp/walk-9-phone.png" }); console.log("phone sideways scroll:", await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)); };
const wide = async () => { const p = await open(2560, 1300); await p.keyboard.press("Space"); await p.waitForTimeout(50); await grown(p); await p.waitForTimeout(150); await p.screenshot({ path: "tmp/walk-10-wide.png" }); };
await Promise.all([desk().finally(() => { done = true; }), small(), wide(), files()]); console.log("errors:", [...new Set(errors)].join(" | ") || "none"); await b.close();
