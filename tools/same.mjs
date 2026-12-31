// Is the ice the same, site for site, on two servers? node tools/same.mjs <old url> <new url> [random crystals]
// Each crystal is grown alone, in a bed, at the pace of the screen, from a kept moment, and after a change of weather.
import { createRequire } from "node:module";
const { chromium } = createRequire(process.env.PW ?? new URL("../../plan-viewer/package.json", import.meta.url))("playwright-core");
const [, , a = "http://localhost:5207/", z = "http://localhost:5217/", n = "50"] = process.argv;
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--use-mock-keychain", "--password-store=basic"] });
const grow = async (url) => {
  const p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("console", (m) => m.type() === "error" && console.log("ERR", m.text())); await p.routeWebSocket(/./, () => {}); await p.goto(url + "lab.html"); await p.waitForFunction(() => document.title === "ready");
  const r = await p.evaluate(async (n) => {
    const { Sim, Bed } = await import("/src/sim.ts"), { weather, N } = await import("/src/weather.ts"), { CRYSTALS, chance } = await import("/src/crystals.ts"), gl = window.gl;
    let s = 2026; const rand = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const skies = [...CRYSTALS.map((c) => c.sky), ...Array.from({ length: n }, () => chance(rand))], frame = () => new Promise((ok) => requestAnimationFrame(ok));
    const hash = (a) => { const u = new Uint32Array(a.buffer); let h = 0, ice = 0; for (let i = 3; i < u.length; i += 4) if (a[i] > 0) { ice++; h = (Math.imul(h, 31) + u[i]) | 0; h = (Math.imul(h, 31) + u[i - 1]) | 0; } return `${ice}:${h}`; };
    const sim = new Sim(gl, 200), bed = new Bed(gl, 200), of = (l) => { const a = new Float32Array(sim.W * sim.H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, l.f); gl.readPixels(0, 0, sim.W, sim.H, gl.RGBA, gl.FLOAT, a); return hash(a); };
    const out = { alone: [], bed: [], paced: [], moment: [], turn: [], seed: [], bedPaced: [] }, t0 = performance.now();
    for (const k of skies) { const w = weather(k, 200); sim.seed(w(2).rho); sim.grow(w); out.alone.push(`${hash(sim.read())} ${sim.steps} ${sim.radius}`); }
    for (let i = 0; i < skies.length; i += 48) { const all = skies.slice(i, i + 48).map((k) => bed.plant(weather(k, 200))); bed.grow(); out.bed.push(...all.map((s) => `${of(s.leaf)} ${s.radius}`)); all.forEach((s) => bed.free(s)); }
    for (const k of skies.filter((_, i) => i % 4 === 0)) { const w = weather(k, 200); sim.seed(w(2).rho); while (!sim.grow(w, 11)) await frame(); out.paced.push(`${hash(sim.read())} ${sim.steps} ${sim.radius}`); }
    { const all = skies.slice(0, 18).map((k) => bed.plant(weather(k, 200))); while (all.some((s) => !s.done)) { bed.grow(8); await frame(); } out.bedPaced.push(...all.map((s) => `${of(s.leaf)} ${s.radius}`)); all.forEach((s) => bed.free(s)); }
    for (const [j, k] of skies.filter((_, i) => i % 3 === 0).entries()) { // the same past up to moment kk, then other air
      const kk = 3 + (j * 5) % 17, at = kk / (N - 1) * 200, k2 = { branch: k.branch.map((v, i) => i <= kk ? v : [1 / 35, 15 / 35, 27 / 35, 34 / 35][j % 4]), web: k.web.map((v, i) => i <= kk ? v : j % 5 ? 0 : 21 / 35) }, w = weather(k, 200), w2 = weather(k2, 200);
      sim.seed(w(2).rho); if (j % 2) sim.grow(w); else for (let i = 0; i < 40 && !sim.grow(w, 11); i++) await frame(); const m = sim.before(at);
      if (m) { const s = bed.plant(w2, m); bed.grow(); out.moment.push(of(s.leaf)); bed.free(s); } else out.moment.push("none");
      sim.turn(at, w2(2).rho); sim.grow(w2); out.turn.push(hash(sim.read())); sim.seed(w2(2).rho); sim.grow(w2); out.seed.push(hash(sim.read()));
    }
    out.ms = Math.round(performance.now() - t0); return out;
  }, +n);
  await p.close(); return r;
};
const A = await grow(a), Z = await grow(z), ice = (t) => t.split(" ")[0]; let bad = 0;
const check = (what, x, y) => { const odd = x.filter((v, i) => v !== y[i]).length; bad += odd; console.log(odd ? "FAIL" : "ok  ", what, `${x.length - odd} of ${x.length} the same`); };
check("new alone = old alone (ice, steps, tip)", Z.alone, A.alone); check("new bed = old alone", Z.bed.map(ice), A.alone.map(ice)); check("new at the pace of the screen = old alone", Z.paced, A.alone.filter((_, i) => i % 4 === 0));
check("new bed at the pace of the screen = old alone", Z.bedPaced.map(ice), A.alone.slice(0, 18).map(ice)); check("new from a kept moment = old from the seed", Z.moment.filter((v) => v !== "none"), A.seed.filter((_, i) => Z.moment[i] !== "none"));
check("new after a change of weather = old from the seed", Z.turn, A.seed); check("old from a kept moment = old from the seed", A.moment.filter((v) => v !== "none"), A.seed.filter((_, i) => A.moment[i] !== "none"));
console.log(`old ${A.ms} ms, new ${Z.ms} ms, ${Z.moment.filter((v) => v === "none").length} of ${Z.moment.length} had no kept moment`); await b.close(); process.exitCode = bad ? 1 : 0;
