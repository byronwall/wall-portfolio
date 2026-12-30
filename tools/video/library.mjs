// Adds the library shots to a capture: the 1928 book beside the tool, and a sweep down the pattern book.
// node tools/video/library.mjs tmp/vid/cap tmp/orig/HamqYt5WAAASkwL.jpg   (the photo is from the quoted post; it is not kept here)
import fs from "node:fs"; import http from "node:http"; import { homedir } from "node:os";
const { chromium } = await import(`${homedir()}/.agents/skills/reply-video/kit/browser.mjs`), [out, photo] = process.argv.slice(2), geo = JSON.parse(fs.readFileSync(`${out}/geo.json`, "utf8"));
const srv = http.createServer((_, r) => { r.writeHead(200, { "content-type": "text/html" }); r.end(fs.readFileSync("dist-one/index.html")); }).listen(5297), at = "http://localhost:5297/tools/pattern-studies?p=garden";
const b = await chromium.launch({ args: ["--use-mock-keychain", "--password-store=basic", "--use-angle=metal", "--enable-gpu"] });
const page = async (w, h, s, url) => { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: s }); p.setDefaultTimeout(8000); if (url) await p.goto(url); return p; };
const beside = async () => {
  const p = await page(1100, 1200, 3, `${at}&a=${1100 / 231.6}`); await p.waitForTimeout(2500); await p.keyboard.press("h"); await p.mouse.move(1096, 1196); await p.waitForTimeout(1200); const [x, y] = [+(process.argv[4] ?? 68), +(process.argv[5] ?? 178)], right = (await p.screenshot({ clip: { x, y, width: 636, height: 752 } })).toString("base64");
  const q = await page(1280, 752, 3), left = fs.readFileSync(photo).toString("base64"), k = 0.604;
  await q.setContent(`<style>body{margin:0;background:#fff;height:752px;display:flex;gap:8px}div{width:636px;height:752px;overflow:hidden;position:relative}img{position:absolute}b{position:absolute;left:20px;top:20px;padding:7px 14px;background:#f7f0e0;color:#231f1b;font:500 25px "Schibsted Grotesk","Libre Bodoni",sans-serif}</style><div><img style="width:${1540 * k}px;left:${-480 * k}px;top:${-100 * k}px" src="data:image/jpeg;base64,${left}"><b>The book, 1928</b></div><div><img style="width:636px" src="data:image/png;base64,${right}"><b>Pattern studies</b></div>`);
  await q.waitForTimeout(500); await q.screenshot({ path: `${out}/beside.png` });
};
const sweep = async () => {
  const p = await page(1600, 940, 2, `${at}&v=book`), n = 78; await p.addStyleTag({ content: ".swatch[aria-current=true] i{text-decoration:none!important}" }); await p.waitForFunction(() => document.querySelectorAll(".swatch canvas").length === 48 && document.querySelectorAll(".swatch canvas:not(.on)").length === 0, undefined, { timeout: 30000 }); await p.waitForTimeout(600);
  const [a, z] = await p.evaluate(() => { const b = document.querySelector(".book"), y = (e) => e.getBoundingClientRect().top + b.scrollTop, s = [...b.querySelectorAll("section")]; return [y(s[0]) - 24, y(s.at(-1)) - innerHeight]; });
  for (let i = 0; i < n; i++) { const t = i / (n - 1), e = t < 0.12 ? (t * t) / 0.24 : t > 0.88 ? 0.88 - (1 - t) ** 2 / 0.24 : t - 0.06; await p.evaluate((y) => { document.querySelector(".book").scrollTop = y; }, a + ((z - a) * e) / 0.88); await p.screenshot({ path: `${out}/book-${String(i).padStart(3, "0")}.png` }); }
  geo.frames.book = { n }; console.log("swept", Math.round(a), "to", Math.round(z));
};
await Promise.all([beside(), sweep()]); fs.writeFileSync(`${out}/geo.json`, JSON.stringify(geo)); await b.close(); srv.close();
