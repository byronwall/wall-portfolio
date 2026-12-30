// Photographs plates in the running app and sets them on numbered contact sheets.
// node tools/sheet.mjs [--only id,id] [--cols 5] [--out tmp/sheet]
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
const { chromium } = createRequire(resolve(import.meta.dirname, "../../plan-viewer/package.json"))("playwright-core");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const base = "http://localhost:5191", only = arg("only", "")?.split(",").filter(Boolean), cols = +arg("cols", 5), out = arg("out", "tmp/sheet"), W = 600, H = 740;
mkdirSync("tmp/plates", { recursive: true });
const b = await chromium.launch({ args: ["--use-mock-keychain", "--password-store=basic", "--use-angle=metal", "--enable-gpu"] });
const errors = [];
try {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, reducedMotion: "reduce" }), p0 = await ctx.newPage();
  await p0.goto(base); const chapters = await p0.evaluate(async () => { const m = await import("/src/plates/index.ts"); return m.CHAPTERS.map((c) => ({ name: c.name, says: c.says, plates: c.plates.map((p) => ({ id: p.id, name: p.name, by: p.by, n: m.PLATES.indexOf(p) + 1 })) })); });
  const all = chapters.flatMap((c) => c.plates).filter((p) => !only.length || only.includes(p.id)), queue = [...all];
  await Promise.all([0, 1, 2, 3].map(async () => { const pg = await ctx.newPage(); pg.on("pageerror", (e) => errors.push(e.message)); pg.on("console", (m) => m.type() === "error" && errors.push(m.text())); while (queue.length) { const p = queue.shift(); await pg.goto(`${base}/?p=${p.id}&on=sheet`); await pg.waitForTimeout(250); await pg.addStyleTag({ content: ".tab{display:none!important}" }); await pg.screenshot({ path: `tmp/plates/${p.id}.jpg`, type: "jpeg", quality: 90 }); } }));
  const font = readFileSync("node_modules/@fontsource/libre-bodoni/files/libre-bodoni-latin-400-normal.woff2").toString("base64"), ital = readFileSync("node_modules/@fontsource/libre-bodoni/files/libre-bodoni-latin-400-italic.woff2").toString("base64");
  for (const [i, c] of chapters.entries()) {
    const ps = c.plates.filter((p) => all.some((a) => a.id === p.id)); if (!ps.length) continue;
    const pg = await b.newPage({ viewport: { width: cols * 330 + 100, height: 800 }, deviceScaleFactor: 1.5 });
    await pg.setContent(`<style>@font-face{font-family:L;src:url(data:font/woff2;base64,${font})}@font-face{font-family:L;font-style:italic;src:url(data:font/woff2;base64,${ital})}body{margin:0;padding:46px 50px;background:#e9e0cc;color:#231f1b;font:20px L}h1{font-weight:400;letter-spacing:.08em;text-transform:uppercase;margin:0;font-size:38px}p{font-style:italic;margin:4px 0 26px;font-size:22px}main{display:grid;grid-template-columns:repeat(${cols},1fr);gap:26px 20px}img{display:block;width:100%}figure{margin:0}figcaption{margin-top:7px;line-height:1.25}b{font-weight:400;font-size:26px;margin-right:9px}small{display:block;font-size:16px;font-style:italic}</style><h1>${c.name}</h1><p>${c.says}</p><main>${ps.map((p) => `<figure><img src="data:image/jpeg;base64,${readFileSync(`tmp/plates/${p.id}.jpg`).toString("base64")}"><figcaption><b>${p.n}</b>${p.name}<small>${p.by}</small></figcaption></figure>`).join("")}</main>`);
    await pg.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((m) => m.decode())])); await pg.screenshot({ path: `${out}-${i + 1}.jpg`, type: "jpeg", quality: 88, fullPage: true }); await pg.close();
  }
  console.log(all.length, "plates", errors.length ? [...new Set(errors)] : "no page errors");
} finally { await b.close(); }
