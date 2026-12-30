# Pattern studies

A sheet of printed pattern that you work by hand. Start it with `pnpm dev` and open http://localhost:5191.

- Drag the sheet to pull the rows or columns out of step. Scroll to change the size. Click to turn the block.
- Drag or click a line on the label to change it. Click a dab of ink to change that ink.
- Keys: left and right change the plate, space changes the inks, `b` opens the book, `h` hides the label.

`src/plates` holds the blocks, `src/press.ts` cuts and prints them, and `src/Label.tsx` is the label.
`node tools/sheet.mjs` makes the contact sheets and `node tools/try.mjs` checks the controls. Both need the app to run, and both take Playwright from `../plan-viewer`.

Curwen and Die Fläche plates are redrawn from work of 1928 and before. New blocks only take ideas from later papers.
