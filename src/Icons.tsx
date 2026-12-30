import type { JSX } from "solid-js";
import type { View } from "./state.ts";
// Small cuts in the inks of the plate on the press. --a and --b are its first two inks.
const card = (x: number, a: number, inside: JSX.Element) => <g transform={`translate(${x} 34) rotate(${a})`}><rect x="-8" y="-29" width="16" height="27" class="p" />{inside}</g>;
export const ICONS: Record<Exclude<View, "sheet"> | "new", () => JSX.Element> = {
  new: () => <svg viewBox="0 0 48 36"><path d="M10 5H38V33H10z" class="p" stroke-dasharray="3 2.6" /><path d="M24 11V27M16 19H32" class="k" style={{ "stroke-width": 2 }} /></svg>,
  book: () => <svg viewBox="0 0 48 36">{card(24, -40, <><circle cx="-3" cy="-23" r="2" class="a" /><circle cx="3" cy="-17" r="2" class="a" /><circle cx="-3" cy="-11" r="2" class="a" /></>)}{card(24, 0, <path d="M-8 -22L8 -28M-8 -15L8 -21M-8 -8L8 -14" class="k" />)}{card(24, 40, <><path d="M0 -25L5 -18L0 -11L-5 -18z" class="b" /></>)}<circle cx="24" cy="31" r="1.6" class="s" /></svg>,
  inks: () => <svg viewBox="0 0 48 36"><g transform="translate(5 2) scale(.52)"><path d="M18 3C28 2 35 9 34 19C35 29 27 35 17 34C7 34 2 27 3 17C3 9 9 3 18 3z" class="a k" /></g><g transform="translate(25 1) scale(.52)"><path d="M20 2C30 4 36 11 33 21C31 31 23 36 14 33C5 31 1 22 4 14C7 6 12 1 20 2z" class="b k" /></g><g transform="translate(15 16) scale(.52)"><path d="M15 3C24 0 34 6 35 16C36 26 29 34 19 35C9 35 3 28 2 20C2 11 7 5 15 3z" class="s" /></g></svg>,
  block: () => <svg viewBox="0 0 48 36"><path d="M8 11L31 11L31 34L8 34z" class="p" /><path d="M19.500 31C10 26 12 17 19.500 14C27 17 29 26 19.500 31z" class="a k" /><path d="M19.500 34V19M19.500 26L15 22M19.500 26L24 22" class="k" /><path d="M29 17L40 3L45 7L33 20L28 21z" class="p" /><path d="M37 7L42 11" class="k" /></svg>,
  layers: () => <svg viewBox="0 0 48 36"><path d="M24 17L43 26L24 35L5 26z" class="p" /><path d="M24 9L43 18L24 27L5 18z" class="a k" /><path d="M24 1L43 10L24 19L5 10z" class="b k" /></svg>,
  keep: () => <svg viewBox="0 0 48 36"><rect x="14" y="8" width="20" height="20" class="p" /><path d="M14 1V5M34 1V5M14 31V35M34 31V35M7 8H11M7 28H11M37 8H41M37 28H41" class="k" /><path d="M24 11Q27 15 24 18Q21 15 24 11zM24 25Q27 21 24 18Q21 21 24 25zM17 18Q21 21 24 18Q21 15 17 18zM31 18Q27 21 24 18Q27 15 31 18z" class="a" /></svg>,
};
