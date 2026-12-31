import { createEffect, createSignal, on, onCleanup, onMount } from "solid-js";
import { cur, open, setStage } from "./state.ts";
import { inOrder } from "./ranking.ts";
import { Icon } from "./Controls.tsx";

/** The picture by itself, as large as fits. The wheel or a pinch zooms at the pointer, a drag moves it. Next goes to the first study. */
export function View() {
  let area!: HTMLDivElement, im!: HTMLImageElement;
  // k is the zoom, where 1 fits the area. x and y move the middle of the picture away from the middle of the area.
  const [v, setV] = createSignal({ k: 1, x: 0, y: 0 }), [fit, setFit] = createSignal({ w: 0, h: 0 }), most = () => Math.max(6, (4 * im.naturalWidth) / (fit().w || 1));
  const put = (k: number, x: number, y: number) => { const f = fit(), X = Math.max(0, (f.w * k - area.clientWidth) / 2 + 24), Y = Math.max(0, (f.h * k - area.clientHeight) / 2 + 24), lim = (a: number, m: number) => Math.min(m, Math.max(-m, a)); setV(k <= 1 ? { k: 1, x: 0, y: 0 } : { k, x: lim(x, X), y: lim(y, Y) }); };
  /** Zooms, and keeps what is under the point where it is. */
  const zoom = (by: number, px?: number, py?: number) => { const b = area.getBoundingClientRect(), a = v(), k = Math.min(most(), Math.max(1, a.k * by)), dx = px === undefined ? 0 : px - b.left - b.width / 2, dy = py === undefined ? 0 : py - b.top - b.height / 2; put(k, dx - ((dx - a.x) * k) / a.k, dy - ((dy - a.y) * k) / a.k); };
  const size = () => { if (!im.naturalWidth) return; const s = Math.min((area.clientWidth - 48) / im.naturalWidth, (area.clientHeight - 48) / im.naturalHeight); setFit({ w: im.naturalWidth * s, h: im.naturalHeight * s }); const a = v(); put(a.k, a.x, a.y); };
  const step = (d: number) => { const l = inOrder(); open(l[(l.findIndex((s) => s.id === "picture") + d + l.length) % l.length]); };
  const down = new Map<number, [number, number]>();
  const move = (e: PointerEvent) => {
    const was = down.get(e.pointerId); if (!was) return; const a = v(), other = [...down].find(([id]) => id !== e.pointerId)?.[1]; down.set(e.pointerId, [e.clientX, e.clientY]);
    if (!other) return put(a.k, a.x + e.clientX - was[0], a.y + e.clientY - was[1]);
    const far = (p: [number, number]) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1; put(a.k, a.x + (e.clientX - was[0]) / 2, a.y + (e.clientY - was[1]) / 2); zoom(far([e.clientX, e.clientY]) / far(was), (e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2);
  };
  createEffect(on(cur, () => setV({ k: 1, x: 0, y: 0 }), { defer: true }));
  onMount(() => {
    const ro = new ResizeObserver(size), wheel = (e: WheelEvent) => { e.preventDefault(); zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * (e.ctrlKey ? 0.012 : 0.0025)), e.clientX, e.clientY); };
    const key = (e: KeyboardEvent) => { if (document.querySelector(":popover-open") || e.metaKey || e.ctrlKey) return; if (e.key === "Escape") setStage(); else if (e.key === "ArrowRight") step(1); else if (e.key === "ArrowLeft") step(-1); else if (e.key === "+" || e.key === "=") zoom(1.5); else if (e.key === "-") zoom(1 / 1.5); else if (e.key === "0") put(1, 0, 0); };
    ro.observe(area); area.addEventListener("wheel", wheel, { passive: false }); addEventListener("keydown", key); document.documentElement.classList.add("staged"); onCleanup(() => { ro.disconnect(); removeEventListener("keydown", key); document.documentElement.classList.remove("staged"); });
  });
  return <div class="stage view" role="dialog" aria-label="The picture">
    <div ref={area} class="pan" classList={{ in: v().k > 1 }} onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]); }} onPointerMove={move} onPointerUp={(e) => down.delete(e.pointerId)} onPointerCancel={(e) => down.delete(e.pointerId)} onDblClick={(e) => (v().k > 1 ? put(1, 0, 0) : zoom(2.5, e.clientX, e.clientY))}>
      <img ref={im} src={cur()!.src} alt={cur()!.name} draggable={false} onLoad={size} style={{ width: `${fit().w}px`, height: `${fit().h}px`, transform: `translate(${v().x}px, ${v().y}px) scale(${v().k})` }} />
    </div>
    <div class="bar"><button class="act" onClick={() => setStage()}>‹ All studies</button><div class="zoom"><button class="icon" aria-label="Zoom out" disabled={v().k <= 1} onClick={() => zoom(1 / 1.5)}><Icon is="minus" /></button><button class="icon" aria-label="Zoom in" disabled={fit().w > 0 && v().k >= most()} onClick={() => zoom(1.5)}><Icon is="plus" /></button><button class="act" disabled={v().k <= 1} onClick={() => put(1, 0, 0)}>Fit</button></div><button class="icon" aria-label="Previous study" onClick={() => step(-1)}>‹</button><button class="icon" aria-label="Next study" onClick={() => step(1)}>›</button></div>
  </div>;
}
