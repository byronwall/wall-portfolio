import { createEffect, createMemo, createSignal, For, onMount } from "solid-js";
import { Line, log, of, pick } from "./Line.tsx";
import { print } from "./Sheet.tsx";
import { pack, repeat, sized, tile, type Kind } from "./repeat.ts";
import { kept, keep, look, plate, setView } from "./state.ts";
import { track } from "../../track.ts";

const DPI: [number, string][] = [[72, "72 dpi"], [150, "150 dpi"], [300, "300 dpi"], [600, "600 dpi"]], WIDE = log(0.5, 60);
const THINGS: [Kind | "sheet", string, string, string][] = [["tile", "Repeat", "PNG", "Tiles edge to edge"], ["drawing", "Drawing", "SVG", "The same repeat, as editable shapes"], ["plates", "Separations", "PNG", "One black plate per ink"], ["swatches", "Swatches", "ASE", "For Illustrator, InDesign and Photoshop"], ["all", "All four", "ZIP", "Everything above"], ["sheet", "This sheet", "PNG", "What is on your screen, with the wear"]];
const [cm, setCm] = createSignal(kept("cm", 8)), [dpi, setDpi] = createSignal(kept("dpi", 300));
export function Keep() {
  let cv!: HTMLCanvasElement; const r = createMemo(() => repeat(plate(), look)), s = createMemo(() => sized(plate(), r(), cm(), dpi())), [busy, setBusy] = createSignal<string>(), [said, setSaid] = createSignal("");
  createEffect(() => { keep("cm", cm()); keep("dpi", dpi()); });
  onMount(() => createEffect(() => {
    const R = r(), S = Math.min(560 / R.w, 560 / R.h), D = 2, w = Math.round(R.w * S * D), h = Math.round(R.h * S * D), t = tile(plate(), [...look.inks], R, w, h), m = 64 * D, bleed = 34 * D, x = cv.getContext("2d")!; cv.width = w + 2 * m; cv.height = h + 2 * m; cv.style.aspectRatio = `${cv.width} / ${cv.height}`; cv.style.width = `${cv.width / D}px`;
    x.save(); x.beginPath(); x.rect(m - bleed, m - bleed, w + 2 * bleed, h + 2 * bleed); x.clip(); x.globalAlpha = 0.35; for (let j = -Math.ceil(m / h); j <= Math.ceil(m / h); j++) for (let i = -Math.ceil(m / w); i <= Math.ceil(m / w); i++) x.drawImage(t, m + i * w, m + j * h); x.restore(); x.drawImage(t, m, m);
    x.strokeStyle = "#231f1b"; x.lineWidth = 1.5 * D; x.beginPath(); const o = m - bleed - 6 * D, l = 22 * D; for (const X of [m, m + w]) { x.moveTo(X, o - l); x.lineTo(X, o); x.moveTo(X, cv.height - o); x.lineTo(X, cv.height - o + l); } for (const Y of [m, m + h]) { x.moveTo(o - l, Y); x.lineTo(o, Y); x.moveTo(cv.width - o, Y); x.lineTo(cv.width - o + l, Y); } x.stroke();
  }));
  const take = async (k: Kind | "sheet") => { if (busy()) return; setBusy(k); setSaid(""); await new Promise((q) => setTimeout(q, 30)); try { const [n, b] = k === "sheet" ? await print() : await pack(k, plate(), [...look.inks], r(), s()), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); setSaid(`Saved ${n}`); track("save", k, plate().id.startsWith("own-") ? "own" : plate().id); } catch (e) { track("error", "save", k); setSaid((e as Error).message); } setBusy(undefined); };
  const u = (v: number) => v.toFixed(v < 10 ? 1 : 0);
  return <div class="book keep"><main><figure><canvas ref={cv} /></figure><div class="side">
    <h1>{plate().name}</h1><p class="size">{r().blocks === 1 ? "1 block" : `${r().blocks} blocks`}, {u(s().cm[0])} × {u(s().cm[1])} cm<br />{s().W.toLocaleString()} × {s().H.toLocaleString()} px{s().dpi < dpi() ? `, held to ${s().dpi} dpi` : ""}{r().off > 0.004 ? <><br />Blocks shift up to {(r().off * 100).toFixed(1)}% so the edges meet</> : ""}</p>
    <div class="lines"><Line name="block" at={WIDE.at(cm())} says={`${u(cm())} cm wide`} to={(v) => setCm(+WIDE.of(v).toFixed(1))} /><Line name="print" {...pick(DPI, dpi())} to={(v) => setDpi(of(DPI, v))} /></div>
    <ul><For each={THINGS}>{([k, n, t, d]) => <li><button disabled={!!busy()} onClick={() => void take(k)}><b>{n}</b><span>{t}</span><i>{busy() === k ? "Printing" : d}</i></button></li>}</For></ul>
    <div class="end"><button class="word" onClick={() => setView("sheet")}>back to the sheet</button><span class="said" aria-live="polite">{said()}</span></div></div></main></div>;
}
