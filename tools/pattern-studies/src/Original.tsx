import { createEffect, Show } from "solid-js";
import { Press } from "./press.ts";
import { PHOTOS } from "./plates/photos.ts";
import { fresh, go, setView, source } from "./state.ts";

const S = 640, cv = document.createElement("canvas"); let press: Press | undefined; // one press for all the originals, so each opens at once
/** The photo of the old paper, and beside it the print from this tool: the same place in the pattern, at the same size, in the paper's own inks. */
export function Original() {
  const p = source, who = () => `@${p().link?.split("/")[3]}`, spot = () => PHOTOS[p().id];
  createEffect(() => { const q = p(), s = spot() ?? { across: q.across, at: [0, 0] }, k = S / (s.across * q.w); (press ??= new Press(cv)).print(q, { ...fresh(q), lay: "flat", across: s.across }, { W: S, H: S, dpr: Math.max(2, devicePixelRatio), at: [0, 0], time: 0, pan: [-s.at[0] * k, -s.at[1] * k] }); cv.setAttribute("aria-label", `${q.name}, printed by this tool`); });
  return <div class="book pair"><header><h1>{p().name}</h1><p>{p().by}</p></header>
    <main><figure><Show when={spot()} fallback={<a class="gap" href={p().link} target="_blank" rel="noreferrer">See the photo<br />in {who()}'s post</a>}><img src={`${import.meta.env.BASE_URL}photos/${p().id}.webp`} width={S} height={S} alt={`A photo of the printed paper: ${p().name}, ${p().by}`} /></Show><figcaption>The old paper. <a class="word" href={p().link} target="_blank" rel="noreferrer">Photo from {who()}</a></figcaption></figure>
      <figure>{cv}<figcaption>{p().fitted ? "This print. Its shapes were fitted to the photo" : "This print, traced from the photo"}</figcaption></figure></main>
    <div class="foot"><button class="word turn" aria-label="Original before" onClick={() => go(-1)}>‹</button><button class="word num" onClick={() => setView("sheet")}>back to the sheet</button><button class="word turn" aria-label="Next original" onClick={() => go(1)}>›</button></div>
  </div>;
}
