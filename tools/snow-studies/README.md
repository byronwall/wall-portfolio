# Snow Studies

Live at https://byroni.us/tools/snow-studies (short link: https://byroni.us/snow).

Grow a snow crystal, then change the air that it falls through.

- **Snowfall:** crystals grow and fall. Click one to open it.
- **One crystal:** the two curves on the left are the air, from the center to the tips. Drag a curve, or click the ice. All the ice inside that ring stays, and the rest melts and grows again. Drag to move the crystal, and use the wheel or a pinch to go closer. Zoom out stops at the whole crystal; stop, then push again to go back to the snow.
- **Realistic or Illustration:** a switch below the colors draws all the ice with real light or with pencil shading. The shape stays the same.
- **Scientist:** the same crystal as temperature, moisture and gaps. A card beside it shows each setting turned down and up.
- **Draw your own:** a line is an arm, a closed loop is a plate. The page finds the crystals that come closest, then grows closer ones.
- **Real snowflakes:** 13 photos by Wilson Bentley from 1902, each beside the nearest crystal grown here, and nine short scenes about how snow grows. `docs/science.md` has the sources.
- A link holds exactly what is on the screen.

## Code

- `src/sim.ts`: growth on the GPU, after Gravner and Griffeath (2008). One twelfth is grown and mirrored. Spread, freeze, join and melt run in one pass, so results differ in detail from the paper's.
- `src/weather.ts`: two curves (branch, web) become the model's numbers. 36 steps each, so a link holds the exact crystal.
- `src/lab.ts`: the settings of scientist mode, and how they convert to and from the two curves.
- `src/field.ts`: many crystals at once. `src/render.ts`: the light, used by the page and by the saved files.
- `src/sketch.ts`, `src/match.ts`: a drawing becomes a shape of ice, and the search looks for that shape. `src/library.json` holds the outlines of 1,480 grown crystals.
- `src/science.tsx`, `src/grids.ts`: the scenes and their grids. `node tools/grids.mjs` grows the grid pictures again.
- `src/fit.ts`, `src/bentley/`: 13 photos by Wilson Bentley, each with the nearest crystal that a search grew. `node tools/fit.mjs` runs the search (minutes of GPU time). `node tools/bentley.mjs` draws the pairs.

## Checks

Start `pnpm dev` (port 5207) first.

- `pnpm check`: types.
- `node tools/walk.mjs`: walks each view with a real mouse.
- `node tools/perf.mjs`: frame times for each view. Add `lab` for scientist mode.
- `node tools/same.mjs`: the ice is the same on two servers.
- `node tools/tiles.mjs`: the small pictures of scientist mode look like the crystals that they open, for each setting of the 48.
- `pnpm publish:blog` builds the public version and replaces `public/tools/snow-studies`. `pnpm card` draws the link picture and the picture of the Tools page.
- `pnpm one` builds `dist-one/index.html`, one file.
