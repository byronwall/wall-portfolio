# Color studies

Drop in a picture and see what its colors are doing, not only which ones are there. 54 studies, 58 textures, 6 themes, and a tab of prints to post.

```bash
pnpm install
pnpm dev            # http://localhost:5186, link previews included
pnpm build && pnpm start   # the built app on http://localhost:5187
pnpm check:draw     # draws everything on every sample and on awkward inputs
```

## What to try

- **Your own photos.** Drop three to ten at once. Domino rail and Common ground use all of them.
- **Two pictures of one place** at different hours. Common ground shows which colors stayed.
- **A picture with one small bright thing.** Loud for its size and Take one away show how much work it does.
- **A gray or foggy picture.** Blotting paper and Take one away find the color inside it.
- **A screenshot.** Fewest tubes and Design system are the useful ones.
- **A sky, a sunset, a neon sign.** Gradient turns a line across it into CSS, Tailwind, SVG, canvas code or an image.
- **Something ugly.** A receipt, a parking lot, a cluttered desk. If a study looks good on that, it is a good study.

## Prints

The Prints tab makes pictures to post. It has two halves, split by what you bring:

- **From colors** needs no picture. It draws eight shapes (swirl, rings, folds, liquid, hills, tiles, dusk, balls), a ribbon and five materials side by side. The colors come from a starter palette, typed codes or any picture.
- **From your picture** prints a picture of yours, or makes it of a material. One thing lit from the side on a plain background works best: the tool finds that background and clears it, and the picture can then sit partly off the page. Three museum photos of marble heads show this. A busy picture keeps its background.

A print is a source, a screen (dots, lines, grain and so on) or a material (one of the textures), and a few inks. `src/screen.ts` holds the screens, `src/studies/prints.ts` holds the prints and the materials each one offers, and `PRESETS` in `src/studies/index.ts` holds the cards on the wall. The starter palettes are in `src/state.ts`.

## Rank and comment

Press OK or Terrible on any display, then move it inside its group with − and +. The ranking orders the finishes of a study and puts Terrible studies last. `ORDER` in `src/studies/index.ts` sets the order of the wall, and Previous and Next follow it. Your ranking lists both groups with a comment box each. There is one ranking for all pictures. The local server saves it in `feedback/ranking.json`; a page with no server does not show ranking.

## Let an agent choose the theme

```bash
pnpm brief prompt                                      # instructions for the agent
pnpm brief draw src/briefs/night.json tmp/brief        # writes sheet.png and report.json
pnpm brief change my-brief.json change.json tmp/brief  # { "see": "…", "set": { … } }
```

In the app, Themes has the same instructions behind Copy agent prompt, and Edit brief takes the answer.

## How it is built

- `src/analyze.ts` turns a picture into a `Model`: the palette, where each color sits, which colors touch.
- `src/studies/` holds the studies. Each is one `draw` function that works from the `Model`.
- `src/smooth.js` draws the smooth shapes (edge, silk, horizon, petals, ring, tubes, strands, glass). The canvas export is the text of this file, so it stays plain JavaScript with no imports.
- `src/grad.ts` finds gradients in a picture and writes each export. `pnpm check:draw` runs the exported canvas code and compares it with what the tool draws.
- `src/textures.ts` holds the textures. Each is one function from a place to a color. Words are drawn after the texture, so they stay sharp.
- `src/share.ts` packs the palette and a 40-cell map into a link of about 900 characters. The picture is never in the link.
- `tools/` renders the same studies in Node: `shot.ts` for one study, `textures.ts` for a texture sheet, `serve.ts` for link previews.

Spilled out, which draws several pictures at once, is set aside in `src/studies/index.ts` until there is a section for that kind of study.

Seven of the sample pictures in `public/samples` were painted by `tools/samples.ts`. The other twenty-three are public-domain, CC0 or Unsplash License pictures from Wikimedia Commons, the Metropolitan Museum of Art, the Cleveland Museum of Art, StockSnap, rawpixel and Unsplash, credited in `src/credits.ts`. `public/thumbs` holds a 180-pixel copy of each.

With **Art page** on, the stage shows a page like a plate in an art book, and Save and Copy write that page. With it off, they write the study alone. The page is `frame` in `src/share.ts`: the study with wide margins, then the source picture with separate swatches beside it, in one row or two. A study on a plain quiet ground lends it to the page. The codes are set in Newsreader, which is used nowhere else. The address holds the sample, the open study with its settings, Art page, the size and the background, so a refresh changes nothing; your own picture never goes in it. A saved image that shows the picture names who made it at the bottom left: every Art page, and each study marked `shows`. `creditLine` in `src/credits.ts` writes that line, and a copied link keeps the name of its sample. A click on the picture opens it by itself with zoom and pan (`src/View.tsx`); it comes before the first study in Previous and Next. `src/Controls.tsx` has the shared controls: a Pick chooses one of a few, a Switch turns one thing on or off, and a filled button is the one main action. A study gets `framed` when its colors are on the page, and leaves out its own list of colors. No picture carries a title or a caption. Studies that show the source themselves (`own`) are saved as they are.

## The version on the blog

It lives at https://byroni.us/tools/color-studies. It leaves out every display ranked Terrible, the themes and the ranking.

```bash
pnpm lineup         # copy the ranking into src/lineup.json; do this after you rank
pnpm publish:blog   # build dist-blog and copy it to public/tools/color-studies in this repository
```

Check it on the site's dev server at `/tools/color-studies`, then commit both folders in one PR. The page's title, text and link preview are in `tools/blog.ts` and `tools/card.ts`.
