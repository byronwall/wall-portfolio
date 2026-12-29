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
import * as prints from "./prints.ts";
const all = [...Object.values(breakdown), ...Object.values(apart), ...Object.values(evidence), ...Object.values(places), ...Object.values(eye), ...Object.values(themes), ...Object.values(more), ...Object.values(scales), ...Object.values(gradient), rug, job, survey].filter((v): v is Study => typeof v === "object" && "draw" in v);
// The order on the wall, Byron's from 28 December: the first two rows of small cards should sell it. Anything not named here follows.
const ORDER = "blot metro job islands houses pots tubes palette comb gradients roots press contact scales shadesin gradient rug fan handshakes tracks race terrain orbits matter jar stack flags kit pass deal".split(" ");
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
export const PICTURE: Study = { id: "picture", shows: true, name: "The picture", says: "Your picture, made of something else.", w: 1080, h: 1080, fit: true, draw(c, m, { w, h }) { c.imageSmoothingEnabled = true; c.drawImage(picture(m) as CanvasImageSource, 0, 0, w, h); return m.name === "shared palette" ? "The colors of a picture, and where they sat." : "Your picture, made of something else."; } };
/** Made to be posted, not to explain the picture. They have a tab of their own. */
export const PRINTS: Study[] = [prints.halftone, prints.folds, prints.ribbon, prints.bands, prints.pair];
/** What the Prints wall shows: a print with some choices already made. */
export type Preset = { study: Study; name: string; set?: Record<string, string> };
export const PRESETS: Preset[] = [
  { study: prints.halftone, name: "Dots" }, { study: prints.folds, name: "Folds" }, { study: prints.halftone, name: "Dots, black on color", set: { inks: "color", size: "s" } }, { study: prints.bands, name: "Painted bands" },
  { study: prints.halftone, name: "Bent lines", set: { screen: "waves", color: "2" } }, { study: prints.ribbon, name: "Ribbon" }, { study: prints.pair, name: "Color pair" },
  { study: prints.halftone, name: "Dots in its own colors", set: { inks: "own" } }, { study: prints.halftone, name: "Straight lines", set: { screen: "lines", color: "3", size: "s" } }, { study: prints.bands, name: "Painted clouds", set: { pull: "cloud" } },
  { study: prints.halftone, name: "Dither, four tones", set: { screen: "dither", inks: "tones" } }, { study: prints.folds, name: "Folds in dots", set: { screen: "dots", inks: "color" } }, { study: prints.ribbon, name: "Ribbon, melted", set: { shape: "melt", words: "off" } },
  { study: prints.halftone, name: "Grain", set: { screen: "grain", inks: "two" } }, { study: prints.halftone, name: "Pixels", set: { screen: "pixels", inks: "tones" } },
];
export const studyBy = (id: string | null) => [...STUDIES, ...PRINTS, ...aside, PICTURE].find((s) => s.id === id);
