import type { Plate } from "../plate.ts";
import { TRACED } from "./traced.ts";

// Curwen Press pattern papers, from @buxtonw's thread.
const link = "https://x.com/buxtonw/status/2137530255896121679", by = "Curwen Press, 1928";

export const CURWEN: Plate[] = [
  { id: "garden", name: "Cottage garden", by, link, ...TRACED.garden },
  { id: "urns", name: "Urns", by: "Curwen Press, undated", link, ...TRACED.urns },
  { id: "coral", name: "Coral reef", by: "Curwen Press, undated", link, ...TRACED.coral },
  { id: "sprigs", name: "Orange stars", by, link, ...TRACED.sprigs },
  { id: "quilt", name: "Green quilt", by, link, ...TRACED.quilt },
  { id: "wheels", name: "Blue wheels", by, link, ...TRACED.wheels },
  { id: "tulips", name: "Woodcut tulips", by, link, ...TRACED.tulips },
  { id: "baskets", name: "Bread and roses", by, link, ...TRACED.baskets },
  { id: "mills", name: "Red mills", by, link, ...TRACED.mills },
  { id: "squares", name: "Marigold squares", by, link, ...TRACED.squares },
  { id: "shells", name: "Shell waves", by: "Albert Rutherston, about 1927", link, ...TRACED.shells },
];
