import { parts } from "./crystals";
import { N, type Sky } from "./weather";
// What happened to a crystal, in words. The causes are those of real snow near -15 °C, where damper air means more branches.
/** `k` is the moment when the air changed, `mid` is where its ice is, and `web` marks ice that lies between the arms. */
export type Note = { k: number; mid: number; web: boolean; title: string; text: string };

const FIRST: Record<string, [string, string]> = {
  plate: ["Dry air", "Little water vapor reached the crystal, so its six sides grew at the same speed."],
  "broad arms": ["Slightly damp air", "The corners grew a little faster than the sides and made wide arms."],
  branches: ["Damp air", "The corners reached the most water vapor and grew into six arms."],
  fern: ["Very damp air", "The arms grew fast and started side branches along their whole length."],
  web: ["The gaps filled in", "Thin ice joined the arms. Water vapor freezes most easily in the inside corners."],
};
/** The words for a change from one ice to the next. `up` is true when the air got damper. */
const turn = (was: string, is: string, up: boolean): [string, string] =>
  is === "web" ? ["The gaps filled in", "Thin ice joined the arms. Water vapor freezes most easily in the inside corners."]
  : is === "plate" ? ["The air got drier", "Growth slowed down and evened out, so the ice spread into flat plates."]
  : is === "broad arms" ? up ? ["The air got damper", "The corners grew faster than the sides, and the arms stayed wide."] : ["The air got drier", "Fewer side branches started, so the arms got wider."]
  : is === "branches" ? up ? ["The air got damper", "The corners grew faster than the flat sides and became branches."] : was === "web" ? ["The gaps stayed open", "The tips grew ahead and used the water vapor before it reached the gaps."] : ["The air got a little drier", "Fewer side branches started, so the arms got simpler."]
  : ["The air got very damp", "Small bumps on the arms got enough water vapor to grow into side branches."];

/** The start and the largest changes, in the order in which they happened. */
export const notes = (s: Sky, most = 4): Note[] => {
  const all = parts(s), all2 = all.map((p, i) => {
    const q = all[i - 1], end = all[i + 1]?.k ?? N - 1, mean = (a: number, b: number) => { const v = s.branch.slice(a, b + 1); return v.reduce((x, y) => x + y, 0) / v.length; }, by = q ? mean(p.k, end) - mean(q.k, p.k) : 9;
    const [title, text] = q ? turn(q.word, p.word, by > 0) : FIRST[p.word]; return { k: p.k, mid: (p.k + end) / 2, web: p.word === "web", title, text, by: Math.abs(by) + (p.word === "web" || q?.word === "web" ? .5 : 0) };
  });
  const big = [...all2].sort((a, b) => b.by - a.by).slice(0, most);
  return all2.filter((n) => big.includes(n));
};
