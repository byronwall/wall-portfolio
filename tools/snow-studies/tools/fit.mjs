// Finds the weather that grows closest to each Bentley photo: many random crystals first, then small changes to the best.
// A match counts the ice and the gaps between the arms alike. Star shapes are searched without web ice: it fills the gaps that make them.
// node tools/fit.mjs [random count] [rounds] [numbers, such as 894,895] -> tmp/fit.json. Needs the dev server. With numbers, the other results stay.
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core"; const many = +(process.argv[2] ?? 240), rounds = +(process.argv[3] ?? 6);
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--use-mock-keychain", "--password-store=basic"] });
const pages = await Promise.all([0, 1, 2].map(async () => { const p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message)); await p.routeWebSocket(/./, () => {}); await p.goto("http://localhost:5207/lab.html"); await p.waitForFunction(() => document.title === "ready"); return p; }));
const STARS = [872, 894, 895, 896, 897, 899], only = (process.argv[4] ?? "").split(",").filter(Boolean).map(Number), all = await pages[0].evaluate(() => window.fit.targets()), T = all.filter((t) => !only.length || only.includes(t.n)), old = only.length ? JSON.parse(readFileSync("tmp/fit.json", "utf8")) : []; for (const t of T) t.best = [];
const stars = T.every((t) => STARS.includes(t.n)), bare = (k) => ({ ...k, web: k.web.map(() => 0) });
const RS = 72, TS = 20, score = (a, b) => { let lo = 0, hi = 0, gl = 0, gh = 0; for (let r = 0; r < RS; r++) for (let t = 0; t < TS; t++) { const p = a[r * TS + t], q = b[r * TS + t]; lo += Math.min(p, q) * (r + .5); hi += Math.max(p, q) * (r + .5); gl += Math.min(1 - p, 1 - q) * (r + .5); gh += Math.max(1 - p, 1 - q) * (r + .5); } return (lo / hi + gl / gh) / 2; };
const add = ({ k, m }) => { for (const t of T) { if (STARS.includes(t.n) && k.web.some((v) => v > 0)) continue; t.best.push({ k, s: score(t.m, m) }); t.best.sort((a, b) => b.s - a.s); t.best.length = Math.min(3, t.best.length); } };
const run = async (jobs) => { await Promise.all(pages.map(async (p) => { while (jobs.length) { const j = jobs.shift(); add(await p.evaluate((j) => { const k = j.k ?? window.chance(); if (j.bare) k.web = k.web.map(() => 0); return { k, m: window.fit.outline(window.gl, k) }; }, j)); } })); };
const snap = (v) => Math.round(Math.min(1, Math.max(0, v)) * 35) / 35, R = Math.random;
const near = (k) => { const t = R() * 23, w = 1.2 + R() * 4, d = (R() - .5) * .9, web = !stars && R() < .25, f = (c, on) => c.map((v, i) => on ? snap(v + d * Math.exp(-(((i - t) / w) ** 2))) : v), sh = R() < .3 ? Math.round((R() - .5) * 5) : 0, s = (c) => sh ? c.map((_, i) => c[Math.min(23, Math.max(0, i + sh))]) : c; return { branch: s(f(k.branch, !web)), web: s(f(k.web, web)) }; };
const say = (w) => console.log(w, T.map((t) => `${t.n}:${t.best[0].s.toFixed(2)}`).join(" ")), save = () => writeFileSync("tmp/fit.json", JSON.stringify(all.map((t) => T.includes(t) ? t : old.find((o) => o.n === t.n))));
await run([...await pages[0].evaluate(() => window.CRYSTALS.map((c) => c.sky)), ...Array(many).fill(null)].flatMap((k, i) => stars || i < 48 || i % 2 ? [{ k: k ?? undefined, bare: stars || i % 2 }] : [{ k: k ?? undefined }])); say("random"); save();
for (let i = 0; i < rounds; i++) { await run(T.flatMap((t) => [near(t.best[0].k), near(t.best[0].k), near(t.best[i % 3].k)].map((k) => ({ k: STARS.includes(t.n) ? bare(k) : k })))); say(`round ${i + 1}`); save(); }
await b.close();
