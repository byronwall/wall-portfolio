# Pattern studies

A sheet of printed pattern that you work by hand. Start it with `pnpm dev` and open http://localhost:5191.

- Drag the sheet to slide the rows or columns. The slide is a loop, so it never meets an end. Scroll to change the size. Click to turn the block.
- Drag or click a line on the label to change it. "Layout" and "print" swap the lines. Press a dab to change that ink, shuffle for another set, or open the palettes. The label can be moved, or hidden.
- The pictures on the label open the book of patterns, a new block, the bench for this block, the layers and the export page.
- On the bench, drag a ready piece onto the block or cut your own. Drag a corner to size it and the knob to turn it. Copies around the block follow.
- Keys: left and right change the plate, space changes the inks, `b` book, `i` inks, `c` bench, `l` layers, `k` export, `h` puts the label away, `g` hides the marks in the layers. With a piece in hand: arrows move it, `[` and `]` turn it, `-` and `=` size it, `d` copies it.

Your blocks and cuts stay in this browser. The address holds the rest of the look.

`src/plates` holds the blocks, `src/press.ts` cuts and prints them, `src/slide.ts` is the loop, `src/repeat.ts` makes the export files, and `src/Label.tsx` is the label.
`node tools/sheet.mjs` makes the contact sheets and `node tools/try.mjs` and `node tools/views.mjs` check the controls and the views. All need the app to run, and take Playwright from `../plan-viewer`.

Curwen and Die Fläche plates are traced from photos of work from 1928 and before. `tools/trace/` lays every repeat in a photo over the others, averages them, and cuts out each ink; Run `avg.py`, then `morph.py` (flames only: its photo holds barely one repeat), `cut.py` and `put.mjs`. `parity.py` sets each photo beside the tool's print. New blocks only take ideas from later papers.

## Publish

`PORTFOLIO=<checkout of wall-portfolio> pnpm publish:blog` builds one HTML file and copies it to `public/tools/pattern-studies/`. It is served at https://byroni.us/tools/pattern-studies. `tools/video/` makes the video for the X post.
