/** A printed line you can work. Drag its value sideways, click it for the next one, or use the arrow keys. */
export function Line(p: { name: string; says: string; at: number; to: (at: number) => void; stops?: number; loop?: boolean }) {
  let from: { x: number; at: number; moved: boolean } | undefined;
  const step = () => (p.stops ? 1 / (p.stops - 1) : 0.05), hold = (v: number) => (p.loop ? ((v % 1) + 1) % 1 : Math.max(0, Math.min(1, v))), next = (d: number) => { const v = p.at + d * step(); p.to(p.stops ? (v > 1.001 ? 0 : v < -0.001 ? 1 : v) : hold(v)); };
  return <div class="line" role="slider" tabindex="0" aria-label={p.name} aria-valuenow={Math.round(p.at * 100)} aria-valuemin="0" aria-valuemax="100" aria-valuetext={p.says}
    onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); from = { x: e.clientX, at: p.at, moved: false }; }}
    onPointerMove={(e) => { if (!from) return; const d = e.clientX - from.x; if (Math.abs(d) > 3) from.moved = true; if (!from.moved) return; const v = hold(from.at + d / 170); p.to(p.stops ? Math.round(v / step()) * step() : v); }}
    onPointerUp={(e) => { if (from && !from.moved) { if (p.stops) next(1); else { const r = e.currentTarget.querySelector(".rail")!.getBoundingClientRect(); p.to(hold((e.clientX - r.left) / r.width)); } } from = undefined; }} onPointerCancel={() => (from = undefined)}
    onKeyDown={(e) => { const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); next(d); } }}>
    <span>{p.name}</span><i>{p.says}</i><span class="rail" classList={{ stops: !!p.stops }} style={{ "--at": p.at, "--n": (p.stops ?? 2) - 1 }}><b /></span>
  </div>;
}
/** The place of a value in a list of [value, words], for a line with stops. */
export const pick = <T,>(l: [T, string][], v: T) => ({ at: Math.max(0, l.findIndex((q) => q[0] === v)) / (l.length - 1), stops: l.length, says: l.find((q) => q[0] === v)?.[1] ?? "" });
export const of = <T,>(l: [T, string][], at: number) => l[Math.round(at * (l.length - 1))][0];
/** A value on a line where each step grows by the same share. */
export const log = (lo: number, hi: number) => ({ at: (v: number) => Math.log(v / lo) / Math.log(hi / lo), of: (t: number) => lo * (hi / lo) ** t });
export const DABS = ["M18 3C28 2 35 9 34 19C35 29 27 35 17 34C7 34 2 27 3 17C3 9 9 3 18 3z", "M20 2C30 4 36 11 33 21C31 31 23 36 14 33C5 31 1 22 4 14C7 6 12 1 20 2z", "M15 3C24 0 34 6 35 16C36 26 29 34 19 35C9 35 3 28 2 20C2 11 7 5 15 3z"];
