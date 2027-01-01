# How snow crystals grow, and what our model knows of it

Written 2026-12-30. "Sure" says how well the claim is settled: **high** (agreed physics or direct measurement), **medium** (one good source, or agreed but with open detail), **low** (debated, or our own inference).

## 1. The science

### Start: a droplet, a speck, a hexagon

| Claim | Source | Sure |
| --- | --- | --- |
| A snow crystal is not a frozen raindrop. A tiny cloud droplet freezes, then grows from water vapor in the air. | [Libbrecht FAQ][faq] | High |
| Cloud droplets can stay liquid far below 0 C. Without a particle to start the ice, down to about -37 C. A speck, often mineral dust, lets them freeze at milder temperatures. | [Murray and others 2012][murray] (abstract only) | High |
| Water molecules lock into a six-sided lattice. This is the cause of the six sides. | [Libbrecht 2001][es], [FAQ][faq] | High |
| The first shape is a small hexagonal prism, because the smooth faces grow slowest and so remain. | [Libbrecht 2001][es] | High |

### Two forces: reach and stick

| Claim | Source | Sure |
| --- | --- | --- |
| **Reach.** Ice takes vapor from the air next to it. New vapor must diffuse in. A corner sticks out into damper air, so it gets more. | [Libbrecht 2001][es], [Gravner and Griffeath 2008][gg] section 2 | High |
| A corner that gets more grows more, and then sticks out more. This is the branching instability (Mullins and Sekerka, 1963). Arms sprout from the six corners, and side branches from the arms. | [Branching][branch], [Libbrecht 2001][es] | High |
| **Stick.** A molecule holds less well on a flat face than at a rough spot or a notch. This fills notches, and keeps faces flat. It works against branching. | [Gravner and Griffeath][gg] section 2 | High in outline |
| Small or slow crystals stay faceted. Large or fast ones branch. | [Branching][branch] | High |
| Exactly how molecules attach to ice is not solved. | [Libbrecht 2019][model], [Furukawa and Wettlaufer 2007][pt] | High (that it is open) |
| Just below 0 C, the surface of ice has a thin liquid-like film. Its role in crystal shape is plausible, but debated. | [Furukawa and Wettlaufer][pt], [Libbrecht 2019][model] | Film high, role low |

### The chart: temperature against damp

Ukichiro Nakaya began to record crystals in Hokkaido in 1932, then grew them in his laboratory. He found that temperature and extra vapor set the shape. The chart has his name ([Furukawa and Wettlaufer][pt]).

| Air | Shape | Source |
| --- | --- | --- |
| Above about -4 C | Plates | [Takahashi and others 1991][tak91], in a wind tunnel, with droplets present |
| -4 to -8 C | Columns. Needles near -5 C | same |
| -8 to -22 C | Plates. Thin, large and branched near -15 C | same |
| Below -22 C | Columns, with thick plates too | same |

- The borders move by one or two degrees between authors. The order (plate, column, plate, column) does not. Sure: high.
- More vapor makes more complex shapes at each temperature. Sure: high ([morphology][morph]).
- **Why** the shape flips between plate and column is still open. Libbrecht has a model in which a thin edge takes molecules faster ("sharpening"), strongest near -15 C ([sharpening][sharp], [2019][model]). Sure: medium.
- Inside the branched band, a tunnel with steps of 0.1 C gave this order as it got colder: sectored plate (-12.4 C), broad arms, stellar (-13.3 C), dendrite, **fern (-14.2 C)**, stellar (-15 C), broad arms, sectored plate (-16.3 C). The order is almost a mirror about -14.2 C ([Takahashi 2014][tak14], 10 minute runs). Sure: medium, one laboratory.
- In a cloud of droplets, air is at 100% humidity over water but above 100% over ice: about 2% more at -2 C, 5% at -5 C, 10% at -10 C, 16% at -15 C, 24% at -22 C. We computed these with the formula of Murphy and Koop (2005). Sure: high.

### Six arms: alike, but not the same

| Claim | Source | Sure |
| --- | --- | --- |
| The arms do not signal to each other. They pass through the same air at the same moment, so each makes the same turn. | [FAQ][faq], [Libbrecht 2001][es] | High |
| Two seeds side by side in the same changing air grow into near twins. Where neighbors compete for vapor, the inner arms stay short. | [Identical twins][twins] | High (seen) |
| The match is never perfect. Uneven flow, neighbors, bumps and noise break it. | [Plate-on-pedestal paper][pop], [Gravner and Griffeath][gg] section 6 | High |
| Most real crystals are irregular. The fine six-armed ones are rare, and are picked by photographers. | [FAQ][faq] | High |
| "No two alike" is very likely for complex crystals. It is not a law. Small, simple crystals can look the same. In 1988 Nancy Knight reported two very similar hollow columns. | [Library of Congress][loc] | Medium |

### Marks in the ice

- **Ridges** start at the corners, so they draw the path of each corner over time. A plate with six strong ridges is a sectored plate ([plate-on-pedestal paper][pop]). Sure: high.
- **Ribs** are hexagon lines across a plate, like tree rings. In the laboratory they come when conditions change, and are mostly absent in steady air ([same][pop]). Gravner and Griffeath's model also makes ribs in steady air ([section 6][gg]). Sure: medium.
- **Side branches** come at irregular places when growth is fast. A change that all arms feel at once makes matching side branches. Sure: high.
- **Gaps** can fill with thin ice later, after the arms have passed. So a ring is not always one moment. Gravner and Griffeath warn against reading each feature as a change of weather ([section 6][gg]). Sure: medium.

### The way down

- **Speed.** Unrimed dendrites fall at V = 56.5 d^0.38, with V in cm/s and d in cm (Heymsfield and Kajikawa 1987, quoted by [Kajikawa][kaj]). This gives about 0.24 m/s at 1 mm, 0.31 m/s at 2 mm and 0.40 m/s at 4 mm. Sure: high.
- **Time.** A dendrite tip at -15 C in very damp air grows 3 to 4 microns each second ([Libbrecht 2001][es]). So arms 2 mm long need about 10 minutes, and the crystal falls about 200 m in that time (our arithmetic; medium). Tunnel runs last up to 30 minutes ([Takahashi 1991][tak91]).
- **Riming.** Supercooled droplets hit the crystal and freeze on it as beads. A rimed crystal falls faster ([Kajikawa][kaj]). Enough rime makes a soft pellet, graupel ([Gravner and Griffeath][gg]). Sure: high.
- **Sublimation.** In dry air, ice goes straight back to vapor. Corners go first, and the shape gets round ([Gravner and Griffeath][gg]). Bentley saw the same on his slides ([Mullett 1925][mullett]). Sure: high.
- **Melting.** Above 0 C the fine parts melt first. Sure: high (general physics; no source read).

## 2. What our model is, and what it cannot do

`src/sim.ts` follows [Gravner and Griffeath 2008][gg]. The authors limit it to thin, flat crystals between about -10 and -20 C. They take one site as about 5 microns, and one step as a few hundredths of a second. So our crystal (200 sites from center to tip) is about 2 mm across, and its 2,400 to 50,000 steps are about 1 to 25 minutes. That agrees with the tip speed above (low: the authors warn that the scales are loose).

It cannot do these things:

- **No height.** It has no columns, needles or capped columns, and no difference between the top and the edge.
- **No temperature.** No number in it is a temperature. The authors say that the numbers must depend on temperature and damp in "a very complicated way", and that the model cannot explain the Nakaya chart.
- **No rime, wind, tumbling or neighbors.** No sublimation of finished ice: a frozen site stays.
- **Perfect symmetry.** One twelfth is grown and mirrored. The noise step in the paper is not in our code. A real crystal always has faults.
- **Our own changes.** Four steps run in one pass, and vapor is followed only to 1.3 times the tip radius plus 16 sites. Results differ in detail from the paper.

What it does well: the vapor hole around the crystal, the start of the arms, side branches, facets and ridges all come from its rules. Nobody draws them.

## 3. Each number, tested

Method: `src/lab-science.ts` and `tmp/science-sweep.mjs`. Each number was changed alone, 7 values each, from two starts: `air(.75, 0)` (branches, `tmp/science-sweep.png`) and `air(.25, 0)` (broad plate, `tmp/science-sweep-plate.png`). Size 160, stopped at 40,000 steps. The label shows the value, the steps in thousands and the ice as a share of the full hexagon. Orange means stopped. The ice never went past the tips in any run.

| Number | What it stands for | Plain name | Safe range | When it goes up, alone |
| --- | --- | --- | --- | --- |
| `rho` | Vapor far from the crystal. The nearest to supersaturation, but not a percent | **Vapor** | .45 to .7 | Faster, more branched: plate, broad arms, branches, fern. At .4 to 1, steps fall from 20,800 to 500 |
| `beta` | Ice needed to join where only 1 or 2 neighbors are ice: a flat face or a tip | **Edge resistance** | 1.1 to 1.65 | Slower and more faceted: fern, branches, broad arms, solid hexagon |
| `mu` | Share of the film that goes back to vapor at each step | **Give-back** | .02 to .1 | Slower and more faceted. Like `beta`, with smoother, rounder arms |
| `theta` | A notch in air with less vapor than this fills early | **Gap filling** | 0 to .1 | Nothing up to .02. Lace at .04 to .06. A closed plate from .08 |
| `kappa` | Share of vapor that freezes at once and skips the film | **Direct freezing** | 0 to .01 | Fewer side branches, thinner bare arms, slower |
| `alpha` | How little ice is enough for that early filling | (hide) | fix at .08 | Nothing while `theta` is 0. With `theta` .06: the same from .01 to .08, almost the same at .15, then less filling from .3 to .6 |
| `gamma` | Share of loose ice that goes back to vapor | (hide) | fix at .00005 | No clear effect from 0 to .2: ice cover stays at 30 to 32% and 73 to 75% |

Values that fail:

- **Never finish in 40,000 steps:** `rho` .3 (also .4 from the plate start), `beta` 2 and up, `mu` .25, `kappa` .4 (stops at once), `kappa` .08 from both starts, `kappa` .03 to .15 from the plate start.
- **Fill the whole hexagon:** `beta` 2 and up, `mu` .25 (.15 from the plate start), `theta` .06 and up.
- **Look false:** `rho` .85 and up shows the grid as stripes. `kappa` .15 from the branch start makes arms one site wide.

**The numbers also act together.** We grew 64 sets inside `rho` .45 to .7, `beta` 1.1 to 1.65, `theta` 0 to .1, `kappa` 0 to .01, `mu` .02 to .1, at size 200: all 32 corners and 32 random sets. 60 finished in 60,000 steps. The 4 that did not all had the lowest vapor, highest edge resistance and highest give-back at once. With wider ranges, 10 of 64 did not finish. So the UI needs the ranges **and** a limit: stop at 60,000 steps and say "This air is too dry to go on". `Sim.grow` and `Bed.grow` have no limit unless the caller gives one.

**Curves work.** With one number turned at 45% of the radius, each of `rho`, `beta`, `mu` and `theta` leaves a clear ring of change (`tmp/science-turn.png`, made with the first version of `tmp/science-more.mjs`).

## 4. Is an honest scientist mode possible?

**Yes for the model's numbers. Only as an analogy for temperature and damp.**

- *The numbers are real controls.* Each does one thing that a person can see and that has a physical story. The artist's two curves are only one path through these numbers: `air()` turns `branch` into `rho`, `beta` and `mu`, and `web` into `theta`. So a change from artist to scientist can be exact: show what `air()` gives. The way back is not possible for most settings.
- *Temperature is not in the model.* We can choose numbers so that the pictures match the chart from -10 to -22 C. That is a drawing of the chart, not a calculation. No source gives a conversion, and the authors say they cannot either.

Honest words for the UI:

> **Cloud.** The model has no thermometer. We picked its numbers so that its crystals look like the ones grown in laboratories at these temperatures. It shows the pattern. It does not predict a crystal.

And at the edges of the chart:

> Warmer than -10 C or colder than -22 C, ice also grows as columns and needles. This flat model cannot grow them.

The mapping, tested on 35 points (`tmp/science-cloud.png`). `damp` is 1 in a cloud with droplets. It is in `src/lab-science.ts`:

```ts
export const cloud = (C: number, damp: number): Air => {
  const near = Math.exp(-(((C + 14.3) / 1.9) ** 2)); // the narrow band where plates are thin and branch
  return { rho: .46 + .14 * damp, beta: 1.62 - .34 * near, mu: .095 - .04 * near, alpha: .08, theta: 0, kappa: .003, gamma: 5e-5 };
};
```

- It gives broad sectors at -10 and -20 C, branches at -12.4 and -16.3 C, and ferns at -14.2 C. Less damp gives plainer shapes. This is the order that Takahashi saw, but its band is a little wide: at -12.4 and -16.3 C he saw sectored plates.
- Bound it to -10 to -22 C and `damp` .4 to 1.2. All 28 points tested from .4 up finished (at most 50,500 steps). At `damp` 0, -10 and -20 C did not finish. -22 C itself was not run with the final function.
- `damp` 0 is not "no growth". Real ice at saturation does not grow at all, but this function still grows there. Do not label it "0%".
- "Over ice" percent for a label: `overIce(C) * damp`. The function is in the same file.

### What to show

1. **Cloud (first view):** a point on the chart, or two curves over the radius, *Temperature* and *Damp*. Marked as an analogy.
2. **Numbers (second view):** *Vapor*, *Edge resistance* and *Give-back* as curves over the radius. *Gap filling* as a curve, off by default. *Direct freezing* as one constant.
3. **Hide** `alpha` and `gamma`.

A crystal from this mode does not fit in the present link (`pack` keeps two curves of 36 steps). It needs a longer link with its own mark.

## 5. The explainer: nine scenes

| # | Title | Words | What moves | Drawn by |
| --- | --- | --- | --- | --- |
| 1 | It starts with a speck | A cloud is full of tiny water drops, colder than ice. One touches a speck of dust and freezes. Now it can grow. | Drops drift. The reader taps one and it freezes to a small hexagon. | Small drawing |
| 2 | Six sides, from the inside | Water molecules lock together in rings of six. The crystal keeps that shape as it grows. | Molecules snap into a honeycomb. Zoom out until it is a hexagon. | Small drawing |
| 3 | It eats the air around it | The ice takes water vapor from the air. The air close to it gets dry. Corners reach damper air, so they grow faster. | A crystal grows with the vapor in blue and a dark hole around it. The reader moves a probe to read the vapor. | **Our engine**: red channel |
| 4 | A small bump wins | A corner that sticks out gets more vapor. Then it sticks out more. That is how an arm starts. | The reader slides *Vapor*. Five crystals grow again, from broad plate to branches. | **Our engine**: `Bed`, `rho` .5, .55, .6, .65, .7 from the plate start |
| 5 | Flat faces fight back | A molecule holds badly on a flat face and well in a notch. So notches fill and faces stay flat. | The reader slides *Edge resistance*. Five crystals grow from fern to hexagon. | **Our engine**: `Bed`, `beta` 1.1 to 1.65 |
| 6 | The cloud picks the shape | Plates near -2 C. Needles near -5 C. Big stars near -15 C. Nobody yet knows the full reason. | The reader moves a point on the chart. The crystal at that point grows. | Chart drawn. **Our engine** from -10 to -22 C. Still drawings for columns and needles, marked as drawings |
| 7 | A diary of the fall | The crystal falls through changing air. Each change leaves its mark further out. | A crystal falls along a path. The reader bends the path, and the outer part grows again. | **Our engine**, with `cloud()` over the radius |
| 8 | Six arms, one sky | The arms do not talk to each other. They meet the same air at the same time. Real ones are never perfect. | Six arms grow together. The reader puts a neighbor on one side, and that arm stays short. | Small drawing: our engine mirrors one twelfth, so it cannot do this |
| 9 | What this model leaves out | Our ice is flat. It has no thermometer, no wind and no frozen drops on it. It gets the branching right, and that is a lot. | Four real things shown beside our crystal: a needle, a rimed crystal, a lopsided one, a rounded one. | Small drawings |

Three scenes carry most of the value and need little new code: 3, 4 and 7. Scene 6 is the way in to scientist mode: end it with a button that opens the mode at the same point.

## 6. Not verified

- The full text of Libbrecht's monograph ([arXiv 1910.06389][mono]) was too large to read here. We used his shorter papers and pages.
- Murray 2012, Takahashi 1991 and the Library of Congress page were read as abstracts or search extracts. The formula of Murphy and Koop is from memory; its results agree with the usual tables (about 10% at -10 C).
- Riming, melting and sublimation have no measured numbers here.

[faq]: https://www.its.caltech.edu/~atomic/snowcrystals/faqs/faqs.htm
[es]: https://calteches.library.caltech.edu/4018/1/Snow.pdf
[gg]: https://mk.bcgsc.ca/snowflakes/paper/modeling-snow-crystal-growth-2.pdf
[murray]: https://pubs.rsc.org/en/content/articlehtml/2012/cs/c2cs35200a
[branch]: https://www.snowcrystals.com/branching/branching.html
[morph]: https://www.snowcrystals.com/morphology/morphology.html
[sharp]: https://www.snowcrystals.com/sharpening/sharpening.html
[twins]: https://www.snowcrystals.com/identicaltwins/identicaltwins.html
[model]: https://arxiv.org/abs/1910.09067
[mono]: https://arxiv.org/abs/1910.06389
[pop]: https://arxiv.org/abs/1503.01019
[pt]: https://aip.brightspotcdn.com/PTO.v60.i12.70_1.online.pdf
[tak91]: https://www.jstage.jst.go.jp/article/jmsj1965/69/1/69_1_15/_article
[tak14]: https://ams.confex.com/ams/14CLOUD14ATRAD/webprogram/Manuscript/Paper250791/2_6_Manuscript.pdf
[kaj]: https://eprints.lib.hokudai.ac.jp/repo/huscap/all/8829/11(1)_p169-174.pdf
[loc]: https://www.loc.gov/everyday-mysteries/meteorology-climatology/item/is-it-true-that-no-two-snow-crystals-are-alike
[mullett]: https://snowflakebentley.com/mary-mullet-article
