# Snow Studies

Grow a snow crystal, then change its past. Every ring of a crystal is a moment of its fall. Pull a ring out to make it branch, or push it in to make plates. What came after regrows.

- `src/sim.ts`: growth on the GPU, after Gravner and Griffeath (2008). One twelfth is grown and mirrored. Spread, freeze, join and melt run in one pass, so results differ in detail from the paper's.
- `src/weather.ts`: two curves (branch, web) become the model's numbers. 36 steps each, so a link holds the exact crystal.
- `src/render.ts`: the light. The tool, the tray and the saved files all use it.
- `src/crystals.ts`: the 48 in the tray.
- `pnpm dev` (port 5207), then `node tools/tray.mjs` regrows the tray pictures and `node tools/walk.mjs` walks each view with a real mouse.
- `pnpm one` builds `dist-one/index.html`, one file.
