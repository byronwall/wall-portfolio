// The cut. node ~/.agents/skills/reply-video/kit/render.mjs tools/video/video.mjs tmp/vid/cap --sheet
// One framing throughout: the piece you drop and the sheet it fills are always both in view.
export default (g) => ({
  brand: "patterns",
  cover: { claim: "One flower fills the sheet.", panels: [{ img: "flower", crop: [600, 131, 490, 490] }, { img: "drop", crop: [560, 0, 720, 752] }] },
  shots: [
    { d: 2, frames: "one", view: [0, 0, 1280], at: 0.35, play: 1.1, after: "one", cap: "Drag a flower onto a block" },
    { d: 1.7, frames: "turn", at: 0.3, play: 0.9, after: "four", cap: "Turn it four ways" },
    { d: 1.4, frames: "leaf", at: 0.2, play: 0.8, after: "leaf", cap: "Add a leaf" },
    { d: 1.5, frames: "daisy", at: 0.15, play: 0.8, after: "flower", cap: "Give it a middle" },
    { d: 1.4, img: "sheet", cut: true, cap: "It fills the sheet" },
    { d: 1.8, frames: "drop", at: 0.3, play: 1, after: "drop", cap: "Drop every other column" },
    { d: 1.1, img: "drop", click: { on: g.rects.shuffle, at: 0.4 }, after: "ink2", cap: "Change the inks" },
    { d: 1, img: "ink2", click: { on: g.rects.shuffle, at: 0.3 }, after: "ink3" },
    { d: 1.9, img: "beside", cut: true, cursor: false, cap: "Or start from the 1928 book" },
    { d: 2.8, frames: "book", cut: true, cursor: false, at: 0.1, play: 2.5, cap: "48 patterns to pick from" },
  ],
  end: { line: "Cut your own. No sign-in." },
});
