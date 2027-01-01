// Shows what a tool sends to Analytics. Serves public/ as byroni.us to the real Analytics script, and stops every hit before it leaves.
//   node tools/events.mjs <tool>     the steps are in tools/<tool>/tools/events.mjs: export default async (page) => { ... }
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
const { chromium } = createRequire(new URL("./pattern-studies/package.json", import.meta.url))("playwright-core");
const tool = process.argv[2], root = new URL("../public", import.meta.url).pathname, hits = [];
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2" };
setTimeout(() => { console.log("Stopped after 60 seconds"); process.exit(1); }, 60_000).unref();
const browser = await chromium.launch({ channel: "chrome", args: ["--use-mock-keychain", "--password-store=basic", "--use-angle=metal", "--enable-gpu"] });
try {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] })).newPage();
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  await page.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.endsWith("/collect")) { for (const l of (route.request().postData() || "").split("\n")) hits.push(new URLSearchParams(u.search + "&" + l)); return route.fulfill({ status: 204 }); }
    if (u.hostname === "www.googletagmanager.com") return route.continue();
    if (u.hostname !== "byroni.us") return route.abort();
    const f = join(root, extname(u.pathname) ? u.pathname : `${u.pathname}/index.html`);
    try { await route.fulfill({ body: await readFile(f), contentType: TYPE[extname(f)] ?? "application/octet-stream" }); } catch { await route.fulfill({ status: 404 }); }
  });
  await page.goto(`https://byroni.us/tools/${tool}`); await page.waitForTimeout(2500);
  await (await import(`./${tool}/tools/events.mjs`)).default(page);
  await page.waitForTimeout(6500); // Analytics holds hits for about 5 seconds
  for (const h of hits) console.log([h.getAll("en").at(-1), h.getAll("ep.tool").at(-1), h.getAll("ep.action").at(-1), h.getAll("ep.item").at(-1)].filter(Boolean).join(" · "), " ", (h.getAll("dl").at(-1) ?? "").replace("https://byroni.us", ""));
  console.log(`${hits.length} hits, ${hits.filter((h) => h.getAll("en").at(-1) === "page_view").length} page views`);
} finally { await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 2000))]); process.exit(); } // Chrome can take long to close
