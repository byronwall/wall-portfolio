import type { Mark } from "./shapes.ts";
/** How a block repeats. "own" is the way the plate was designed. */
export type Step = "own" | "straight" | "drop" | "brick" | "mirror" | "turn";
/** What the sheet is laid on. */
export type Lay = "flat" | "ripple" | "dome" | "wheel";
export type Plate = {
  id: string; name: string; by: string; /** The maker in a few words, for a phone. */ short?: string; link?: string;
  w: number; h: number; // the block
  lat?: [number, number, number, number]; // its two steps, when they are not a plain grid
  inks: string[]; // inks[0] is the paper
  ground?: number; // the ink under everything
  speck?: Record<number, number>; // inks printed as a fine spatter, with how much paper they cover
  marks: Mark[];
  across: number; // blocks in the width of a page
  lay?: Lay;
  traced?: boolean; // cut from a photo of the real paper, so its edges already hold the hand's wobble
  fitted?: boolean; // its shapes were fitted to the photo one by one, because the photo is small
};
