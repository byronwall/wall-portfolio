// The shots of the old papers. Runs beside capture.mjs; its places go to geo-old.json.
// node tools/video/library.mjs tmp/vid/cap tmp/orig/HamqYt5WAAASkwL.jpg   (the photo is from the quoted post; it is not kept here)
import fs from "node:fs"; import http from "node:http"; import { homedir } from "node:os";
const { chromium } = await import(`${homedir()}/.agents/skills/reply-video/kit/browser.mjs`), [out, photo] = process.argv.slice(2), geo = { rects: {}, frames: {} }, W = 1280, H = 836;
const srv = http.createServer((_, r) => { r.writeHead(200, { "content-type": "text/html" }); r.end(fs.readFileSync("dist-one/index.html")); }).listen(5297), at = "http://localhost:5297/tools/pattern-studies?";
const b = await chromium.launch({ args: ["--use-mock-keychain", "--password-store=basic", "--use-angle=metal", "--enable-gpu"] }), num = (i) => String(i).padStart(3, "0");
const page = async (w, h, s, q) => { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: s }); p.setDefaultTimeout(8000); if (q !== undefined) { await p.goto(at + q); await p.addStyleTag({ content: ".tab{display:none!important}" }); await p.waitForTimeout(2500); } return p; };
const bare = async (p) => { await p.keyboard.press("h"); await p.waitForTimeout(900); };
// The page of the book, and the same flowers from the tool at the same place and size.
const beside = async () => {
  const p = await page(1100, 1200, 1.5, `p=garden&a=${1100 / 231.6}`); await bare(p); const right = (await p.screenshot({ clip: { x: 68, y: 178, width: 636, height: H } })).toString("base64");
  const q = await page(W, H, 1.5), left = fs.readFileSync(photo).toString("base64"), k = 0.604;
  await q.setContent(`<style>body{margin:0;background:#231f1b;height:${H}px;display:flex;gap:8px}div{width:636px;height:${H}px;overflow:hidden;position:relative}img{position:absolute}b{position:absolute;left:24px;top:24px;padding:9px 18px 11px;background:#f7f0e0;color:#231f1b;font:600 34px Bodoni}@font-face{font-family:Bodoni;font-weight:600;src:url(data:font/woff2;base64,${fs.readFileSync(`${homedir()}/.agents/skills/reply-video/kit/fonts/libre-bodoni-latin-600-normal.woff2`).toString("base64")})}</style><div><img style="width:${1540 * k}px;left:${-480 * k}px;top:${-100 * k}px" src="data:image/jpeg;base64,${left}"><b>The book, 1928</b></div><div><img style="width:636px" src="data:image/png;base64,${right}"><b>The tool</b></div>`);
  await q.waitForTimeout(600); await q.screenshot({ path: `${out}/beside.png` });
};
// The garden's inks, apart, coming down onto the paper: the page's own move, stepped one frame at a time, and numbered backwards so they lift.
const press = async () => {
  const p = await page(W, H, 1.5, "p=garden&v=layers"), n = 72; await p.addStyleTag({ content: ".slip{visibility:hidden}" }); await p.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent === "hide the marks").click()); await p.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent === "put it together").click());
  const ms = await p.evaluate(async () => { await new Promise((r) => requestAnimationFrame(r)); window.moves = document.getAnimations(); moves.forEach((a) => a.pause()); return Math.max(...moves.map((a) => a.effect.getComputedTiming().endTime)); });
  for (let i = 0; i < n; i++) { await p.evaluate((t) => moves.forEach((a) => { a.currentTime = Math.min(t, a.effect.getComputedTiming().endTime - 0.01); }), (ms * i) / (n - 1)); await p.screenshot({ path: `${out}/lift-${num(n - 1 - i)}.png` }); }
  geo.frames.lift = { n };
};
const colors = async () => {
  const p = await page(W, H, 1.5, "p=garden&a=3"), mix = p.locator(".door", { hasText: "shuffle" }), r = await mix.boundingBox(); geo.rects.mix = [r.x, r.y, r.width, r.height]; await p.mouse.move(1200, 820); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/dye-0.png` });
  for (let i = 1; i < 7; i++) { await mix.click(); await p.mouse.move(1200, 820); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/dye-${i}.png` }); }
};
const papers = async () => { const p = await page(W, H, 1.5, "p=urns"); for (const [id, a] of [["urns", 2.6], ["hooks", 3.4], ["tulips", 3.2], ["kites", 5], ["heads", 3], ["squares", 2.2], ["silk", 4.4], ["sprigs", 3.6], ["garden", 2.4]]) { await p.goto(`${at}p=${id}&a=${a}`); await p.addStyleTag({ content: ".tab{display:none!important}" }); await p.waitForTimeout(1200); await bare(p); await p.screenshot({ path: `${out}/p-${id}.png` }); } };
const sweep = async () => {
  const p = await page(W, H, 1.5, "p=garden&v=book"), n = 72; await p.addStyleTag({ content: ".swatch[aria-current=true] i{text-decoration:none!important}" }); await p.waitForFunction(() => document.querySelectorAll(".swatch canvas").length === 48 && !document.querySelector(".swatch canvas:not(.on)"), undefined, { timeout: 30000 }); await p.waitForTimeout(500);
  const [a, z] = await p.evaluate(() => { const b = document.querySelector(".book"), y = (e) => e.getBoundingClientRect().top + b.scrollTop, s = [...b.querySelectorAll("section")]; return [y(s[0]) - 24, y(s.at(-1)) - innerHeight]; });
  for (let i = 0; i < n; i++) { const t = i / (n - 1), e = t < 0.12 ? (t * t) / 0.24 : t > 0.88 ? 0.88 - (1 - t) ** 2 / 0.24 : t - 0.06; await p.evaluate((y) => { document.querySelector(".book").scrollTop = y; }, a + ((z - a) * e) / 0.88); await p.screenshot({ path: `${out}/book-${num(i)}.png` }); } geo.frames.book = { n };
};
await Promise.all([beside(), press(), colors(), papers(), sweep()]); fs.writeFileSync(`${out}/geo-old.json`, JSON.stringify(geo)); await b.close(); srv.close(); console.log("done");
