import type { Model, Swatch } from "../analyze.ts";
import { clamp, css, dist, hue, lch, shade, toLab, toRgb, type RGB } from "../color.ts";
import type { Ctx } from "../paint.ts";
import { isNight, cap, CARD, cover, fill, foot, ground, nm, pct, text, type Study } from "../study.ts";
import { contrast } from "./places.ts";

export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950], LIGHT = [0.975, 0.945, 0.89, 0.82, 0.74, 0.655, 0.57, 0.485, 0.4, 0.315, 0.23];
type Ramp = { name: string; c: RGB[]; at: number };
/** Eleven steps of one hue. The picture's own color keeps its exact value at the step nearest to it. */
export function ramp(name: string, rgb: RGB, exact = true): Ramp {
  const [L0, a, b] = toLab(...rgb), C = Math.hypot(a, b), H = hue([L0, a, b]), at = LIGHT.reduce((q, L, i) => (Math.abs(L - L0) < Math.abs(LIGHT[q] - L0) ? i : q), 0);
  return { name, at: exact ? at : -1, c: LIGHT.map((L, i) => { if (exact && i === at) return rgb; const far = L > L0 ? (L - L0) / Math.max(0.05, 1 - L0) : (L0 - L) / Math.max(0.05, L0); return toRgb(lch(L, C * clamp(1 - far ** 1.5 * (L > L0 ? 0.95 : 0.75), 0.04, 1), H)); }) };
}
/** One accent, then the colors that differ most from the ones already taken. */
function pick(m: Model): Swatch[] {
  const live = m.pal.filter((s) => s.C > 0.03 && s.share > 0.004), pool = live.length ? live : m.pal, loud = (s: Swatch) => s.C * (s.share < 0.1 ? 1.35 : 1) * (s.L > 0.88 || s.L < 0.25 ? 0.5 : 1), o = [[...pool].sort((a, b) => loud(b) - loud(a))[0]];
  while (o.length < 5) { const gap = (s: Swatch) => Math.min(...o.map((q) => Math.hypot(dist(q.lab, s.lab), Math.abs(((q.H - s.H + 540) % 360) - 180) * 0.0012))), q = pool.filter((s) => !o.includes(s) && gap(s) > 0.07).sort((a, b) => gap(b) * (0.1 + loud(b)) - gap(a) * (0.1 + loud(a)))[0]; if (!q) break; o.push(q); }
  return o;
}
type Say = { bold?: boolean; align?: CanvasTextAlign; max?: number };
const TYPE: [string, number, string][] = [["Display", 76, "Low tide"], ["Title", 46, "Boats out today"], ["Heading", 30, "Two seats, one paddle"], ["Body", 21, "Pick a time and a boat. We hold it for ten minutes."], ["Small", 17, "Life vests are included with every booking."]];
export const job: Study = {
  id: "job", dark: true, name: "Design system", group: "Use", ...CARD, own: true,
  says: "A whole interface from one picture: color scales, text and ground pairs, a type scale, and one screen in light and dark. The ringed step in each scale is the picture's own color.",
  draw(cx, m, { w, h, r }) {
    const c = cx as Ctx, gr = toLab(...ground(m, 0.6, 0.02)), hues = pick(m), N = ramp("Neutral", toRgb(lch(0.57, Math.min(0.022, 0.004 + Math.hypot(gr[1], gr[2])), hue(gr))), false), R = hues.map((s) => ramp(cap(nm(s)), s.rgb)), A = R[0], S = (i: number) => R[i % R.length], white: RGB = [255, 255, 255], page = N.c[isNight() ? 10 : 0], ink = N.c[isNight() ? 0 : 10];
    let worst = 99; const W = 1440, H = 1800, M = 56, IW = W - 2 * M; c.save(); c.scale(w / W, h / H); fill(c, page, W, H);
    const box = (x: number, y: number, W: number, H: number, f: RGB | undefined, q = 8, line?: RGB, lw = 1.5) => { c.beginPath(); c.roundRect(x, y, W, H, Math.min(q, W / 2, H / 2)); if (f) { c.fillStyle = css(f); c.fill(); } if (line) { c.strokeStyle = css(line); c.lineWidth = lw; c.stroke(); } };
    /** Writes words, and measures them against what they stand on. */
    const say = (s: string, x: number, y: number, z: number, col: RGB, on: RGB, o: Say = {}) => { worst = Math.min(worst, contrast(col, on)); text(c, s, x, y, z, col, o); };
    /** The step nearest to the wanted one that can be read on this ground. */
    const read = (q: Ramp, on: RGB, want: number, min = 4.6) => [...q.c.keys()].filter((i) => contrast(q.c[i], on) >= min).sort((a, b) => Math.abs(a - want) - Math.abs(b - want)).map((i) => q.c[i])[0] ?? (contrast(N.c[10], on) > contrast(white, on) ? N.c[10] : white);
    const fg = (on: RGB): RGB => (contrast(white, on) >= 4.5 ? white : N.c[10]), solidOf = (q: Ramp) => [...q.c.keys()].filter((i) => contrast(fg(q.c[i]), q.c[i]) >= 4.5).sort((a, b) => Math.abs(a - q.at) - Math.abs(b - q.at))[0], act = solidOf(A), btn = A.c[act], muted = read(N, page, 6);
    // The picture, and the colors taken from it
    c.save(); c.beginPath(); c.roundRect(M, 48, 420, 236, 14); c.clip(); cover(c, m, M, 48, 420, 236); c.restore();
    say("One picture, one interface", 508, 98, 54, ink, page, { bold: true, max: 870 }); const cw = 876 / hues.length;
    hues.forEach((s, i) => { const x = 508 + i * cw; box(x, 128, cw - 12, 92, s.rgb, 12, contrast(s.rgb, page) < 1.3 ? N.c[3] : undefined); say(["Main", "Second", "Third", "Fourth", "Fifth"][i], x, 252, 24, ink, page, { bold: true, max: cw - 14 }); say(`${s.hex}  ${pct(s.share)}`, x, 280, 20, muted, page, { max: cw - 14 }); });
    // Scales
    const rows = [...R, N], y0 = 346, rh = 272 / rows.length, sx = M + 150, sw = 690 / 11; STEPS.forEach((s, i) => say(String(s), sx + (i + 0.5) * sw, 334, 18, muted, page, { align: "center" }));
    rows.forEach((q, k) => { const y = y0 + k * rh; say(q.name, M, y + rh / 2 + 5, 22, ink, page, { bold: true, max: 138 }); q.c.forEach((col, i) => { c.fillStyle = css(col); c.fillRect(Math.round(sx + i * sw), y, Math.ceil(sw), rh - 6); if (i === q.at) { c.strokeStyle = css(contrast(col, white) > 2.4 ? white : N.c[10]); c.lineWidth = 3; c.beginPath(); c.arc(sx + (i + 0.5) * sw, y + (rh - 6) / 2, 9, 0, 7); c.stroke(); } }); });
    // Text and ground: pairs that can be read, with their contrast
    const dk = N.c[10], two = S(1), pairs: [string, RGB, RGB][] = [["Text", N.c[10], white], ["Quiet text", read(N, white, 6), white], ["Link", read(A, white, A.at), white], ["Button", fg(btn), btn], ["Main tint", read(A, A.c[1], 8), A.c[1]], ["Main deep", read(A, A.c[9], 2), A.c[9]], [R.length > 1 ? "Second" : "Main 2", fg(two.c[solidOf(two)]), two.c[solidOf(two)]], ["Second tint", read(two, two.c[1], 8), two.c[1]], ["Second deep", read(two, two.c[9], 2), two.c[9]], ["Dark text", N.c[1], dk], ["Dark quiet", read(N, dk, 4), dk], ["Dark link", read(A, dk, Math.min(A.at, 4)), dk]];
    const px = 928, pw = (W - M - px + 10) / 4, ph = 298 / 3; pairs.forEach(([s, a, b], i) => { const x = px + (i % 4) * pw, y = 320 + ((i / 4) | 0) * ph; box(x, y, pw - 10, ph - 10, b, 10, contrast(b, page) < 1.2 ? N.c[isNight() ? 8 : 2] : undefined); say("Aa", x + 11, y + 40, 33, a, b, { bold: true }); say(contrast(a, b).toFixed(1), x + pw - 21, y + 36, 18, a, b, { align: "right" }); say(s, x + 11, y + 73, 17, a, b, { max: pw - 30 }); });
    // Type: every size in the color it would really have
    const ty = 640, th = 300, card = isNight() ? N.c[9] : white; box(M, ty, 700, th, card, 16, N.c[isNight() ? 8 : 2]); let y = ty + 14; TYPE.forEach(([k, z, s], i) => { const lh = z * 1.12 + 7; y += lh; say(s, M + 132, y - z * 0.26, z, [ink, read(A, card, A.at), ink, read(N, card, 8), read(N, card, 6)][i], card, { bold: i < 3, max: 546 }); say(`${k} ${z}`, M + 22, y - z * 0.26, 17, read(N, card, 6), card); });
    // The same words on the two strongest grounds
    const on2 = two.c[Math.max(8, two.at)]; [[776, btn, A], [1086, on2, two]].forEach(([X, b, q], i) => { const x = X as number, bg = b as RGB, rr = q as Ramp, f = fg(bg), W2 = 298, inv = f === white, soft = read(rr, bg, inv ? 1 : 10), face = inv ? white : N.c[10]; box(x, ty, W2, th, bg, 16); say(i ? "Evening tide" : "Morning tide", x + 24, ty + 60, 38, f, bg, { bold: true, max: W2 - 48 }); say(i ? "Calm water after six." : "The bay is flat until ten.", x + 24, ty + 98, 21, soft, bg, { max: W2 - 48 }); say(i ? "Lights on, please." : "Bring a warm layer.", x + 24, ty + 126, 21, soft, bg, { max: W2 - 48 }); box(x + 24, ty + 158, 150, 48, face, 10); say("Book a boat", x + 99, ty + 189, 21, read(rr, face, inv ? Math.max(6, rr.at) : 2), face, { bold: true, align: "center" }); say("See the tides", x + 24, ty + 254, 21, f, bg, { bold: true }); c.font = "700 21px 'Schibsted Grotesk'"; c.fillStyle = css(f); c.fillRect(x + 24, ty + 261, c.measureText("See the tides").width, 2); });
    // One screen, twice
    const top = 964, K = 650 / 484, PH = 420, k4 = Math.min(4, R.length), weeks = Array.from({ length: 12 }, (_, i) => Array.from({ length: k4 }, (_, k) => (0.35 + r() * 0.65) * (1 - k * 0.14) * (0.72 + 0.28 * Math.sin(i / 1.9 + 0.4)))), peak = Math.max(...weeks.map((v) => v.reduce((a, b) => a + b, 0)));
    for (const dark of [false, true]) {
      c.save(); c.translate(dark ? W - M - 650 : M, top); c.scale(K, K); const W1 = 484, bg = dark ? shade(N.c[10], -0.055) : toRgb([0.99, ...toLab(...N.c[0]).slice(1)] as [number, number, number]), card = dark ? N.c[10] : white, line = N.c[dark ? 9 : 2], tx = N.c[dark ? 0 : 10], dim = (on: RGB) => read(N, on, dark ? 4 : 6), P = 20, IW = W1 - 40;
      box(0, 0, W1, PH, bg, 12, line); c.beginPath(); c.roundRect(0, 0, W1, PH, 12); c.clip();
      box(P, 14, 28, 28, btn, 7); box(P + 8, 22, 12, 12, fg(btn), 6); say("Boathouse", P + 38, 35, 20, tx, bg, { bold: true }); let nx = P + 172; ["Overview", "Boats", "People"].forEach((s, i) => { say(s, nx, 35, 17, i ? dim(bg) : tx, bg, { bold: !i }); const z = c.measureText(s).width; if (!i) { c.fillStyle = css(read(A, bg, A.at, 3)); c.fillRect(nx, 52, z, 3); } nx += z + 22; }); const av = S(1).c[dark ? 7 : 2]; box(P + IW - 30, 13, 30, 30, av, 15); say("AR", P + IW - 15, 33, 14, read(S(1), av, dark ? 1 : 8), av, { bold: true, align: "center" }); c.fillStyle = css(line); c.fillRect(0, 55, W1, 1.5);
      say("This week", P, 92, 26, tx, bg, { bold: true }); box(P + IW - 124, 68, 124, 34, btn, 8); say("New booking", P + IW - 62, 91, 16, fg(btn), btn, { bold: true, align: "center" }); box(P + IW - 210, 68, 76, 34, card, 8, N.c[dark ? 8 : 3]); say("Export", P + IW - 172, 91, 16, tx, card, { bold: true, align: "center" });
      const tw = (IW - 24) / 3; ([["Bookings", "184", "+12%", 2], ["Boats out", "23", "of 31", 1], ["Late back", "4", "+1", 0]] as const).forEach(([a, b, d, k], i) => { const x = P + i * (tw + 12), y = 114, q = S(k), tint = q.c[dark ? 9 : 1]; box(x, y, tw, 70, card, 10, line); say(a, x + 12, y + 23, 16, dim(card), card); say(b, x + 12, y + 57, 29, tx, card, { bold: true }); box(x + tw - 60, y + 36, 50, 24, tint, 12); say(d, x + tw - 35, y + 53, 14, read(q, tint, dark ? 3 : 7), tint, { bold: true, align: "center" }); });
      const y1 = 194, ch = 126, n = k4, ser = Array.from({ length: n }, (_, k) => (contrast(S(k).c[S(k).at], card) > 1.35 ? S(k).c[S(k).at] : read(S(k), card, S(k).at, 1.5))); box(P, y1, IW, ch, card, 10, line); say("Hours by week", P + 14, y1 + 24, 17, tx, card, { bold: true });
      let lx = P + IW - 14; for (let k = n - 1; k >= 0; k--) { const s = ["Sail", "Row", "Paddle", "Motor"][k]; c.font = "500 15px 'Schibsted Grotesk'"; const z = c.measureText(s).width; lx -= z; say(s, lx, y1 + 23, 15, dim(card), card); lx -= 17; box(lx, y1 + 12, 12, 12, ser[k], 3); lx -= 14; }
      const base = y1 + ch - 10, tall = ch - 48, bw = (IW - 28) / 12; for (let i = 0; i < 4; i++) { c.fillStyle = css(line); c.fillRect(P + 14, base - (tall * i) / 3, IW - 28, 1.2); } weeks.forEach((v, i) => { let y = base; v.forEach((q, k) => { const z = (q / peak) * tall; y -= z; c.fillStyle = css(ser[k]); c.fillRect(P + 14 + i * bw + 4, y, bw - 8, z - 1.2); }); });
      const y2 = 330; box(P, y2, IW, 80, card, 10, line); ([["Red kayak", "Back at 2:30", "Out", 1], ["Long canoe", "Due at 11:00", "Late", 0]] as const).forEach(([a, b, d, k], i) => { const y = y2 + i * 40, q = S(k), tint = q.c[dark ? 9 : 1]; if (i) { c.fillStyle = css(line); c.fillRect(P, y, IW, 1.2); } box(P + 14, y + 13, 14, 14, ser[k % n], 4); say(a, P + 40, y + 26, 17, tx, card, { bold: true }); say(b, P + 196, y + 26, 16, dim(card), card); box(P + IW - 76, y + 8, 62, 25, tint, 13); say(d, P + IW - 45, y + 26, 15, read(q, tint, dark ? 3 : 7), tint, { bold: true, align: "center" }); });
      c.restore();
    }
    // Controls in each state
    const cy = 1552, down = fg(btn) === white ? 1 : -1, tag = (s: string, x: number) => say(s, x, cy + 74, 18, muted, page); ["Button", "Hover", "Pressed"].forEach((s, i) => { const col = A.c[clamp(act + i * down, 0, 10)], x = M + i * 124; box(x, cy, 112, 48, col, 10); say("Save", x + 56, cy + 31, 21, fg(col), col, { bold: true, align: "center" }); tag(s, x); });
    box(M + 372, cy, 112, 48, N.c[1], 10); text(c, "Save", M + 428, cy + 31, 21, N.c[4], { bold: true, align: "center" }); tag("Not ready", M + 372);
    box(M + 510, cy, 236, 48, white, 10, read(A, white, A.at, 3), 3); say("Long canoe", M + 528, cy + 31, 21, N.c[10], white); c.font = "500 21px 'Schibsted Grotesk'"; c.fillStyle = css(N.c[10]); c.fillRect(M + 532 + c.measureText("Long canoe").width, cy + 12, 2, 25); tag("Typing", M + 510);
    box(M + 774, cy + 7, 64, 34, read(A, page, A.at, 3), 17); box(M + 808, cy + 11, 26, 26, white, 13); tag("On", M + 774); box(M + 858, cy + 7, 64, 34, N.c[4], 17); box(M + 862, cy + 11, 26, 26, white, 13); tag("Off", M + 858);
    const tw = (IW - 952) / k4; R.slice(0, 4).forEach((q, i) => { const x = M + 952 + i * tw; box(x, cy + 7, tw - 8, 34, q.c[1], 17); say(["Late", "Out", "Ready", "Hold"][i], x + (tw - 8) / 2, cy + 30, 18, read(q, q.c[1], 7), q.c[1], { bold: true, align: "center", max: tw - 20 }); }); tag("Labels", M + 952);
    c.restore();
    const line = `${hues.length} color${hues.length === 1 ? "" : "s"} from the picture, ${rows.length * 11} steps. ${worst >= 4.5 ? "All live text passes 4.5 to 1" : `The faintest text is ${worst.toFixed(1)} to 1`}, in light and dark.`;
    foot(c, { w, h } as never, "Design system", line, page); return line;
  },
};
