import { createEffect } from "solid-js";
import { order } from "./ranking.ts";
/** When the ranking changes, each child slides from where it was to its new place. */
export function slide(box: () => HTMLElement | undefined, also: () => unknown) {
  let was = new Map<HTMLElement, { x: number; y: number }>(), last: string[] | undefined;
  createEffect(() => {
    const o = order(); also(); const b = box(); if (!b) return;
    const now = new Map([...b.children].map((e) => [e as HTMLElement, { x: (e as HTMLElement).offsetLeft, y: (e as HTMLElement).offsetTop }]));
    if (last && last !== o && !matchMedia("(prefers-reduced-motion: reduce)").matches) for (const [e, n] of now) {
      const p = was.get(e); if (!p) { e.animate([{ opacity: 0 }, { opacity: 1 }], 250); continue; }
      const mid = new DOMMatrix(getComputedStyle(e).transform), dx = p.x + mid.m41 - n.x, dy = p.y + mid.m42 - n.y; // start from where it is on screen, also halfway through a slide
      e.getAnimations().filter((a) => a.id === "slide").forEach((a) => a.cancel()); if (dx || dy) e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { id: "slide", duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    was = now; last = o;
  });
}
