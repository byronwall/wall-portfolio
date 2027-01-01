// Draws the picture that a link shows, from real crystals: public/tools/snow-studies/card.jpg. node tools/card.mjs   Start `pnpm dev` first, or set URL_.
import { chromium } from "playwright-core"; import { mkdirSync, readFileSync } from "node:fs";
const base = process.env.URL_ ?? "http://localhost:5207/", dir = new URL("../../../public/tools/snow-studies/", import.meta.url).pathname; mkdirSync(dir, { recursive: true }); mkdirSync("tmp", { recursive: true });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--use-mock-keychain", "--password-store=basic"] });
const p = await (await b.newContext({ viewport: { width: 1529, height: 836 }, deviceScaleFactor: 1.5 })).newPage(); await p.addInitScript(() => localStorage.setItem("snow-knows", '["open","ice"]'));
const sky = {}; sky.First = "000000fryyyyyyyyyyyyyyyy000000000000000000000000"; // the crystal of the video and of a first visit
const pic = {}; const crystal = async (name) => { await p.goto(`${base}#${sky[name]}.0`); await p.addStyleTag({ content: ".like,.tools,nav,aside{visibility:hidden!important}[data-tip]::after{display:none!important}" }); await p.waitForFunction(() => document.querySelector("canvas.ice").dataset.grown === "1", null, { timeout: 60000 }); await p.waitForTimeout(400); pic[name] = `data:image/png;base64,${(await p.screenshot()).toString("base64")}`; };
const font = `data:font/woff2;base64,${readFileSync("node_modules/@fontsource/libre-bodoni/files/libre-bodoni-latin-500-normal.woff2").toString("base64")}`;
await p.setViewportSize({ width: 2010, height: 836 }); await crystal("First"); await p.setViewportSize({ width: 1529, height: 836 }); // wide, so that the crystal stands on the right and its light fills the card
const q = await (await b.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
await q.setContent(`<style>@font-face{font-family:B;src:url(${font})}body{margin:0;width:1200px;height:630px;position:relative;overflow:hidden}img{position:absolute;left:0;top:0;height:630px}h1{position:absolute;margin:0;left:56px;top:50%;transform:translateY(-52%);font:500 112px/1 B;letter-spacing:-.015em;color:#0d1624}</style><img src="${pic.First}"><h1>Grow<br>your own<br>snowflake</h1>`);
await q.evaluate(() => document.fonts.ready); await q.waitForTimeout(200); await q.screenshot({ path: `${dir}card.jpg`, type: "jpeg", quality: 90 });
// The picture for the Tools page: the ice, with no controls.
await crystal("First"); await p.screenshot({ path: new URL("../../../public/images/tools/snow-studies.jpg", import.meta.url).pathname, type: "jpeg", quality: 88, scale: "css", clip: { x: 260, y: 0, width: 1256, height: 836 } });
await b.close();
