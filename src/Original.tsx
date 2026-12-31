import { createEffect, onCleanup, onMount, Show } from "solid-js";
import { Press } from "./press.ts";
import { PHOTOS } from "./plates/photos.ts";
import { fresh, go, setView, source } from "./state.ts";

const S = 640;
/** The photo of the old paper, and beside it the print from this tool: the same place in the pattern, at the same size, in the paper's own inks. */
export function Original() {
  let cv!: HTMLCanvasElement, press: Press; const p = source, spot = () => PHOTOS[p().id];
  onMount(() => {
    press = new Press(cv); onCleanup(() => press.free());
    createEffect(() => { const q = p(), s = spot() ?? { across: q.across, at: [0, 0] }, k = S / (s.across * q.w); press.print(q, { ...fresh(q), lay: "flat", across: s.across }, { W: S, H: S, dpr: Math.max(2, devicePixelRatio), at: [0, 0], time: 0, pan: [-s.at[0] * k, -s.at[1] * k] }); });
  });
  return <div class="book pair"><header><h1>{p().name}</h1><p>{p().by}</p></header>
    <main><figure><Show when={spot()} fallback={<a class="gap" href={p().link} target="_blank" rel="noreferrer">See the photo<br />in @buxtonw's post</a>}><img src={`${import.meta.env.BASE_URL}photos/${p().id}.webp`} width={S} height={S} alt={`A photo of the printed paper: ${p().name}, ${p().by}`} /></Show><figcaption>The old paper. <a class="word" href={p().link} target="_blank" rel="noreferrer">Photo from @buxtonw</a></figcaption></figure>
      <figure><canvas ref={cv} width={S} height={S} aria-label={`${p().name}, printed by this tool`} /><figcaption>{p().fitted ? "This print. Its shapes were fitted to the photo" : "This print, traced from the photo"}</figcaption></figure></main>
    <div class="foot"><button class="word turn" aria-label="Original before" onClick={() => go(-1)}>‹</button><button class="word num" onClick={() => setView("sheet")}>back to the sheet</button><button class="word turn" aria-label="Next original" onClick={() => go(1)}>›</button></div>
  </div>;
}
