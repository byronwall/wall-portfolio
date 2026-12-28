import { cast, problems, THEMES, type Brief } from "./brief.ts";
import { STUDIES } from "./studies/index.ts";
import { TEXTURES } from "./textures.ts";

export const known = { studies: STUDIES.map((s) => s.id), textures: TEXTURES.map((t) => t.id), wears: STUDIES.flatMap((s) => (s.wears ?? []).map((t) => `${s.id}-${t}`)) };
export const wrong = (b: unknown) => problems(b, known);
/** Reads a brief from text an agent wrote, which may have words or a code fence around it. */
export function readBrief(s: string): { b?: Brief; bad: string[] } {
  const a = s.indexOf("{"), z = s.lastIndexOf("}"); if (a < 0 || z < a) return { bad: ["There is no JSON object here."] };
  try { const b = JSON.parse(s.slice(a, z + 1)), bad = wrong(b); return bad.length ? { bad } : { b, bad }; } catch (e) { return { bad: [`This is not valid JSON: ${(e as Error).message}`] }; }
}
/** Every drawing a brief asks for. A texture adds one picture and changes none of the others. */
export function drawings(b: Brief) {
  const { studies, skipped } = cast(b, known.studies), out: { study: string; tex?: string; picks?: string[] }[] = studies.map((study) => ({ study }));
  if (Array.isArray(b.texture)) out.push({ study: "survey", picks: b.texture }); else if (b.texture) { const k = b.texture.indexOf("-"); out.push({ study: b.texture.slice(0, k), tex: b.texture.slice(k + 1) }); }
  return { out, skipped };
}
export const packBrief = ({ image: _i, studies: _s, texture: _t, ...b }: Brief) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(b)))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
export function unpackBrief(s: string | null): Brief | undefined { if (!s || s.length > 2000) return; try { const b = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0)))); return wrong(b).length ? undefined : b; } catch { return; } }

export const INSTRUCTIONS = `You choose how a set of color studies of one picture is dressed. A program draws them. It measures colors, amounts and borders better than you do. You see what the picture is, what matters in it and where the light comes from. Give it only that.

Look at the picture, then answer with one JSON object and nothing else.

Required:
- "theme": ${THEMES.map((t) => `"${t.id}" (${t.for.toLowerCase()})`).join(", ")}. Choose by how the picture is built, not only by its subject.
- "why": one sentence, 160 characters or less. Name something you see. If it fits any picture, choose again.

Use these only when you can see the answer:
- "keep": up to 3 things that must survive, as { "at": [x, y], "what": "red boat", "all": true }. x and y run from 0 to 1 from the top left. Point at the middle of the thing. "all" means every patch like it. The first one leads.
- "horizon": where ground, water or table begins, from 0 (top) to 1 (bottom), or "none".
- "light": top, top-left, top-right, left, right, behind, inside or flat.
- "time": day, dusk or night. "air": clear, haze, rain, snow or wind.
- "goal": what a friend would notice first: amount, place, touch, loud or scatter.

Leave these out unless you have a reason:
- "busy": 1 (sparse) to 5 (crowded). It is measured when missing.
- "studies": up to 4 of ${known.studies.join(", ")}.
- "texture": adds one more picture. Up to 5 texture ids side by side, or one finished version such as "blot-riso". Ids: ${known.textures.join(", ")}.

Never write a hex value, a size or a percentage.

When you see the result beside the picture, ask: can I find each thing I kept? Does the first drawing show the goal without its caption? Would it look different for another picture? Is anything too crowded, empty or dark? Then change at most two fields, or stop.`;
