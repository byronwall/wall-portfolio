// One entry per comparison. Boxes are [x, y, width, height] in the image's own
// units: 1 unit is 1 CSS pixel of the captured page, and the files are 1.5x that.
export type Box = [number, number, number, number];
export type Change = {
  text: string;
  before: Box[];
  after: Box[];
  /** The after boxes show where something used to be. */
  gone?: boolean;
  /** Nothing was removed here: it was kept on purpose, or it was missed. */
  note?: "kept" | "missed";
  /** The arrow comes in over the emptier half unless this says otherwise. */
  arrowFrom?: "left" | "right";
};
export type Comparison = {
  title: string;
  /** For pictures that are not in the folder of the first post. */
  images?: { before: string; after: string };
  size: { before: [number, number]; after: [number, number] };
  changes: Change[];
};

const perfLab = (name: string, after: number): Pick<Comparison, "images" | "size"> => ({
  images: { before: "/images/posts/four-lines-or-40-ui-rules/perf-lab-before.webp", after: `/images/posts/four-lines-or-40-ui-rules/perf-lab-${name}-after.webp` },
  size: { before: [1440, 1900], after: [1440, after] },
});
// Where the original page says 86.4 ms and 0.9 ms.
const TWO_NUMBERS: Box[] = [[1304, 944, 72, 79], [503, 195, 435, 60], [64, 930, 400, 60], [64, 1002, 400, 99]];

const same = (w: number, h: number): Comparison["size"] => ({ before: [w, h], after: [w, h] });

export const COMPARISONS: Record<string, Comparison> = {
  "srcly-2x2": {
    title: "Srcly 2×2",
    size: same(760, 728),
    changes: [
      { text: "The name and count you just clicked, said again", before: [[5, 490, 138, 22]], after: [[6, 493, 248, 21]] },
      {
        text: "FILE on every row of a list of files",
        before: [[39, 534, 32, 15], [39, 579, 32, 15], [39, 624, 32, 15], [39, 669, 32, 15]],
        after: [[39, 538, 166, 16], [39, 583, 218, 16], [39, 628, 270, 16], [39, 673, 172, 16]],
      },
      {
        text: "Bars that repeat the sort order",
        before: [[39, 549, 715, 8], [39, 594, 561, 8], [39, 639, 545, 8], [39, 683, 540, 8]],
        after: [[39, 555, 715, 6], [39, 600, 715, 6], [39, 645, 715, 6], [39, 690, 715, 6]],
        gone: true,
      },
      {
        text: "Dots between values. Line numbers moved to a tooltip",
        before: [[562, 518, 161, 30], [562, 563, 161, 30], [562, 608, 161, 30], [562, 653, 161, 30]],
        after: [[584, 522, 139, 30], [584, 567, 139, 30], [584, 612, 139, 30], [584, 657, 139, 30]],
      },
    ],
  },
  "explorEDA-landing": {
    title: "explorEDA landing page",
    size: same(1200, 1640),
    changes: [
      { text: "A button for the demo, right above the demo", before: [[829, 151, 322, 43]], after: [[829, 149, 322, 43]] },
      { text: "How to use the demo, also said in the bar below it", before: [[44, 217, 656, 54]], after: [[44, 217, 592, 28]] },
      { text: "Fake window buttons and an extra label", before: [[56, 316, 630, 32]], after: [[56, 287, 448, 30]] },
      { text: "File types listed twice", before: [[44, 1091, 522, 46], [80, 1220, 464, 52]], after: [[78, 1156, 468, 52]] },
      {
        text: "Where it runs, after every name",
        arrowFrom: "right",
        before: [[834, 1176, 86, 22], [814, 1278, 178, 22], [788, 1378, 178, 22], [794, 1479, 138, 22], [790, 1579, 56, 22]],
        after: [[622, 1077, 210, 24], [622, 1179, 200, 24], [622, 1279, 166, 24], [622, 1357, 174, 24], [622, 1434, 170, 24]],
      },
      { text: "Row counts on the sample files", before: [[44, 1386, 510, 112]], after: [[44, 1275, 444, 112]] },
    ],
  },
  "srcly-landing": {
    title: "Srcly landing page",
    size: same(1280, 1360),
    changes: [
      { text: "Folder names in the navigation became words", before: [[18, 20, 598, 26]], after: [[18, 20, 672, 26]] },
      { text: "A commit hash in the caption", before: [[28, 675, 500, 24]], after: [[28, 646, 250, 22]] },
      { text: "A version number and a language list under the button", before: [[80, 547, 416, 66]], after: [[80, 443, 316, 24]] },
      {
        text: "A source file and its complexity score over each section",
        before: [[1000, 723, 262, 30]],
        after: [[1000, 684, 262, 26]],
        gone: true,
      },
      { text: "The same three install steps in fewer words", before: [[44, 885, 1194, 229]], after: [[18, 800, 1244, 199]] },
      { text: "Folder labels in all caps", before: [[854, 99, 404, 60]], after: [[852, 69, 404, 60]] },
    ],
  },
  "draftably-landing": {
    title: "draftably landing page",
    size: same(1260, 1640),
    changes: [
      { text: "Kept: the first line of the slogan", note: "kept", before: [[36, 80, 944, 78]], after: [[36, 80, 944, 78]] },
      { text: "The second line of the slogan", before: [[36, 160, 584, 38]], after: [[36, 160, 584, 12]], gone: true },
      { text: "A list of places you can use it, covered further down", before: [[38, 204, 644, 74]], after: [[38, 170, 620, 48]] },
      {
        text: "Clever headings became plain ones",
        before: [[36, 1006, 308, 34], [36, 1058, 1072, 26], [36, 1285, 816, 26]],
        after: [[36, 948, 166, 34], [36, 999, 1092, 26]],
      },
      { text: "The MCP command was on the page twice", before: [[644, 1376, 576, 84]], after: [[652, 1504, 568, 84]] },
    ],
  },
  "draftably-editor": {
    title: "draftably editor",
    size: same(1440, 900),
    changes: [
      { text: "An age on every file", before: [[218, 122, 34, 300]], after: [[218, 122, 34, 300]], gone: true },
      { text: "A second filled button", before: [[1169, 344, 131, 35]], after: [[1169, 344, 131, 35]] },
      { text: "A left border on the selected file", before: [[5, 676, 252, 27]], after: [[5, 677, 252, 27]] },
      { text: "A count of shapes and connections", before: [[8, 876, 142, 22]], after: [[8, 876, 416, 22]] },
    ],
  },
  "srcly-findings": {
    title: "Srcly findings",
    size: same(1120, 580),
    changes: [
      { text: "Missed: two different totals", note: "missed", before: [[8, 17, 300, 22], [262, 85, 144, 21]], after: [[8, 17, 210, 22], [262, 85, 144, 21]] },
      {
        text: "Bars under counts",
        before: [[12, 202, 50, 6], [12, 225, 54, 6], [12, 249, 50, 6], [12, 273, 50, 6]],
        after: [[12, 202, 50, 6], [12, 225, 54, 6], [12, 249, 50, 6], [12, 273, 50, 6]],
        gone: true,
      },
      {
        text: "The name of the checker that found it",
        before: [[964, 270, 136, 19], [964, 394, 136, 19]],
        after: [[1008, 268, 92, 19], [1008, 391, 92, 19]],
      },
      {
        text: "Group names in all caps",
        before: [[12, 61, 48, 18], [12, 141, 54, 18]],
        after: [[12, 61, 48, 18], [12, 141, 54, 18]],
      },
    ],
  },
  "perf-lab-four-lines": {
    title: "perf-lab, four lines",
    ...perfLab("four-lines", 2200),
    changes: [
      { text: "A command that can't run until you clone the repo. Now it's a button", before: [[941, 105, 435, 70]], after: [[1216, 136, 160, 47]] },
      { text: "More space between sections", before: [[64, 858, 1312, 72], [64, 1212, 1312, 72]], after: [[64, 863, 1312, 152], [64, 1309, 1312, 152]], arrowFrom: "right" },
      { text: "Missed: the same two numbers, over and over", note: "missed", before: TWO_NUMBERS, after: [[1304, 1029, 72, 79], [503, 202, 435, 60], [64, 1015, 400, 60], [64, 1093, 400, 99]] },
      { text: "Lines between the rows", before: [[536, 1316, 840, 570]], after: [[576, 1493, 800, 684]] },
    ],
  },
  "perf-lab-both": {
    title: "perf-lab, four lines and then 40 rules",
    ...perfLab("both", 1900),
    changes: [
      { text: "Text under the tabs that the demo already says", before: [[64, 195, 1312, 60]], after: [[64, 202, 1312, 42]], arrowFrom: "right" },
      { text: "The same two numbers, over and over", before: TWO_NUMBERS, after: [[1304, 996, 72, 79]] },
      { text: "Before, Predicted and After named twice", before: [[861, 1284, 304, 32], [1165, 1284, 211, 32]], after: [[1142, 1317, 234, 36]] },
      { text: "12 of the 19 rows moved behind a button", before: [[536, 1316, 840, 570]], after: [[576, 1353, 800, 312]] },
    ],
  },
  "perf-lab-rules": {
    title: "perf-lab, 40 rules alone",
    ...perfLab("rules", 1900),
    changes: [
      { text: "An intro that fits on one line", before: [[64, 124, 708, 51]], after: [[64, 123, 1068, 26]] },
      { text: "Text under the tabs that the demo already says", before: [[64, 195, 1312, 60]], after: [[64, 173, 548, 40]], arrowFrom: "right" },
      { text: "The same two numbers, over and over", before: TWO_NUMBERS, after: [[1304, 958, 72, 79]] },
      { text: "Round marks became square", before: [[861, 1316, 304, 570]], after: [[882, 1239, 263, 300]] },
      { text: "Kept: the one prediction that perf-lab refused to make", note: "kept", before: [[536, 1556, 840, 30]], after: [[536, 1479, 840, 30]] },
    ],
  },
};
