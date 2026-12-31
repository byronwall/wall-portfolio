import type { Plate } from "../plate.ts";
import { TRACED } from "./traced.ts";

// Die Fläche, the Vienna pattern portfolio of 1903, from @buxtonw's thread.
const link = "https://x.com/buxtonw/status/2137667775929741799";

export const VIENNA: Plate[] = [
  { id: "hooks", name: "Hooks", by: "Franz Exler, 1903", link, ...TRACED.hooks },
  { id: "pods", name: "Red pods", by: "Max Benirschke, 1903", link, ...TRACED.pods },
  { id: "kites", name: "Kites", by: "A. O. Holub, 1903", link, ...TRACED.kites },
  { id: "boats", name: "Boat leaves", by: "Die Fläche, 1903", link, ...TRACED.boats, fitted: true },
  { id: "heads", name: "Faces", by: "Franz Exler, 1903", link, ...TRACED.heads },
  { id: "scales", name: "Roof tiles", by: "E. Hradetzky, 1903", link, ...TRACED.scales },
  { id: "interlock", name: "Interlock", by: "Die Fläche, 1903", link, ...TRACED.interlock, fitted: true },
  { id: "roundels", name: "Roundels", by: "Die Fläche, 1903", link, ...TRACED.roundels, fitted: true },
  { id: "waves", name: "Bent stripes", by: "E. Hradetzky, 1903", link, ...TRACED.waves },
  { id: "arrows", name: "Arrows", by: "A. O. Holub, 1903", link, ...TRACED.arrows },
  { id: "silk", name: "Tie silk, sails", by: "Josef Bruckmüller, 1903", link, ...TRACED.silk, fitted: true },
  { id: "moons", name: "Half moons", by: "Max Benirschke, 1903", link, ...TRACED.moons, fitted: true },
  { id: "herring", name: "Herringbone", by: "A. O. Holub, 1903", link, ...TRACED.herring, fitted: true },
  { id: "flames", name: "Flames", by: "E. Hradetzky, 1903", link, ...TRACED.flames },
  { id: "keys", name: "Tie silk, keys", by: "Josef Bruckmüller, 1903", link, ...TRACED.keys, fitted: true },
];
