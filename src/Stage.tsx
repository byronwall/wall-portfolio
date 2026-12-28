import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";
import { lch, css, toRgb, type Lab } from "./color.ts";
import { size } from "./share.ts";
import { PICTURE } from "./studies/index.ts";
import { reversed, targets } from "./studies/eye.ts";
import { cap, nm, picture } from "./study.ts";
import { TEXTURES } from "./textures.ts";
import { ask, canLink, cur, idsFor, link, model, say, setStage, stage, STUDIES } from "./state.ts";
import type { Out } from "./pool.ts";
import { save } from "./save.ts";
import { zip } from "./zip.ts";

export function Stage() {
  const [out, setOut] = createSignal<Out>(), [busy, setBusy] = createSignal(false), [err, setErr] = createSignal(""), [did, setDid] = createSignal(""), [guess, setGuess] = createSignal<Lab[]>(), [play, setPlay] = createSignal(false), [feed, setFeed] = createSignal(false), [box, setBox] = createSignal({ w: 800, h: 700 });
  let cv!: HTMLCanvasElement, area!: HTMLDivElement;
  const st = () => stage()!, z = createMemo(() => size(st().study, model()!));
  onMount(() => { const ro = new ResizeObserver(() => setBox({ w: area.clientWidth - 48, h: area.clientHeight - 48 })); ro.observe(area); const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).matches("input,select")) return; if (e.key === "Escape") play() ? setPlay(false) : setStage(); if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }; addEventListener("keydown", k); document.body.style.overflow = "hidden"; onCleanup(() => { ro.disconnect(); removeEventListener("keydown", k); document.body.style.overflow = ""; }); });
  const job = () => ({ study: st().study.id, ids: idsFor(st().study), turn: st().turn, tex: st().tex, grain: st().grain, guess: guess() });
  createEffect(on(() => st().study, () => { setGuess(); setPlay(false); setFeed(false); }));
  createEffect(on([stage, guess, cur], () => {
    let live = true; onCleanup(() => (live = false)); setErr(""); setBusy(true); const s = st().study, big = s.strips ? 0.75 : 1;
    // A small one first, so a click answers at once; the full one replaces it.
    const show = (o: Out) => { if (!live) return o.bmp?.close(); cv.width = o.bmp!.width; cv.height = o.bmp!.height; cv.getContext("bitmaprenderer")!.transferFromImageBitmap(o.bmp!); setOut(o); };
    let full = false; ask({ ...job(), scale: big }).then((o) => { full = true; show(o); if (live) setBusy(false); }, () => live && (setErr("This study could not be drawn for this picture."), setBusy(false)));
    ask({ ...job(), scale: 0.25 }).then((o) => (full ? o.bmp?.close() : show(o)), () => {});
  }));
  const step = (d: number) => { const t = st(); if (t.study === PICTURE) { const i = TEXTURES.findIndex((x) => x.id === t.tex); setStage({ ...t, tex: TEXTURES[(i + d + TEXTURES.length) % TEXTURES.length].id }); } else { const i = STUDIES.indexOf(t.study); setStage({ ...t, study: STUDIES[(i + d + STUDIES.length) % STUDIES.length], turn: 0 }); } };
  const ok = (s: string) => { setDid(s); setTimeout(() => setDid((d) => (d === s ? "" : d)), 1300); };
  const file = () => `${cur()!.name}-${st().study.id}${st().tex ? "-" + st().tex : ""}`.replace(/[^\w-]+/g, "-").toLowerCase();
  const act = async (id: string, f: () => Promise<void | boolean>) => { try { setDid(id + "…"); if ((await f()) === false) setDid(""); else ok(id); } catch (e) { setDid(""); say(e instanceof Error && e.message ? e.message : "That did not work."); } };
  const png = (as: "png" | "card" | "strips") => ask({ ...job(), scale: as === "card" ? 0.6 : 1, as });
  const copyPng = () => act("copy", async () => { await navigator.clipboard.write([new ClipboardItem({ "image/png": png("png").then((o) => o.blobs[0]) })]); });
  const k = () => Math.min(box().w / z().w, box().h / z().h);
  const Btn = (p: { id: string; children: string; done?: string; go: () => void }) => <button class="act" disabled={did() === p.id + "…"} onClick={p.go}><span classList={{ hide: did() === p.id }}>{p.children}</span><span class="done" classList={{ show: did() === p.id }}>{p.done ?? "Saved"}</span></button>;
  return (
    <div class="stage" role="dialog" aria-label={st().study.name}>
      <div class="area" ref={area} onClick={(e) => e.target === area && setStage()}>
        <canvas ref={cv} classList={{ gone: play() || feed() }} style={{ width: `${z().w * k()}px`, height: `${z().h * k()}px` }} />
        <Show when={feed() && out()}><Feed n={st().study.strips!(model()!)} get={() => png("strips")} /></Show>
        <Show when={play() && st().study.id === "stare"}><Stare /></Show>
        <Show when={play() && st().study.id === "memory"}><Memory done={(g) => { setGuess(g); setPlay(false); }} /></Show>
        <Show when={err()}><p class="err">{err()}</p></Show>
        <button class="go l" aria-label="Previous" onClick={() => step(-1)}>‹</button><button class="go r" aria-label="Next" onClick={() => step(1)}>›</button>
      </div>
      <div class="info">
        <button class="close" aria-label="Close" onClick={() => setStage()}>×</button>
        <h2>{st().study === PICTURE ? TEXTURES.find((t) => t.id === st().tex)?.name ?? "The picture" : st().study.name}</h2>
        <p class="find">{out()?.line}</p><p class="says">{st().study.says}</p>
        <div class="acts">
          <Show when={st().study.id === "stare"}><button class="act main" onClick={() => setPlay(!play())}>{play() ? "Stop" : "Try it on screen"}</button></Show>
          <Show when={st().study.id === "memory"}><button class="act main" onClick={() => { setGuess(); setPlay(!play()); }}>{play() ? "Stop" : guess() ? "Try again" : "Start"}</button></Show>
          <Btn id="png" go={() => act("png", async () => save(`${file()}.png`, (await png("png")).blobs[0]))}>Save picture</Btn>
          <Btn id="copy" done="Copied" go={copyPng}>Copy picture</Btn>
          <Show when={st().study.strips}><Btn id="strips" go={() => act("strips", async () => { const b = (await png("strips")).blobs; return save(`${file()}-strips.zip`, await zip(b.map((blob, i) => ({ name: `${file()}-${String(i + 1).padStart(2, "0")}.png`, blob })))); })}>{`Save ${st().study.strips!(model()!)} strips`}</Btn><button class="act" classList={{ on: feed() }} onClick={() => setFeed(!feed())}>See as a post</button></Show>
          <Btn id="card" go={() => act("card", async () => save(`${file()}-link-card.png`, (await png("card")).blobs[0]))}>Save link card</Btn>
          <Show when={canLink}><Btn id="link" done="Copied" go={() => act("link", () => navigator.clipboard.writeText(link()))}>Copy link</Btn></Show>
          <Show when={st().study !== PICTURE}><button class="act" onClick={() => setStage({ ...st(), turn: st().turn + 1 })}>Draw again</button></Show>
        </div>
        <div class="grain"><label>Texture size <input type="range" min="0.5" max="2.5" step="0.1" disabled={!st().tex} value={st().grain} onChange={(e) => setStage({ ...st(), grain: +e.currentTarget.value })} /></label><span class="busy" classList={{ on: busy() }}>Drawing…</span></div>
        <Picker value={st().tex} pick={(t) => setStage({ ...st(), tex: t })} />
      </div>
    </div>);
}
const chips = new Map<string, ImageBitmap>();
function Picker(p: { value?: string; pick: (t?: string) => void }) {
  return <div class="pick"><button classList={{ on: !p.value }} onClick={() => p.pick()}><span class="plain" />As drawn</button><For each={TEXTURES}>{(t) => { let c!: HTMLCanvasElement; onMount(() => { const key = `${cur()!.id}-${t.id}`, put = (b: ImageBitmap) => { c.width = 144; c.height = 96; const k = Math.max(144 / b.width, 96 / b.height); c.getContext("2d")!.drawImage(b, (144 - b.width * k) / 2, (96 - b.height * k) / 2, b.width * k, b.height * k); }, h = chips.get(key); if (h) put(h); else void ask({ study: "picture", ids: [cur()!.id], turn: 0, scale: 0.2, tex: t.id, grain: 1 }, true).then((o) => { chips.set(key, o.bmp!); put(o.bmp!); }, () => {}); }); return <button classList={{ on: p.value === t.id }} onClick={() => p.pick(t.id)}><canvas ref={c} />{t.name}</button>; }}</For></div>;
}
/** How the first four strips look in a feed before anyone taps: X crops each one to the middle. */
function Feed(p: { n: number; get: () => Promise<Out> }) {
  const [u, setU] = createSignal<string[]>([]); let live = true;
  onMount(() => void p.get().then((o) => { const l = o.blobs.map((b) => URL.createObjectURL(b)); live ? setU(l) : l.forEach(URL.revokeObjectURL); })); onCleanup(() => { live = false; u().forEach(URL.revokeObjectURL); });
  return <div class="feed"><div class="post"><For each={u().slice(0, 4)}>{(s) => <img src={s} alt="" />}</For></div><p>In a feed, four pictures are cropped to their middles. A tap shows each one whole.{p.n > 4 ? ` This rail has ${p.n}, so post it in parts or as one wide picture.` : ""}</p></div>;
}
function Stare() {
  const [t, setT] = createSignal(20); let c!: HTMLCanvasElement; const m = model()!;
  const draw = (gray: boolean) => { const p = picture(m), w = (c.width = p.width), h = (c.height = p.height), x = c.getContext("2d")!; if (gray) { x.filter = "grayscale(1)"; x.drawImage(p as CanvasImageSource, 0, 0); } else { x.imageSmoothingQuality = "high"; x.drawImage(reversed(m).cv as CanvasImageSource, 0, 0, w, h); } };
  onMount(() => { draw(false); const i = setInterval(() => { const n = t() - 1; if (n < 0) return clearInterval(i); setT(n); if (!n) draw(true); }, 1000); onCleanup(() => clearInterval(i)); });
  return <div class="stare"><div><canvas ref={c} /><i /></div><p>{t() ? `Keep your eyes on the dot. ${t()}` : "This picture is gray. Keep looking at the dot: your eye adds the color, then it fades."}</p></div>;
}
function Memory(p: { done: (g: Lab[]) => void }) {
  const m = model()!, T = targets(m), [t, setT] = createSignal(8), [i, setI] = createSignal(0), [g, setG] = createSignal(T.map(() => ({ L: 0.6, C: 0.02, H: 40 }))); let c!: HTMLCanvasElement;
  onMount(() => { const q = picture(m); c.width = q.width; c.height = q.height; c.getContext("2d")!.drawImage(q as CanvasImageSource, 0, 0); const k = setInterval(() => { setT(t() - 1); if (t() <= 0) clearInterval(k); }, 1000); onCleanup(() => clearInterval(k)); });
  const v = () => g()[i()], rgb = (o = v()) => css(toRgb(lch(o.L, o.C, o.H))), set = (k: "L" | "C" | "H", n: number) => setG(g().map((o, j) => (j === i() ? { ...o, [k]: n } : o)));
  const track = (k: "L" | "C" | "H", a: number, b: number) => `linear-gradient(90deg, ${Array.from({ length: 9 }, (_, q) => rgb({ ...v(), [k]: a + ((b - a) * q) / 8, ...(k === "H" ? { C: Math.max(0.1, v().C) } : {}) })).join(",")})`;
  return <Show when={t() <= 0} fallback={<div class="stare"><div><canvas ref={c} /></div><p>Remember the colors. {t()}</p></div>}>
    <div class="mem"><p>Where was the <b>{nm(T[i()])}</b>? Set the color you remember.</p><div class="big" style={{ background: rgb() }} />
      <For each={[["Light", "L", 0.1, 0.98, 0.005], ["Vivid", "C", 0, 0.26, 0.002], ["Hue", "H", 0, 360, 1]] as const}>{([n, k, a, b, s]) => <label>{n}<input type="range" min={a} max={b} step={s} value={v()[k]} style={{ background: track(k, a, b) }} onInput={(e) => set(k, +e.currentTarget.value)} /></label>}</For>
      <div class="dots"><For each={T}>{(s, j) => <button classList={{ on: j() === i() }} aria-label={cap(nm(s))} style={{ background: rgb(g()[j()]) }} onClick={() => setI(j())} />}</For></div>
      <button class="act main" onClick={() => (i() < T.length - 1 ? setI(i() + 1) : p.done(g().map((o) => lch(o.L, o.C, o.H))))}>{i() < T.length - 1 ? "Next color" : "Show how close"}</button></div></Show>;
}
