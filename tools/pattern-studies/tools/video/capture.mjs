// Photographs the release file for the quote video. pnpm one && node tools/video/capture.mjs tmp/vid/cap
import fs from "node:fs"; import http from "node:http"; import { homedir } from "node:os";
const kit = `${homedir()}/.agents/skills/reply-video/kit`, { chromium } = await import(`${kit}/browser.mjs`), launch = chromium.launch.bind(chromium);
chromium.launch = (o) => launch({ ...o, args: [...o.args, "--use-angle=metal", "--enable-gpu"] }); // the press needs the real GPU
const { start } = await import(`${kit}/capture.mjs`);
const srv = http.createServer((_, r) => { r.writeHead(200, { "content-type": "text/html" }); r.end(fs.readFileSync("dist-one/index.html")); }).listen(5299);
const k = await start("http://localhost:5299/tools/pattern-studies.html?p=posies&i=f4ead2-d8452b-1f3a63-e8b03a-3d7f5c", process.argv[2], { size: [1280, 836], scale: 1.5 }), { page: p } = k; p.setDefaultTimeout(15000);
const wait = (ms) => p.waitForTimeout(ms), part = async (n) => { const r = await p.locator(`[aria-label="Put a ${n} on the block"]`).boundingBox(); return [r.x + 14, r.y + 14]; }, dip = async (i) => { if (await p.locator(".rim .frame").count()) await p.keyboard.press("Escape"); const d = p.locator(".dabs button").nth(i); if ((await d.getAttribute("aria-pressed")) !== "true") await d.click(); };
// A line follows the pointer at 170 px for its whole length.
const pull = async (name, line, share) => { const r = await line.locator("i").boundingBox(), y = r.y + r.height / 2; await k.drag(name, [r.x + 12, y], [r.x + 12 + 170 * share, y], 40); };
await p.locator(".door", { hasText: "new" }).click(); await wait(1200);
const e = await p.locator(".rim .edge").boundingBox(), at = (x, y) => [e.x + e.width * (0.5 + x), e.y + e.height * (0.5 + y)]; k.geo.rects.block = [e.x, e.y, e.width, e.height];
await dip(1); await k.drag("one", await part("tulip"), at(0, -0.29), 54); await k.shot("one");
const bench = (n) => p.locator(".bench .line").nth(n); await pull("turn", bench(2), 3 / 7); console.log("turned:", await bench(2).locator("i").textContent()); await k.shot("four");
await dip(4); await k.drag("leaf", await part("leaf"), at(0.2, -0.2), 40); for (let i = 0; i < 3; i++) await p.keyboard.press("]"); await wait(300); await k.shot("leaf");
await dip(3); await k.drag("daisy", await part("daisy"), at(0, 0), 40); for (let i = 0; i < 3; i++) await p.keyboard.press("-"); await wait(300); await p.keyboard.press("Escape"); await p.mouse.move(700, 830); await wait(300); await k.shot("flower");
await p.locator("text=back to the sheet").click(); await wait(1500); await p.mouse.move(1000, 740); await wait(500); await k.shot("sheet");
const line = (n) => p.locator(".line", { has: p.locator(`span:first-child:text-is("${n}")`) }); { const r = await line("repeat").locator("i").boundingBox(), y = r.y + r.height / 2; await p.mouse.move(r.x + 12, y); await p.mouse.down(); await p.mouse.move(r.x + 80, y, { steps: 6 }); await p.mouse.up(); await wait(900); } console.log("repeat:", await line("repeat").locator("i").textContent()); await p.mouse.move(1000, 740); await wait(300); await k.shot("drop");
// The sheet alone, from one block across to many: the tool's own scroll, one step per picture.
await p.evaluate(() => document.activeElement?.blur()); await p.mouse.click(1240, 20); await p.keyboard.press("h"); await p.addStyleTag({ content: ".tab{display:none!important}" }); await p.mouse.move(640, 418);
const across = async () => { await wait(400); return +(new URL(p.url()).searchParams.get("a") ?? 5); }, from = await across(); await p.mouse.wheel(0, -100); const rate = Math.log(from / (await across())) / 100; // the scale grows by the same share for each step
await p.mouse.wheel(0, -(Math.log((await across()) / 1.5) / rate)); console.log("from", await across());
const n = 56, step = Math.log(6.4 / 1.5) / rate / (n - 1), t0 = Date.now(); for (let i = 0; i < n; i++) { if (i) await p.mouse.wheel(0, step); await wait(70); await k.shot(`fill-${String(i).padStart(3, "0")}`); if (i === 3) console.log((Date.now() - t0) / 4, "ms each"); } k.geo.frames.fill = { n }; console.log("to", await across());
await k.done(); srv.close();
