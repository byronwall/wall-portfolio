import type { JSX } from "solid-js";
import type { View } from "./state.ts";
// Small cuts in the inks of the plate on the press. --a and --b are its first two inks.
const card = (x: number, a: number, inside: JSX.Element) => <g transform={`translate(${x} 34) rotate(${a})`}><rect x="-8" y="-29" width="16" height="27" class="p" />{inside}</g>;
export const ICONS: Record<Exclude<View, "sheet"> | "new" | "mix", () => JSX.Element> = {
  new: () => <svg viewBox="0 0 48 36"><path d="M10 5H38V33H10z" class="p" stroke-dasharray="3 2.6" /><path d="M24 11V27M16 19H32" class="k" style={{ "stroke-width": 2 }} /></svg>,
  book: () => <svg viewBox="0 0 48 36">{card(24, -40, <><circle cx="-3" cy="-23" r="2" class="a" /><circle cx="3" cy="-17" r="2" class="a" /><circle cx="-3" cy="-11" r="2" class="a" /></>)}{card(24, 0, <path d="M-8 -22L8 -28M-8 -15L8 -21M-8 -8L8 -14" class="k" />)}{card(24, 40, <><path d="M0 -25L5 -18L0 -11L-5 -18z" class="b" /></>)}<circle cx="24" cy="31" r="1.6" class="s" /></svg>,
  // Three strips of ink, as the ink book prints them.
  inks: () => <svg viewBox="0 0 48 36"><path d="M7 3H18V11H7zM18 14H29V22H18zM30 25H41V33H30z" class="a" /><path d="M18 3H30V11H18zM29 14H41V22H29zM7 25H18V33H7z" class="b" /><path d="M30 3H41V11H30zM7 14H18V22H7zM18 25H30V33H18z" class="s" /><path d="M7 3H41V11H7zM7 14H41V22H7zM7 25H41V33H7z" class="k" /></svg>,
  mix: () => <svg viewBox="0 0 48 36"><path d="M7 9H13C23 9 25 27 35 27H40M7 27H13C17 27 19.500 24 21.500 20.500M26.500 15.500C28.500 12 31 9 35 9H40M36 4.500L40.500 9L36 13.500M36 22.500L40.500 27L36 31.500" class="k" style={{ "stroke-width": 1.8 }} /></svg>,
  block: () => <svg viewBox="0 0 48 36"><path d="M8 11L31 11L31 34L8 34z" class="p" /><path d="M19.500 31C10 26 12 17 19.500 14C27 17 29 26 19.500 31z" class="a k" /><path d="M19.500 34V19M19.500 26L15 22M19.500 26L24 22" class="k" /><path d="M29 17L40 3L45 7L33 20L28 21z" class="p" /><path d="M37 7L42 11" class="k" /></svg>,
  // An old print, held by its corners, and the new one beside it.
  original: () => <svg viewBox="0 0 48 36"><path d="M4 7L23 4L26 28L7 31z" class="p" /><path d="M15 10C20 13 20 20 16 25C11 21 10 14 15 10z" class="k" /><path d="M25 5H44V31H25z" class="p" /><path d="M34.500 10C39 14 39 21 34.500 26C30 21 30 14 34.500 10z" class="a k" /></svg>,
  layers: () => <svg viewBox="0 0 48 36"><path d="M24 17L43 26L24 35L5 26z" class="p" /><path d="M24 9L43 18L24 27L5 18z" class="a k" /><path d="M24 1L43 10L24 19L5 10z" class="b k" /></svg>,
  keep: () => <svg viewBox="0 0 48 36"><rect x="14" y="8" width="20" height="20" class="p" /><path d="M14 1V5M34 1V5M14 31V35M34 31V35M7 8H11M7 28H11M37 8H41M37 28H41" class="k" /><path d="M24 11Q27 15 24 18Q21 15 24 11zM24 25Q27 21 24 18Q21 21 24 25zM17 18Q21 21 24 18Q21 15 17 18zM31 18Q27 21 24 18Q27 15 31 18z" class="a" /></svg>,
};
