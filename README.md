# Snow Studies

Grow a snow crystal, then change its past. Every ring of a crystal is a moment of its fall. Pick one of five ices, then click the crystal. Everything inside that ring stays, and everything outside it melts and grows again as the ice you picked. The two curves on the slide show the same weather, and you can draw on them.

- `src/sim.ts`: growth on the GPU, after Gravner and Griffeath (2008). One twelfth is grown and mirrored. Spread, freeze, join and melt run in one pass, so results differ in detail from the paper's.
- `src/weather.ts`: two curves (branch, web) become the model's numbers. 36 steps each, so a link holds the exact crystal.
- `src/render.ts`: the light. The tool, the tray and the saved files all use it.
- `src/crystals.ts`: the 48 in the tray, and the five ices.
- `src/fit.ts`, `src/bentley/`: 13 photos by Wilson Bentley, each with the nearest crystal that a search grew. `node tools/fit.mjs` runs the search (minutes of GPU time) and writes `tmp/fit.json`. `node tools/bentley.mjs` draws the pairs.
- `pnpm dev` (port 5207), then `node tools/tray.mjs` regrows the tray pictures and `node tools/walk.mjs` walks each view with a real mouse.
- `pnpm one` builds `dist-one/index.html`, one file.
