// Times what a person feels, frame by frame. node tools/perf.mjs [url] [2560x1300@2] [storm|one|tray|lab] [fence]
// Each frame: gap = time since the last frame, cpu = time in the frame's script, gpu = GPU time of its WebGL calls (timer query).
// With "fence" each frame ends with a readPixels, so `cost` is script + GPU, and the gaps are not what a person sees.
import { createRequire } from "node:module";
const { chromium } = createRequire(process.env.PW ?? new URL("../../plan-viewer/package.json", import.meta.url))("playwright-core");
const [, , base = "http://localhost:5207/", size = "2560x1300@2", what = "storm", fence = ""] = process.argv, [w, h, dpr] = size.split(/[x@]/).map(Number);
const b = await chromium.launch({ channel: "chrome", headless: !process.env.HEAD, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--use-mock-keychain", "--password-store=basic", "--enable-webgl-developer-extensions"] });
const x = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }), p = await x.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message));
await p.routeWebSocket(/./, () => {});
if (what === "lab") await p.addInitScript(() => localStorage.setItem("snow-mode", "model"));
await p.addInitScript((fence) => {
  let a = 12345; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // the same storm each run
  const F = window.__f = { frames: [], gl: null, ext: null }, get = HTMLCanvasElement.prototype.getContext, NAMES = ["step (one)", "fields", "lit", "lit, cut out", "sky", "paste", "step (bed)", "tips"]; let pastes = 0, open = [], lastT = 0, made = 0, part = null, frame = null;
  const split = fence === "split", swap = (name) => { const gl = F.gl, e = F.ext; if (part) { gl.endQuery(e.TIME_ELAPSED_EXT); open.push(part); part = null; } if (name) { part = { q: gl.createQuery(), f: frame, name }; gl.beginQuery(e.TIME_ELAPSED_EXT, part.q); } };
  HTMLCanvasElement.prototype.getContext = function (kind, ...r) {
    const c = get.call(this, kind, ...r); if (kind !== "webgl2" || !c || F.gl || !this.isConnected) return c;
    F.gl = c; F.ext = c.getExtension("EXT_disjoint_timer_query_webgl2"); const draw = c.drawArrays.bind(c); c.drawArrays = (m, i, n) => { if (m === c.TRIANGLE_STRIP) pastes++; draw(m, i, n); };
    const make = c.createProgram.bind(c), use = c.useProgram.bind(c); c.createProgram = () => { const p = make(); p.__n = NAMES[made++] ?? "?"; return p; }; c.useProgram = (p) => { if (split && frame && part?.name !== p.__n) swap(p.__n); use(p); }; return c;
  };
  const raf = window.requestAnimationFrame.bind(window), px = new Uint8Array(4);
  window.requestAnimationFrame = (cb) => raf((t) => {
    const gl = F.gl, e = F.ext, f = { at: t, gap: lastT ? t - lastT : 0, cpu: 0, cost: 0, gpu: -1, pastes: 0, parts: {} }; lastT = t; pastes = 0;
    for (const o of open.slice()) if (gl.getQueryParameter(o.q, gl.QUERY_RESULT_AVAILABLE)) { const ms = gl.getQueryParameter(o.q, gl.QUERY_RESULT) / 1e6; if (o.name) { o.f.parts[o.name] = (o.f.parts[o.name] ?? 0) + ms; o.f.gpu = Math.max(0, o.f.gpu) + ms; } else o.f.gpu = ms; gl.deleteQuery(o.q); open.splice(open.indexOf(o), 1); }
    let q = null; if (gl && e && !fence && open.length < 8) { q = gl.createQuery(); gl.beginQuery(e.TIME_ELAPSED_EXT, q); }
    if (gl && e && split) { frame = f; swap("other"); }
    const t0 = performance.now(); cb(t); f.cpu = performance.now() - t0;
    if (q) { gl.endQuery(e.TIME_ELAPSED_EXT); open.push({ q, f }); } if (split && frame) { swap(null); frame = null; }
    if (gl && fence === "fence") { const was = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, was); f.cost = performance.now() - t0; }
    f.pastes = pastes; F.frames.push(f);
  });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) (F.long ??= []).push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ["longtask"] });
}, fence);
const sums = {}; // for perf-lab: totals of each part, by its letter
const now = () => p.evaluate(() => performance.now());
/** The frames between two times, as numbers. */
const cut = async (name, t0, t1, extra = {}) => {
  const r = await p.evaluate(([t0, t1]) => {
    const f = window.__f.frames.filter((f) => f.at >= t0 && f.at <= t1), s = (k) => { const v = f.map((x) => x[k]).filter((x) => x >= 0).sort((a, b) => a - b), at = (q) => +(v[Math.min(v.length - 1, Math.floor(v.length * q))] ?? 0).toFixed(1); return v.length ? `${at(.5)} / ${at(.95)} / ${at(1)}` : "none"; };
    return { frames: f.length, fps: +(f.length / Math.max(1, t1 - t0) * 1000).toFixed(1), "gap ms (med / p95 / max)": s("gap"), "over 25 ms": f.filter((x) => x.gap > 25).length, "over 50 ms": f.filter((x) => x.gap > 50).length, "cpu ms": s("cpu"), "gpu ms": s("gpu"), "cost ms (fenced)": s("cost"), parts: Object.fromEntries(Object.entries(f.reduce((a, x) => { for (const k in x.parts) a[k] = (a[k] ?? 0) + x.parts[k]; return a; }, {})).map(([k, v]) => [k, +(v / Math.max(1, f.length)).toFixed(2)])), "long tasks (count, longest ms)": ((l) => `${l.length}, ${Math.max(0, ...l)}`)((window.__f.long ?? []).filter(([a]) => a >= t0 && a <= t1).map(([, d]) => d)) };
  }, [t0, t1]);
  console.log(JSON.stringify({ what: name, ms: Math.round(t1 - t0), ...extra, ...r })); const k = name.split(/[: ]/)[0]; sums[`${k}_ms`] = (sums[`${k}_ms`] ?? 0) + t1 - t0; sums[`${k}_worst_gap`] = Math.max(sums[`${k}_worst_gap`] ?? 0, +r["gap ms (med / p95 / max)"].split(" / ")[2]); sums[`${k}_slow_frames`] = (sums[`${k}_slow_frames`] ?? 0) + r["over 25 ms"];
};
const field = () => p.waitForFunction(() => { const [a, b] = (document.querySelector("canvas.ice").dataset.field ?? "0/1").split("/"); return a === b && +b > 0; }, null, { timeout: +(process.env.T ?? 30) * 1000, polling: 50 }).catch(() => console.log("  not all grown in time"));
const grown = () => p.waitForFunction(() => document.querySelector("canvas.ice").dataset.grown === "1", null, { timeout: 90000, polling: 16 });
const flakes = () => p.evaluate(() => { const l = document.querySelector(".side").offsetWidth, cx = l + (innerWidth - l) / 2, cy = innerHeight / 2; return window.flakes().filter((f) => f.x > l + 80 && f.x < innerWidth - 80 && f.y > 80 && f.y < innerHeight - 80).sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)); });
const first = () => p.evaluate(() => { const F = window.__f, f = F.frames.find((f) => f.pastes > 0); return f ? Math.round(f.at) : -1; });
const one = async () => { // into one crystal, a ring, the five previews, four endings
  const room = await p.evaluate(() => { const l = document.querySelector(".side").offsetWidth, w = innerWidth - l; return { x: l + w / 2, y: innerHeight / 2, fit: Math.min(w, innerHeight) * .465 }; });
  let t = await now(); await grown(); const t1 = await now(); await cut("d: click to the full crystal, grown", t, t1); await p.waitForTimeout(400);
  const at = [room.x + room.fit * .7 * Math.cos(Math.PI / 6), room.y - room.fit * .7 * Math.sin(Math.PI / 6)];
  t = await now(); await p.mouse.move(at[0] - 60, at[1] + 40); await p.mouse.move(at[0], at[1], { steps: 30 }); await p.waitForTimeout(300); await cut("d2: pointer over the crystal", t, await now());
  t = await now(); await p.mouse.click(at[0], at[1]); await p.waitForFunction(() => document.querySelectorAll(".offer canvas").length === 5, null, { polling: 16 }); const t2 = await now();
  await p.waitForFunction(() => [...document.querySelectorAll(".offer canvas")].every((c) => c.dataset.is), null, { timeout: 60000, polling: 50 }); await cut("e: click a ring to five finished previews", t, await now(), { "offer shown after ms": Math.round(t2 - t) });
  t = await now(); await p.waitForTimeout(1500); await cut("e2: offer open, at rest", t, await now());
  t = await now(); await p.click(".four"); await p.waitForTimeout(900); await field(); await cut("f: four endings, grown", t, await now());
};
/** Scientist mode: "Six oars" with the settings of the model, and its 19 small pictures. */
const lab = async () => {
  const tiles = () => p.waitForFunction(() => { const c = [...document.querySelectorAll(".rungs button:not(:disabled) canvas")]; return c.length > 5 && c.every((c) => c.dataset.is) && document.querySelector("canvas.ice").dataset.grown === "1"; }, null, { timeout: 60000, polling: 50 });
  await tiles(); await cut("h: scientist mode, load to all small pictures", 0, await now());
  for (const [r, i] of [[2, 1], [2, 4]]) { const t = await now(); await p.click(`.rung:nth-child(${r}) button:nth-of-type(${i})`); await p.evaluate(() => document.querySelectorAll(".rungs canvas").forEach((c) => { c.dataset.is = ""; })); /* the old pictures do not count */ await tiles(); await cut(`h2: click small picture ${r}, ${i} to all new ones`, t, await now()); }
  const l = await (await p.$(".lane.dial")).boundingBox(), t = await now(); await p.mouse.move(l.x + 20, l.y + 40); for (let i = 0; i < 60; i++) { await p.mouse.move(l.x + 20, l.y + 40 + i * 4); await p.waitForTimeout(16); } await cut("h3: pointer along a curve", t, await now());
};
await p.goto(base + (what === "tray" ? "#plate.0" : what === "lab" ? "#m7777777777777777777777777mq4q4q4q4q4q4q4q4q4q4q49i9i9i9i9i9i9i9i9i9i9i9icwrrrrrrrrrrrrrrrrrrrrrrngngngngngngngngngngngngtmzzzzzzzzzzzzzzzzzzzzzz000000000000000000000000000000000000000000000000at.0" : ""));
if (what === "lab") await lab();
else if (what === "tray") { await field(); await cut("g: The 48, load to all grown", 0, await now(), { "first crystal ms": await first() }); const t = await now(); await p.waitForTimeout(2000); await cut("g2: The 48 at rest", t, await now()); }
else {
  await p.waitForFunction(() => window.flakes?.().length); const on = (await flakes())[0]; await p.mouse.move(on.x, on.y); // the pointer on a crystal holds the storm still, so that the first crystals can all finish
  await field(); let t = await now(); await cut("a: first view, load to all grown (no drift)", 0, t, { "first crystal ms": await first(), crystals: await p.evaluate(() => document.querySelector("canvas.ice").dataset.field) });
  await p.mouse.move(w - 5, h - 5); await p.waitForTimeout(6000); t = await now(); await p.waitForTimeout(5000); await cut("b: idle drift", t, await now(), { "finished of those in view": await p.evaluate(() => document.querySelector("canvas.ice").dataset.field) });
  if (what === "storm") {
    t = await now(); await p.mouse.move(w * .6, h * .5); await p.mouse.down(); for (let i = 0; i < 40; i++) { await p.mouse.move(w * .6 - i * 12, h * .5 + i * 5); await p.waitForTimeout(16); } await p.mouse.up(); await cut("c1: drag (to new crystals)", t, await now());
    t = await now(); await field(); await cut("c1b: after the drag, new crystals grown", t, await now());
    t = await now(); for (let i = 0; i < 20; i++) { await p.mouse.wheel(0, -60); await p.waitForTimeout(30); } await cut("c2: zoom in", t, await now()); t = await now(); await field(); await cut("c2b: after zoom in, sharp again", t, await now());
    t = await now(); for (let i = 0; i < 25; i++) { await p.mouse.wheel(0, 60); await p.waitForTimeout(30); } await cut("c3: zoom out", t, await now()); t = await now(); await field(); await cut("c3b: after zoom out, all grown", t, await now());
  } else { const f = (await flakes())[0]; await p.mouse.move(f.x, f.y); await p.waitForTimeout(300); const g = (await flakes()).find((q) => q.key === f.key); await p.mouse.click(g.x, g.y); await one(); }
}
if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
console.log(`PERF ${JSON.stringify(sums)}`); await b.close();
