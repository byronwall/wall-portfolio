import { CRYSTALS, chance, pack } from "./crystals";
import { LIGHTS, type Body, type Card, type Painter, tint } from "./render";
import { Bed, type Leaf, type Moment, type Seedling } from "./sim";
import { clamp, weather, type Sky } from "./weather";
// The field: crystals that lie in an endless plane, all under one light. One unit is the reach of a full crystal.

export const SIZE = 200, VIEW = 1.14;
/** A place for one crystal. `s` is its size, `rot` its turn. */
export type Spot = { key: string; sky: Sky; x: number; y: number; s: number; rot: number; name?: string };
/** A crystal of the field, by its weather. `low` is where its growth starts to show. `whole` says that its card shows all of it. */
export type Grown = { sky: Sky; seed: Seedling | null; card: Card | null; light: number; pure?: number; born: number; low: number; ms: number; seen: number; fresh: boolean; whole: boolean; last: number; from?: Moment };
export type Cam = { x: number; y: number; z: number };
export type Box = { x0: number; y0: number; x1: number; y1: number };

const rand = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const cells = new Map<string, Spot>(); let salt = Math.floor(Math.random() * 1e9);
/** Which storm this is, out of a billion. A link names it, so that another person gets the same crystals. */
export const which = () => salt; export const same = (n: number) => { salt = n; cells.clear(); };
/** The storm has no end: each cell of the plane has its own snowflake, the same each time you come back. */
export const storm = (b: Box): Spot[] => {
  const out: Spot[] = [], PX = 2.55, PY = 2.25;
  for (let j = Math.floor(b.y0 / PY) - 1; j <= Math.ceil(b.y1 / PY) + 1; j++) for (let i = Math.floor(b.x0 / PX) - 2; i <= Math.ceil(b.x1 / PX) + 1; i++) {
    const key = `${i},${j}`; let c = cells.get(key);
    if (!c) { const r = rand(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ salt); r(); c = { key, sky: chance(r), x: (i + (j & 1 ? .5 : 0) + (r() - .5) * .34) * PX, y: (j + (r() - .5) * .34) * PY, s: .6 + .4 * r(), rot: (r() - .5) * .7 }; cells.set(key, c); }
    out.push(c);
  }
  return out;
};
/** Rows of crystals, all the same size, with their names. */
export const rows = (all: { name?: string; sky: Sky }[], across: number, key: string): Spot[] => all.map((c, i) => ({ key: `${key}${i}`, sky: c.sky, name: c.name, x: (i % across - (across - 1) / 2) * 2.3, y: ((Math.ceil(all.length / across) - 1) / 2 - Math.floor(i / across)) * 2.6 + .16, s: 1, rot: 0 }));
export const plate = (across: number) => rows(CRYSTALS, across, "p");

export class Field {
  readonly bed: Bed; private gl; private painter: Painter; private all = new Map<string, Grown>(); private sent: WebGLSync | null = null;
  constructor(gl: WebGL2RenderingContext, painter: Painter) { this.gl = gl; this.bed = new Bed(gl, SIZE); this.painter = painter; }
  get(sky: Sky) { return this.all.get(pack(sky)); }
  /** The crystal of this weather. It starts to grow after `wait` ms, or goes on from a moment of another one. */
  want(sky: Sky, o: { wait?: number; ms?: number; from?: Moment; low?: number } = {}) {
    const k = pack(sky); let g = this.all.get(k);
    if (!g) { g = { sky, seed: null, card: null, light: -1, born: performance.now() + (o.wait ?? 0), low: o.low ?? 3, ms: o.ms ?? 5200, seen: performance.now(), fresh: true, whole: false, last: 0, from: o.from }; this.all.set(k, g); }
    if (o.from && !g.seed) { g.seed = this.bed.plant(weather(sky, SIZE), o.from); g.from = undefined; }
    return g;
  }
  adopt(sky: Sky, l: Leaf) { const g = this.want(sky, { ms: 1 }); if (!g.seed?.done) { if (g.seed) this.bed.free(g.seed); g.seed = this.bed.adopt(weather(sky, SIZE), l); } g.born = -1e9; g.fresh = true; return g; }
  /** Show the growth again. */
  again(sky: Sky, ms = 4200) { const g = this.want(sky); g.born = performance.now(); g.low = 3; g.ms = ms; g.fresh = true; }
  /** Make room: crystals that are not finished start over when they are next in view. */
  halt() { for (const g of this.all.values()) if (g.seed && !g.seed.done) { this.bed.free(g.seed); g.seed = null; g.born = performance.now(); g.low = 3; } }
  /** Stop crystals that nobody waits for any more. They start over when they are next in view. */
  quit(all: Sky[]) { for (const k of all) { const g = this.get(k); if (g?.seed && !g.seed.done) { this.bed.free(g.seed); g.seed = null; g.born = performance.now(); } } }
  /** At most three seeds are planted in a frame: each one sends its own table of air to the GPU. */
  grow() {
    const now = performance.now(), queue = [...this.all.values()].filter((g) => !g.seed && g.born <= now && now - g.seen < 300).sort((a, b) => a.born - b.born);
    if (queue.length && !this.bed.room) { const lost = [...this.all.values()].find((g) => g.seed && !g.seed.done && now - g.seen > 1500); if (lost) { this.bed.free(lost.seed!); lost.seed = null; } }
    for (const g of queue.slice(0, 3)) { const s = this.bed.plant(weather(g.sky, SIZE)); if (!s) break; g.seed = s; g.born = now; }
    this.bed.grow(true);
    if (this.all.size > 170) for (const [k, g] of [...this.all].sort((a, b) => a[1].seen - b[1].seen).slice(0, this.all.size - 150)) { if (now - g.seen < 3000) break; if (g.seed) this.bed.free(g.seed); if (g.card) this.painter.drop(g.card); this.all.delete(k); }
  }
  moving(g: Grown) { return !g.seed?.done || performance.now() < g.born + g.ms; }
  /** Bring the pictures up to date, at most `most` pixels of them in each frame, and none while the GPU still works on the last ones. `px` is how wide each one is on the screen. */
  draw(list: { g: Grown; px: number; spot?: [number, number, number]; pure?: number }[], light: number, most: number, dull = false) {
    const { gl } = this, now = performance.now(); let sum = 0;
    const todo = list.filter(({ g }) => { g.seen = now; return g.seed; }).map((q) => ({ ...q, n: Math.min(2048, 2 ** Math.ceil(Math.log2(Math.max(96, q.px * .92)))) })).filter((q) => q.g.fresh || q.g.light !== light || (q.g.pure ?? 0) !== (q.pure ?? 0) || !q.g.whole || !q.g.card || q.g.card.n < q.n || (dull && q.g.card.n > q.n * 2));
    if (!dull && this.sent) { if (gl.clientWaitSync(this.sent, 0, 0) === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(this.sent); this.sent = null; }
    todo.sort((a, b) => +!!a.g.card - +!!b.g.card || (a.g.light === light ? 1 : 0) - (b.g.light === light ? 1 : 0) || a.g.last - b.g.last);
    for (const q of todo) {
      if (sum && sum + q.n * q.n > most) break; sum += q.n * q.n; const { g } = q, s = g.seed!, f = clamp((now - g.born) / g.ms), over = f >= 1 && s.done; if (!s.done) this.bed.show(s);
      if (!g.card || g.card.n !== q.n) { if (g.card) this.painter.drop(g.card); g.card = this.painter.card(q.n); }
      const body: Body = { texture: s.leaf.t, ghost: s.leaf, held: 0, radius: s.radius, size: SIZE, tip: s.done ? undefined : { t: this.bed.tip[this.bed.k].t, i: s.i } };
      this.painter.fill(g.card, body, { light: tint(LIGHTS[light], q.pure ?? 0), pure: q.pure, q: g.sky.branch, view: SIZE * VIEW, until: over ? 1e9 : g.low + (SIZE + 4 - g.low) * (1 - (1 - f) ** 1.6), spot: q.spot ?? [0, 0, .5] });
      g.light = light; g.pure = q.pure; g.fresh = false; g.whole = over; g.last = now;
    }
    if (!dull && sum) { this.sent = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
  }
}
