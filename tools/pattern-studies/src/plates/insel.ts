import type { Plate } from "../plate.ts";
import { TRACED } from "./traced.ts";

// Covers of the Insel-Bücherei, from @0xlenore's photos. The number is the book's place in the series.
const link = "https://x.com/0xlenore/status/2138578912040923377", by = (n: number) => `Insel-Bücherei no. ${n}, photo by @0xlenore`;

export const INSEL: Plate[] = [
  { id: "hearts", name: "Hearts and thistles", by: by(878), link, ...TRACED.hearts },
  { id: "spirals", name: "Cut spirals", by: by(210), link, ...TRACED.spirals },
  { id: "cane", name: "Chair cane", by: by(290), link, ...TRACED.cane },
  { id: "ikat", name: "Green ikat", by: by(205), link, ...TRACED.ikat },
  { id: "hatch", name: "Crossed strokes", by: by(931), link, ...TRACED.hatch },
];
