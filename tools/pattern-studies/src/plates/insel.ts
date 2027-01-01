import type { Plate } from "../plate.ts";
import { TRACED } from "./traced.ts";

// Covers of the Insel-Bücherei, from @0xlenore's photos. The number is the book's place in the series.
const link = "https://x.com/0xlenore/status/2138578912040923377", by = (n: number) => `Insel-Bücherei no. ${n}, photo by @0xlenore`, short = "@0xlenore's photo";

export const INSEL: Plate[] = [
  { id: "hearts", name: "Hearts and thistles", by: by(878), short, link, ...TRACED.hearts },
  { id: "spirals", name: "Cut spirals", by: by(210), short, link, ...TRACED.spirals },
  { id: "cane", name: "Chair cane", by: by(290), short, link, ...TRACED.cane },
  { id: "ikat", name: "Green ikat", by: by(205), short, link, ...TRACED.ikat },
  { id: "hatch", name: "Crossed strokes", by: by(931), short, link, ...TRACED.hatch },
];
