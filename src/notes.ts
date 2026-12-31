import { parts } from "./crystals";
import { N, type Sky } from "./weather";
// What happened to a crystal, in words. The causes are those of real snow near -15 °C, where damper air means more branches.
/** `k` is the moment when the air changed, `mid` is where its ice is, and `web` marks ice that lies between the arms. */
export type Note = { k: number; mid: number; web: boolean; title: string; text: string };

const FIRST: Record<string, [string, string]> = {
  plate: ["It began as a plate", "The air was fairly dry. Vapor arrived slowly, so all six sides kept pace."],
  "broad arms": ["It began with broad arms", "The air was a little damp. The corners led, but the sides nearly kept up."],
  branches: ["It began as six arms", "The air was damp. Corners reach furthest out, so they caught the vapor first."],
  fern: ["It began as a feathery star", "The air was very damp. Even small bumps on the arms grew into branches."],
  web: ["It began as a web", "Thin ice filled the gaps. Inner corners hold new ice best."],
};
/** The words for a change from one ice to the next. `up` is true when the air got damper. */
const turn = (was: string, is: string, up: boolean): [string, string] =>
  is === "web" ? ["Then the gaps closed", "Inner corners hold new ice best, so thin ice crept in between the arms."]
  : is === "plate" ? ["Then the air got drier", "Vapor came slowly and evenly, so the ice widened into flat plates."]
  : is === "broad arms" ? up ? ["Then a little more moisture", "The corners pulled ahead, but the sides nearly kept up. The arms stayed wide."] : ["Then the air got drier", "Side branches slowed down, so the ice grew wider instead."]
  : is === "branches" ? up ? ["Then the air got damper", "The parts that stick out caught the vapor first, and ran ahead as branches."] : was === "web" ? ["Then the gaps stayed open", "The tips took the vapor before it reached the gaps, so branches grew on."] : ["Then a little less moisture", "Fewer bumps could start a branch, so the arms grew simpler."]
  : ["Then very damp air", "Even small bumps caught vapor. Each arm grew a row of side branches."];

/** The start, the largest changes in order, and why the arms match: at most `most` notes. */
export const notes = (s: Sky, most = 4): Note[] => {
  const all = parts(s), all2 = all.map((p, i) => {
    const q = all[i - 1], end = all[i + 1]?.k ?? N - 1, mean = (a: number, b: number) => { const v = s.branch.slice(a, b + 1); return v.reduce((x, y) => x + y, 0) / v.length; }, by = q ? mean(p.k, end) - mean(q.k, p.k) : 9;
    const [title, text] = q ? turn(q.word, p.word, by > 0) : FIRST[p.word]; return { k: p.k, mid: (p.k + end) / 2, web: p.word === "web", title, text, by: Math.abs(by) + (p.word === "web" || q?.word === "web" ? .5 : 0) };
  });
  const big = [...all2].sort((a, b) => b.by - a.by).slice(0, Math.max(1, most - 1)), out: Note[] = all2.filter((n) => big.includes(n));
  if (out.length < most) out.push({ k: N - 1, mid: N - 1.6, web: false, title: "Why the arms match", text: "All six met the same air at the same moment, so they grew alike." });
  return out;
};
