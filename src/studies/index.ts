import { picture, type Study } from "../study.ts";
import * as evidence from "./evidence.ts";
import * as breakdown from "./breakdown.ts";
import * as apart from "./apart.ts";
import * as places from "./places.ts";
import * as eye from "./eye.ts";
import lineup from "../lineup.json" with { type: "json" };
import { BLOG } from "../blog.ts";
import { rug } from "./rug.ts";
import { job } from "./system.ts";
import { survey } from "./survey.ts";
import * as scales from "./scales.ts";
import * as gradient from "./gradient.ts";
import * as more from "./more.ts";
import * as themes from "./themes.ts";
const all = [...Object.values(breakdown), ...Object.values(apart), ...Object.values(evidence), ...Object.values(places), ...Object.values(eye), ...Object.values(themes), ...Object.values(more), ...Object.values(scales), ...Object.values(gradient), rug, job, survey].filter((v): v is Study => typeof v === "object" && "draw" in v);
// Strongest first; anything not named here follows.
const ORDER = "gradients gradient spill shadesin scales stack fan comb tracks kit pass race rug job handshakes orbits terrain deal palette blot survey signs reefwall islands matter oneplant contact pair loud cores same lamps weave across meadow plate sea jar roots metro takeaway press houses blur zoom tubes pots stare front flags floor one guess memory domino common".split(" ");
const rank = (s: Study) => (ORDER.indexOf(s.id) + 100) % 100;
/** Not Terrible, but Byron found no use for it in the 28 December review. */
const RETIRED = ["one"];
/** Waiting for a section of their own, for work on several pictures at once. */
const ASIDE = ["spill"];
export const aside = all.filter((s) => ASIDE.includes(s.id));
/** The blog version leaves out these and everything ranked Terrible. */
const kept = (s: Study): Study[] => { if (ASIDE.includes(s.id)) return []; if (!BLOG) return [s]; if (lineup.bad.includes(s.id) || RETIRED.includes(s.id)) return []; return [s.wears ? { ...s, wears: s.wears.filter((t) => !lineup.bad.includes(`${s.id}-${t}`)) } : s]; };
export const STUDIES: Study[] = all.sort((a, b) => rank(a) - rank(b)).flatMap(kept);
/** The image itself, so a texture can go straight on it. */
export const PICTURE: Study = { id: "picture", name: "The picture", says: "Your picture, made of something else.", group: "Paint", w: 1080, h: 1080, fit: true, draw(c, m, { w, h }) { c.imageSmoothingEnabled = true; c.drawImage(picture(m) as CanvasImageSource, 0, 0, w, h); return m.name === "shared palette" ? "The colors of a picture, and where they sat." : "Your picture, made of something else."; } };
export const studyBy = (id: string | null) => [...STUDIES, ...aside, PICTURE].find((s) => s.id === id);
