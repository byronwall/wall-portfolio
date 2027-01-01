// Grows the library that src/match.ts searches: about 2,600 crystals, of which it keeps the 1,480 that are least like each other.
// node tools/library.mjs -> src/library.json. Needs the dev server.
import { createRequire } from "node:module"; import { writeFileSync } from "node:fs";
const { chromium } = createRequire(new URL("../../plan-viewer/package.json", import.meta.url))("playwright-core"), KEEP = 1480, t0 = Date.now();
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--use-mock-keychain", "--password-store=basic"] });
try {
  const p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message)); await p.routeWebSocket(/./, () => {}); await p.goto("http://localhost:5207/lab-match.html"); await p.waitForFunction(() => document.title === "ready");
  const all = await p.evaluate(() => window.skies(1)); console.log(all.length, "skies"); const out = [];
  for (let i = 0; i < all.length; i += 240) { out.push(...await p.evaluate((k) => window.lines(k), all.slice(i, i + 240))); console.log(out.length, Math.round((Date.now() - t0) / 1000) + " s"); }
  const kept = await p.evaluate(([t, n]) => window.spread(t, n), [out.filter(Boolean), KEEP]);
  writeFileSync(new URL("../src/library.json", import.meta.url), "[\n" + kept.map((t) => JSON.stringify(t)).join(",\n") + "\n]\n"); console.log(kept.length, "kept", Math.round((Date.now() - t0) / 1000) + " s");
} finally { await b.close(); }
