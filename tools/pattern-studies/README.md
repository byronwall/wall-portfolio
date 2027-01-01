# Pattern studies

A sheet of printed pattern that you work by hand. Start it with `pnpm dev` and open http://localhost:5191.

- Drag the sheet to slide the rows or columns. The slide is a loop, so it never meets an end. Scroll to change the size. Click to turn the block.
- Drag or click a line on the label to change it. "Layout" and "print" swap the lines. Press a dab to change that ink, shuffle for another set, or open the palettes. The label can be moved, or hidden.
- On a phone the label is a strip at the bottom, and "adjust" opens the rest above it. Two fingers change the size.
- The pictures on the label open the book of patterns, a new block, the bench for this block, the layers and the export page.
- On the bench, drag a ready piece onto the block or cut your own. Drag a corner to size it and the knob to turn it. Copies around the block follow.
- Keys: left and right change the plate, space changes the inks, `b` book, `i` inks, `c` bench, `l` layers, `o` original, `k` export, `h` puts the label away, `g` hides the marks in the layers. With a piece in hand: arrows move it, `[` and `]` turn it, `-` and `=` size it, `d` copies it.

Your blocks and cuts stay in this browser. The address holds the rest of the look. The inks that you choose stay when the pattern changes. Cmd+Z takes a step back in every view, and Cmd+Shift+Z brings it back.

`src/plates` holds the blocks, `src/press.ts` cuts and prints them, `src/slide.ts` is the loop, `src/repeat.ts` makes the export files, and `src/Label.tsx` is the label.
`node tools/sheet.mjs` makes the contact sheets and `node tools/try.mjs`, `node tools/phone.mjs` and `node tools/stay.mjs` check the controls, the views, and what stays or can be undone. All need the app to run.

The Die Fläche plates come from photos of the portfolio of 1903, and eight of the Curwen plates from the specimen book of 1928. Shell waves is a sketch from about 1927, and nothing in the photos dates Urns and Coral reef. `tools/trace/` lays every repeat in a photo over the others, averages them, and cuts out each ink. Run `avg.py`, then `morph.py` (flames only: its photo holds barely one repeat), `cut.py`, `parts.py` and `put.mjs`. The Insel-Bücherei plates come from @0xlenore's photos of book covers. For those, run `fuse.py` after `avg.py`: it bends the whole page onto its repeat, so the block has no seam.

`parts.py` puts the ink shapes of each motif together as a part with a name, from the places in `names.py`. It needs `skia-pathops`. `show.py` draws the parts and compares them with the cut inks. `print.mjs` prints each plate from the tool, `same.py <folder>` compares those prints with earlier ones, and `parity.py` sets each photo beside the print. `photos.py` then saves the photos for the "original" view. It leaves out three papers whose date is not proven: Shell waves, Urns and Coral reef. New blocks only take ideas from later papers.

## Publish

`pnpm publish:blog` builds one HTML file and copies it, with its photos, to `public/tools/pattern-studies/` in this repository. The preview card, `card.png`, is only there; the build does not make it. It is served at https://byroni.us/tools/pattern-studies. `tools/video/` makes the video for the X post.
