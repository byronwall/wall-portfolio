import * as fit from "./fit";
import { AIRS, brush, chance, pack } from "./crystals";
import { snap } from "./weather";
import { CRYSTALS, says } from "./crystals";
import { LIGHTS, Painter } from "./render";
import { sky, weather, type Sky } from "./weather";
import { Bed, Sim, fold, type Air } from "./sim";
const c = document.createElement("canvas"), gl = c.getContext("webgl2")!;
const sims = new Map<number, Sim>();
// Quick view of the ice mass, for sweeps. size = tip radius in sites.
(window as any).tile = (plan: Air | [number, Air][], size: number, most = 60000, S = 300) => {
  const sim = sims.get(size) ?? new Sim(gl, size); sims.set(size, sim);
  const at = (q: number) => Array.isArray(plan) ? plan.findLast(([r0]) => q >= r0 * size)![1] : plan;
  const t0 = performance.now(); sim.seed(at(2).rho); sim.grow(at, Infinity, size, most); const ms = performance.now() - t0, a = sim.read();
  const t = document.createElement("canvas"); t.width = t.height = S; const x = t.getContext("2d")!, im = x.createImageData(S, S), R = Math.max(sim.radius * 1.08, 20);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const [u, v] = fold((i / S * 2 - 1) * R, (j / S * 2 - 1) * R), y = Math.min(Math.round(v), Math.round(u) >> 1), k = (y * sim.W + Math.round(u)) * 4;
    const g = a[k + 3] > 0 ? 60 + 110 * Math.min(a[k + 2], 1.8) : 12;
    im.data.set([g * .92, g * .97, g, 255], (j * S + i) * 4);
  }
  x.putImageData(im, 0, 0);
  return { url: t.toDataURL("image/png"), steps: sim.steps, radius: sim.radius, ms: Math.round(ms) };
};
let painter: Painter;
(window as any).ice = (turns: [number, number, number][], light: string, size: number, S: number, most = 90000) => {
  const sim = sims.get(size) ?? new Sim(gl, size); sims.set(size, sim); painter ??= new Painter(gl);
  const k = sky(...turns), w = weather(k, size), t0 = performance.now(); sim.seed(w(2).rho); sim.grow(w, Infinity, size, most); const ms = performance.now() - t0;
  c.width = c.height = S; painter.draw(sim, S, S, { light: LIGHTS.find((l) => l.name === light)!, view: sim.radius * 1.14, q: k.branch });
  return { url: c.toDataURL("image/png"), steps: sim.steps, radius: sim.radius, ms: Math.round(ms) };
};
(window as any).crystal = (i: number, size: number, S: number) => ({ name: CRYSTALS[i].name, ...grown(CRYSTALS[i].sky, CRYSTALS[i].light, S, size) });
const grown = (k: Sky, light: string, S: number, size = 200) => {
  const sim = sims.get(size) ?? new Sim(gl, size); sims.set(size, sim); painter ??= new Painter(gl);
  const w = weather(k, size), t0 = performance.now(); sim.seed(w(2).rho); sim.grow(w, Infinity, size, 60000); const ms = Math.round(performance.now() - t0);
  c.width = c.height = S; painter.draw(sim, S, S, { light: LIGHTS.find((l) => l.name === light)!, view: sim.radius * 1.14, q: k.branch });
  return { url: c.toDataURL("image/webp", .86), says: says(k), steps: sim.steps, radius: sim.radius, ms };
};
(window as any).faces = (S: number) => AIRS.map((a) => grown(sky([0, a.b, a.w], [1, a.b, a.w]), "Dusk", S).url);
(window as any).count = CRYSTALS.length;
Object.assign(window, { pack, AIRS, brush, grown, CRYSTALS, fit, chance, snap, gl });
let bed: Bed;
/** Grows `n` crystals of the tray at once, and says how many of them are not the same, site for site, as one grown alone. */
(window as any).bed = (n: number, check: boolean) => {
  bed ??= new Bed(gl, 200); const t0 = performance.now(), all = CRYSTALS.slice(0, n).map((q) => bed.plant(weather(q.sky, 200))!); bed.grow(); const ms = Math.round(performance.now() - t0); let odd = 0;
  if (check) { const sim = sims.get(200) ?? new Sim(gl, 200); sims.set(200, sim); all.forEach((s, i) => { const w = weather(CRYSTALS[i].sky, 200); sim.seed(w(2).rho); sim.grow(w); const a = sim.read(), b = new Float32Array(a.length); gl.bindFramebuffer(gl.FRAMEBUFFER, s.leaf.f); gl.readPixels(0, 0, sim.W, sim.H, gl.RGBA, gl.FLOAT, b);
    for (let k = 3; k < a.length; k += 4) if (a[k] !== b[k] || (a[k] && a[k - 1] !== b[k - 1])) { odd++; break; } }); }
  all.forEach((s) => bed.free(s)); return { n, ms, odd };
};
document.title = "ready";
