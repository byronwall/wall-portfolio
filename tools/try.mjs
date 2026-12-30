// Works the sheet with a real mouse and checks what changed, that nothing jumped, and how fast it draws.
import { createRequire } from "node:module";
import { resolve } from "node:path";
const { chromium } = createRequire(resolve(import.meta.dirname, "../../plan-viewer/package.json"))("playwright-core");
const b = await chromium.launch({ args: ["--use-mock-keychain", "--password-store=basic", "--use-angle=metal", "--enable-gpu"] }), errs = [];
let bad = 0; const ok = (n, v, x = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", n, x); };
try {
  const pg = await b.newPage({ viewport: { width: 1680, height: 1000 }, deviceScaleFactor: 1 }); pg.on("pageerror", (e) => errs.push(e.message)); pg.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  const q = async () => { await pg.waitForTimeout(260); return new URL(pg.url()).searchParams; }, shot = (n) => pg.screenshot({ path: `tmp/ui-${n}.png` }), line = (n) => pg.locator(".line", { has: pg.locator(`span:first-child:text-is("${n}")`) });
  const rects = () => pg.evaluate(() => [...document.querySelectorAll(".label h1,.line,.line>i,.rail,.dabs,.foot button")].map((e) => { const r = e.getBoundingClientRect(); return e.tagName === "I" ? [r.x, r.y] : [r.x, r.y, r.width, r.height]; }).flat());
  const same = (a, c) => a.length === c.length && a.every((v, i) => Math.abs(v - c[i]) < 0.5);
  await pg.goto("http://localhost:5191/?p=hooks"); await pg.waitForTimeout(500); await shot("pulling"); await pg.waitForTimeout(1200); await shot("cover");
  const top = async () => (await rects()).slice(0, 24), t0 = await top(); await pg.locator(".unfold").click(); await pg.waitForTimeout(450); ok("unfolding moves nothing above it", same(t0, await top())); await shot("unfolded");
  const r0 = await rects();
  await pg.mouse.click(120, 200); await pg.waitForTimeout(500); ok("click turns the block", (await q()).get("t") === "90");
  await pg.mouse.move(200, 100); await pg.mouse.wheel(0, 300); ok("scroll scales", +(await q()).get("a") > 3.6);
  await pg.mouse.move(200, 150); await pg.mouse.down(); await pg.mouse.move(330, 152, { steps: 8 }); await pg.mouse.up(); ok("drag slides rows", (await q()).has("m"), (await q()).get("m"));
  for (const n of ["repeat", "laid"]) { await line(n).click(); } let u = await q(); ok("words step on", u.get("s") === "straight" && u.get("l") === "ripple"); await shot("ripple");
  await line("laid").click(); await pg.mouse.move(1200, 420); await pg.waitForTimeout(200); await shot("glass"); await line("laid").click(); await pg.waitForTimeout(200); await shot("wheel"); await line("laid").click();
  const box = await line("ink").boundingBox(); await pg.mouse.move(box.x + 30, box.y + 10); await pg.mouse.down(); await pg.mouse.move(box.x + 120, box.y + 10, { steps: 6 }); await pg.mouse.up(); ok("drag a line", +(await q()).get("w") > 0.7);
  ok("nothing on the label moved", same(r0, await rects()));
  await pg.locator(".dabs button").nth(2).click(); await shot("shelf"); await pg.locator(".shelf button").nth(17).click(); ok("ink changes", (await q()).get("i")?.includes("8397ae")); await pg.keyboard.press("Escape"); ok("Escape shuts the shelf", (await pg.locator(".shelf").count()) === 0);
  await pg.locator("text=as it was").click(); u = await q(); ok("reset", [...u.keys()].join() === "p", u.toString());
  await pg.locator("text=other inks").click(); await pg.waitForTimeout(1300); await shot("reink");
  await pg.keyboard.press("ArrowRight"); ok("arrow turns the page", (await q()).get("p") === "pods"); await pg.goto("http://localhost:5191/?p=ogee&on=border"); await pg.waitForTimeout(1900); await shot("border"); await pg.keyboard.press("h"); await pg.waitForTimeout(700); await shot("border-away"); await pg.keyboard.press("h"); await pg.waitForTimeout(500);
  const steps = await pg.evaluate(async () => { const s = await import(performance.getEntriesByType("resource").map((r) => r.name).find((r) => r.includes("/src/state.ts"))), o = []; s.setSetting("cover"); const a = performance.now(); while (performance.now() - a < 900) { await new Promise(requestAnimationFrame); const r = document.querySelector(".label").getBoundingClientRect(); o.push([r.x, r.y, r.width, r.height]); } return { n: new Set(o.map(String)).size, most: Math.max(...o.slice(1).map((r, i) => Math.abs(r[2] - o[i][2]))), all: Math.abs(o[0][2] - o.at(-1)[2]) }; }); ok("a border turns into a cover smoothly", steps.n > 20 && steps.most < steps.all * 0.15, JSON.stringify(steps));
  await pg.locator(".doors button").first().click(); await pg.waitForTimeout(3000); await shot("book"); await pg.keyboard.press("Escape"); ok("Escape shuts the book", (await pg.locator(".book").count()) === 0);
  await pg.keyboard.press("h"); await pg.waitForTimeout(700); ok("h puts the label away", (await pg.locator(".label").count()) === 0); await pg.keyboard.press("h");
  // Every plate: how long opening it takes to paint.
  await pg.goto("http://localhost:5191/"); await pg.waitForTimeout(500);
  const t = await pg.evaluate(async () => { const s = await import(performance.getEntriesByType("resource").map((r) => r.name).find((r) => r.includes("/src/state.ts"))), { PLATES } = await import("/src/plates/index.ts"), o = []; for (const p of PLATES) { const a = performance.now(); s.open(p); await new Promise((r) => requestAnimationFrame(() => setTimeout(r))); o.push([p.id, Math.round(performance.now() - a)]); } return o.sort((a, c) => c[1] - a[1]); }); ok("opens in 100 ms", t[0][1] <= 100, JSON.stringify(t.slice(0, 6)));
  const f = await pg.evaluate(async () => { const s = await import(performance.getEntriesByType("resource").map((r) => r.name).find((r) => r.includes("/src/state.ts"))); s.setLook("lay", "ripple"); await new Promise((r) => setTimeout(r, 300)); let n = 0; const a = performance.now(); while (performance.now() - a < 1000) { await new Promise(requestAnimationFrame); n++; } return n; }); ok("ripple frames in a second", f > 50, f);
  ok("no page errors", !errs.length, errs.join("|")); await pg.setViewportSize({ width: 390, height: 844 }); await pg.goto("http://localhost:5191/?p=night"); await pg.waitForTimeout(1900); await shot("phone");
} finally { await b.close(); } console.log(bad ? `${bad} failed` : "all passed"); process.exit(bad ? 1 : 0);
