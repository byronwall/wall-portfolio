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
const all = [...Object.values(breakdown), ...Object.values(apart), ...Object.values(evidence), ...Object.values(places), ...Object.values(eye), ...Object.values(themes), ...Object.values(more), ...Object.values(scales), ...Object.values(gradient), rug, job].filter((v): v is Study => typeof v === "object" && "draw" in v);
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
/** Made to be posted, not to explain the picture. They have a tab of their own, in two parts: some need only colors, and some need a picture. */
export type Source = "colors" | "picture";
export const PRINTS: Study[] = [prints.shapes, prints.ribbon, survey, prints.halftone];
export const sourceOf = (s: Study): Source => (s === prints.halftone ? "picture" : "colors");
/** What the Prints wall shows: a print with some choices already made. */
export type Preset = { study: Study; name: string; set?: Record<string, string>; tex?: string; turn?: number };
const shape = (name: string, shape: string, more: Record<string, string> = {}, tex?: string, turn = 3): Preset => ({ study: prints.shapes, name, set: { shape, ...more }, tex, turn });
const photo = (name: string, set: Record<string, string> = {}, tex?: string): Preset => ({ study: prints.halftone, name, set, tex });
export const PRESETS: Record<Source, Preset[]> = {
  colors: [
    shape("Swirl in grain", "swirl"), shape("Embroidered tiles", "tiles", {}, "satin"), shape("Hills", "hills"), shape("Folds behind ribbed glass", "folds", {}, "ribbed"),
    { study: prints.ribbon, name: "Ribbon" }, shape("Balls", "orbs"), shape("Rings in dots", "rings", { screen: "dots" }), shape("Wood inlay", "tiles", { cut: "square", inks: "paper" }, "wood", 8),
    shape("Liquid, cut from paper", "liquid", {}, "cutpaper", 5), shape("Stained glass swirl", "swirl", { cut: "tall" }, "leaded", 6), shape("Folds in bent lines", "folds", { inks: "one", screen: "waves" }),
    shape("Hills in linocut", "hills", { inks: "paper" }, "linocut", 9), shape("Dusk in dither", "dusk", { screen: "dither" }), { study: survey, name: "Five materials" }, shape("Knitted rings", "rings", { inks: "paper", cut: "square" }, "knit", 4),
    { study: prints.ribbon, name: "Ribbon, melted", set: { shape: "melt" } }, shape("Balls in felt", "orbs", { inks: "paper" }, "felt", 7), shape("Tiles in grain", "tiles", { cut: "square", screen: "grain" }, undefined, 12), shape("Crumpled dusk", "dusk", { cut: "tall" }, "crumple"),
  ],
  picture: [
    photo("Dots", { cut: "wide", x: "72", y: "61", z: "72" }), photo("Dots, blue on cream", { inks: "blue", cut: "tall" }), photo("Dots on solid ink", { inks: "blue", ground: "ink", cut: "wide", x: "29", y: "61", z: "60" }), photo("Bent lines", { screen: "waves", inks: "brick" }),
    photo("Dither", { screen: "dither", inks: "plum", cut: "square" }), photo("Straight lines", { screen: "lines", inks: "pine" }), photo("Ribbed glass", {}, "ribbed"), photo("Linocut", { inks: "blue" }, "linocut"),
    photo("Dither, four tones", { screen: "dither", inks: "tones" }), photo("Cut paper", { inks: "brick" }, "cutpaper"), photo("Sun print", { inks: "paper" }, "sunprint"), photo("Crumpled poster", { inks: "tones" }, "crumple"),
    photo("Dots in its own colors", { inks: "own" }), photo("Embroidered", { inks: "own" }, "satin"), photo("Wood inlay", { inks: "own" }, "wood"), photo("Pixels", { screen: "pixels", inks: "own" }),
  ],
};
export const studyBy = (id: string | null) => [...STUDIES, ...PRINTS, ...aside, PICTURE].find((s) => s.id === id);
