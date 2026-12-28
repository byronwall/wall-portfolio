import type { Model, Swatch } from "../analyze.ts";
import { clamp, css, dist, hue, lch, shade, toLab, toRgb, type RGB } from "../color.ts";
import type { Ctx } from "../paint.ts";
import { cap, CARD, cover, fill, foot, ground, nm, text, type Study } from "../study.ts";
import { contrast } from "./places.ts";

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950], LIGHT = [0.975, 0.945, 0.89, 0.82, 0.74, 0.655, 0.57, 0.485, 0.4, 0.315, 0.23];
type Ramp = { name: string; c: RGB[]; at: number };
/** Eleven steps of one hue. The picture's own color keeps its exact value at the step nearest to it. */
function ramp(name: string, rgb: RGB, exact = true): Ramp {
  const [L0, a, b] = toLab(...rgb), C = Math.hypot(a, b), H = hue([L0, a, b]), at = LIGHT.reduce((q, L, i) => (Math.abs(L - L0) < Math.abs(LIGHT[q] - L0) ? i : q), 0);
  return { name, at: exact ? at : -1, c: LIGHT.map((L, i) => { if (exact && i === at) return rgb; const far = L > L0 ? (L - L0) / Math.max(0.05, 1 - L0) : (L0 - L) / Math.max(0.05, L0); return toRgb(lch(L, C * clamp(1 - far ** 1.5 * (L > L0 ? 0.95 : 0.75), 0.04, 1), H)); }) };
}
/** One accent, then the colors that differ most from the ones already taken. */
function pick(m: Model): Swatch[] {
  const live = m.pal.filter((s) => s.C > 0.03 && s.share > 0.004), pool = live.length ? live : m.pal, loud = (s: Swatch) => s.C * (s.share < 0.1 ? 1.35 : 1) * (s.L > 0.88 || s.L < 0.25 ? 0.5 : 1), o = [[...pool].sort((a, b) => loud(b) - loud(a))[0]];
  while (o.length < 5) { const gap = (s: Swatch) => Math.min(...o.map((q) => Math.hypot(dist(q.lab, s.lab), Math.abs(((q.H - s.H + 540) % 360) - 180) * 0.0012))), q = pool.filter((s) => !o.includes(s) && gap(s) > 0.07).sort((a, b) => gap(b) * (0.1 + loud(b)) - gap(a) * (0.1 + loud(a)))[0]; if (!q) break; o.push(q); }
  return o;
}
export const job: Study = {
  id: "job", name: "Design system", group: "Use", ...CARD,
  says: "A whole interface from one picture: full color scales, the roles they play, and one screen in light and dark. The ringed step in each scale is the picture's own color.",
  draw(cx, m, { w, h, r }) {
    const c = cx as Ctx, hues = pick(m), N = ramp("Neutral", toRgb(lch(0.57, Math.min(0.022, 0.004 + Math.hypot(...toLab(...ground(m, 0.6, 0.02)).slice(1) as [number, number])), hue(toLab(...ground(m, 0.6, 0.02))))), false), R = hues.map((s) => ramp(cap(nm(s)), s.rgb)), A = R[0], S = (i: number) => R[i % R.length];
    let worst = 99; const page = N.c[0], ink = N.c[10]; c.save(); c.scale(w / 1080, h / 1350); fill(c, page, 1080, 1350);
    const box = (x: number, y: number, W: number, H: number, f: RGB | undefined, q = 8, line?: RGB, lw = 1.5) => { c.beginPath(); c.roundRect(x, y, W, H, Math.min(q, W / 2, H / 2)); if (f) { c.fillStyle = css(f); c.fill(); } if (line) { c.strokeStyle = css(line); c.lineWidth = lw; c.stroke(); } };
    /** Writes words, and measures them against what they stand on. */
    const say = (s: string, x: number, y: number, z: number, col: RGB, on: RGB, o: { bold?: boolean; align?: CanvasTextAlign; max?: number } = {}) => { worst = Math.min(worst, contrast(col, on)); text(c, s, x, y, z, col, o); };
    /** The step nearest to the wanted one that can be read on this ground. */
    const read = (q: Ramp, on: RGB, want: number, min = 4.6) => [...q.c.keys()].filter((i) => contrast(q.c[i], on) >= min).sort((a, b) => Math.abs(a - want) - Math.abs(b - want)).map((i) => q.c[i])[0] ?? (contrast(N.c[10], on) > contrast([255, 255, 255], on) ? N.c[10] : [255, 255, 255] as RGB);
    // The picture, and the colors taken from it
    c.save(); c.beginPath(); c.roundRect(48, 44, 300, 168, 12); c.clip(); cover(c, m, 48, 44, 300, 168); c.restore();
    say("One picture, one interface", 376, 84, 38, ink, page, { bold: true, max: 656 }); const cw = 656 / hues.length;
    hues.forEach((s, i) => { const x = 376 + i * cw; box(x, 108, cw - 10, 56, s.rgb, 8, contrast(s.rgb, page) < 1.3 ? N.c[3] : undefined); say(["Main", "Second", "Third", "Fourth", "Fifth"][i], x, 189, 20, ink, page, { bold: true, max: cw - 12 }); say(s.hex, x, 211, 17, read(N, page, 6), page, { max: cw - 12 }); });
    // Scales
    const rows = [...R, N], y0 = 262, rh = Math.min(46, 276 / rows.length), sx = 186, sw = 846 / 11; STEPS.forEach((s, i) => say(String(s), sx + (i + 0.5) * sw, 252, 16, read(N, page, 6), page, { align: "center" }));
    rows.forEach((q, k) => { const y = y0 + k * rh; say(q.name, 48, y + rh / 2 + 6, 20, ink, page, { bold: true, max: 126 }); q.c.forEach((col, i) => { c.fillStyle = css(col); c.fillRect(Math.round(sx + i * sw), y, Math.ceil(sw), rh - 5); if (i === q.at) { const k2: RGB = contrast(col, [255, 255, 255]) > 2.4 ? [255, 255, 255] : N.c[10]; c.strokeStyle = css(k2); c.lineWidth = 3; c.beginPath(); c.arc(sx + (i + 0.5) * sw, y + (rh - 5) / 2, 9, 0, 7); c.stroke(); } }); });
    // One screen, twice
    const top = y0 + rows.length * rh + 20, PH = 1112 - top, weeks = Array.from({ length: 12 }, (_, i) => Array.from({ length: Math.min(4, R.length) }, (_, k) => (0.35 + r() * 0.65) * (1 - k * 0.14) * (0.72 + 0.28 * Math.sin(i / 1.9 + 0.4)))), peak = Math.max(...weeks.map((v) => v.reduce((a, b) => a + b, 0)));
    for (const dark of [false, true]) {
      const X = dark ? 548 : 48, W = 484, bg = dark ? shade(N.c[10], -0.055) : toRgb([0.99, ...toLab(...N.c[0]).slice(1)] as [number, number, number]), card = dark ? N.c[10] : [255, 255, 255] as RGB, line = N.c[dark ? 9 : 2], tx = N.c[dark ? 0 : 10], dim = (on: RGB) => read(N, on, dark ? 4 : 6), P = X + 20, IW = W - 40;
      box(X, top, W, PH, bg, 14, N.c[dark ? 9 : 2]); c.save(); c.beginPath(); c.roundRect(X, top, W, PH, 14); c.clip();
      // The main color fills the button if words can be read on it; if not, the nearest step that allows it does.
      const fg = (on: RGB): RGB => (contrast([255, 255, 255], on) >= 4.5 ? [255, 255, 255] : N.c[10]), ok = (i: number) => contrast(fg(A.c[i]), A.c[i]) >= 4.5, act = [...A.c.keys()].filter(ok).sort((a, b) => Math.abs(a - A.at) - Math.abs(b - A.at))[0], btn = A.c[act];
      box(P, top + 16, 28, 28, btn, 7); box(P + 8, top + 24, 12, 12, fg(btn), 6); say("Boathouse", P + 38, top + 37, 20, tx, bg, { bold: true }); let nx = P + 172; ["Overview", "Boats", "People"].forEach((s, i) => { say(s, nx, top + 37, 17, i ? dim(bg) : tx, bg, { bold: !i }); const z = c.measureText(s).width; if (!i) { c.fillStyle = css(read(A, bg, A.at, 3)); c.fillRect(nx, top + 55, z, 3); } nx += z + 22; }); box(P + IW - 30, top + 15, 30, 30, S(1).c[dark ? 7 : 2], 15); say("AR", P + IW - 15, top + 35, 14, read(S(1), S(1).c[dark ? 7 : 2], dark ? 1 : 8), S(1).c[dark ? 7 : 2], { bold: true, align: "center" }); c.fillStyle = css(line); c.fillRect(X, top + 58, W, 1.5);
      say("This week", P, top + 98, 27, tx, bg, { bold: true }); box(P + IW - 124, top + 74, 124, 34, btn, 8); say("New booking", P + IW - 62, top + 97, 16, fg(btn), btn, { bold: true, align: "center" }); box(P + IW - 210, top + 74, 76, 34, card, 8, N.c[dark ? 8 : 3]); say("Export", P + IW - 172, top + 97, 16, tx, card, { bold: true, align: "center" });
      const tw = (IW - 24) / 3; ([["Bookings", "184", "+12%", 2], ["Boats out", "23", "of 31", 1], ["Late back", "4", "+1", 0]] as const).forEach(([a, b, d, k], i) => { const x = P + i * (tw + 12), y = top + 122, q = S(k), tint = q.c[dark ? 9 : 1]; box(x, y, tw, 78, card, 10, line); say(a, x + 12, y + 25, 16, dim(card), card); say(b, x + 12, y + 61, 30, tx, card, { bold: true }); box(x + tw - 60, y + 40, 50, 24, tint, 12); say(d, x + tw - 35, y + 57, 14, read(q, tint, dark ? 3 : 7), tint, { bold: true, align: "center" }); });
      // Chart: the picture's own colors where they show, their nearest step where they do not
      const y1 = top + 212, ch = PH - 212 - 146, n = weeks[0].length, ser = Array.from({ length: n }, (_, k) => (contrast(S(k).c[S(k).at], card) > 1.35 ? S(k).c[S(k).at] : read(S(k), card, S(k).at, 1.5))); box(P, y1, IW, ch, card, 10, line); say("Hours by week", P + 14, y1 + 26, 17, tx, card, { bold: true });
      let lx = P + IW - 14; for (let k = n - 1; k >= 0; k--) { const s = ["Sail", "Row", "Paddle", "Motor"][k]; c.font = "500 15px 'Schibsted Grotesk'"; const z = c.measureText(s).width; lx -= z; say(s, lx, y1 + 25, 15, dim(card), card); lx -= 17; box(lx, y1 + 14, 12, 12, ser[k], 3); lx -= 14; }
      const base = y1 + ch - 14, tall = ch - 62, bw = (IW - 28) / 12; for (let i = 0; i < 4; i++) { c.fillStyle = css(line); c.fillRect(P + 14, base - (tall * i) / 3, IW - 28, 1.2); } weeks.forEach((v, i) => { let y = base; v.forEach((q, k) => { const z = (q / peak) * tall; y -= z; c.fillStyle = css(ser[k]); c.fillRect(P + 14 + i * bw + 4, y, bw - 8, z - 1.5); }); });
      const y2 = top + PH - 134; box(P, y2, IW, 120, card, 10, line); ([["Red kayak", "Back at 2:30", "Out", 1], ["Small dinghy", "Free all day", "Ready", 2], ["Long canoe", "Due at 11:00", "Late", 0]] as const).forEach(([a, b, d, k], i) => { const y = y2 + i * 40, q = S(k), tint = q.c[dark ? 9 : 1]; if (i) { c.fillStyle = css(line); c.fillRect(P, y, IW, 1.2); } box(P + 14, y + 13, 14, 14, ser[k % n], 4); say(a, P + 40, y + 26, 17, tx, card, { bold: true }); say(b, P + 196, y + 26, 16, dim(card), card); box(P + IW - 76, y + 8, 62, 25, tint, 13); say(d, P + IW - 45, y + 26, 15, read(q, tint, dark ? 3 : 7), tint, { bold: true, align: "center" }); });
      c.restore();
    }
    // Controls in each state
    const y = 1134, white: RGB = [255, 255, 255], fg = (on: RGB): RGB => (contrast(white, on) >= 4.5 ? white : N.c[10]), good = [...A.c.keys()].filter((i) => contrast(fg(A.c[i]), A.c[i]) >= 4.5).sort((a, b) => Math.abs(a - A.at) - Math.abs(b - A.at))[0], down = fg(A.c[good]) === white ? 1 : -1, st = (k: number) => A.c[clamp(good + k * down, 0, 10)];
    const cap2 = (s: string, x: number) => say(s, x, y + 62, 16, read(N, page, 6), page); (["Button", "Hover", "Pressed"] as const).forEach((s, i) => { const col = st(i), f = fg(col); box(48 + i * 106, y, 96, 40, col, 8); say("Save", 96 + i * 106, y + 26, 17, f, col, { bold: true, align: "center" }); cap2(s, 48 + i * 106); });
    box(366, y, 96, 40, N.c[1], 8); text(c, "Save", 414, y + 26, 17, N.c[4], { bold: true, align: "center" }); cap2("Off", 366);
    box(484, y, 190, 40, white, 8, read(A, white, A.at, 3), 2.5); say("Long canoe", 498, y + 26, 17, N.c[10], white); c.fillStyle = css(N.c[10]); c.fillRect(592, y + 10, 2, 20); cap2("Typing", 484);
    const on = read(A, page, A.at, 3); box(696, y + 6, 52, 28, on, 14); box(723, y + 9, 22, 22, white, 11); cap2("On", 696); box(766, y + 6, 52, 28, N.c[4], 14); box(769, y + 9, 22, 22, white, 11); cap2("Off", 766);
    const tw = 194 / Math.min(4, R.length); R.slice(0, 4).forEach((q, i) => { const x = 838 + i * tw; box(x, y + 6, tw - 6, 28, q.c[1], 14); say(["Late", "Out", "Ready", "Hold"][i], x + tw / 2 - 3, y + 26, 14, read(q, q.c[1], 7), q.c[1], { bold: true, align: "center", max: tw - 12 }); }); cap2("Labels", 838);
    const line = `${hues.length} color${hues.length === 1 ? "" : "s"} from the picture, ${rows.length * 11} steps. ${worst >= 4.5 ? "All live text passes 4.5 to 1" : `The faintest text is ${worst.toFixed(1)} to 1`}, in light and dark.`;
    foot(c, { w: 1080, h: 1350 } as never, "Design system", line, page); c.restore(); return line;
  },
};
