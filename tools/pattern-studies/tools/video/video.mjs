// The cut. node ~/.agents/skills/reply-video/kit/render.mjs tools/video/video.mjs tmp/vid/new --sheet
// The old papers come first, and the picture fills the frame: a classic is checked against its book, pulled apart and dyed, then you cut your own.
const flash = (id, d = 0.5, cap) => ({ d, img: `p-${id}`, cut: true, cursor: false, ...(cap && { cap }) });
export default (g) => ({
  brand: "patterns", art: true,
  cover: { claim: "Make a pattern, or play with a classic.", panels: [{ img: "fill-020", crop: [321, 0, 638, 836] }, { img: "p-urns", crop: [320, 0, 638, 836] }] },
  shots: [
    { d: 1.7, img: "beside", view: [0, 0, 1190], cursor: false, cap: "Traced from a 1928 book" },
    { d: 2.4, frames: "lift", view: [300, 0, 960], cut: true, cursor: false, at: 0.1, play: 1.2, cap: "Pull the inks apart" },
    { d: 1, img: "dye-0", view: [0, 0, 1280], cut: true, click: { on: g.rects.mix, at: 0.4 }, after: "dye-1", cap: "Play with the colors" },
    { d: 0.9, img: "dye-1", click: { on: g.rects.mix, at: 0.3 }, after: "dye-2" },
    flash("urns", 0.5, "Old papers, 1903 to 1928"), flash("hooks"), flash("tulips"), flash("kites"), flash("heads"),
    { d: 1.4, frames: "one", cut: true, at: -0.45, play: 1.2, after: "one", cap: "Or make your own" }, // starts with the tulip on its way
    { d: 1.4, frames: "turn", at: 0.2, play: 0.7, after: "four", cap: "Turn it four ways" },
    { d: 0.9, frames: "leaf", at: 0.05, play: 0.5, after: "leaf", cap: "Add a leaf, then a middle" },
    { d: 1, frames: "daisy", at: 0.1, play: 0.5, after: "flower" },
    { d: 2, frames: "fill", cut: true, cursor: false, at: 0.15, play: 1.4, cap: "It fills the sheet" },
    { d: 2.3, frames: "book", cut: true, cursor: false, at: 0.05, play: 2.2, cap: "48 patterns to pick from" },
  ],
  end: { line: "Free. No sign-in.", img: "p-garden", d: 1.6 },
});
