import type { Plate } from "../plate.ts";
import { CURWEN } from "./curwen.ts";
import { RIFFS } from "./riffs.ts";
import { VIENNA } from "./vienna.ts";
export const CHAPTERS: { name: string; says: string; plates: Plate[] }[] = [
  { name: "Curwen Press", says: "Traced from old pattern papers, eight of them in the specimen book of 1928", plates: CURWEN },
  { name: "Die Fläche", says: "From the Vienna portfolio of 1903: eight traced, and seven fitted to it shape by shape", plates: VIENNA },
  { name: "New blocks", says: "Some take an idea from a later paper, and some start from nothing", plates: RIFFS },
];
export const PLATES = CHAPTERS.flatMap((c) => c.plates);
