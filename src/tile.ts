/** Colors a small picture for a dark tile: nearly white ice, and thin ice a little stronger. No line gets wider, so a gap stays a gap. */
export const chalk = (a: Uint8ClampedArray) => {
  for (let o = 0; o < a.length; o += 4) {
    const own = a[o + 3]; if (!own) continue;
    const t = Math.min(1, Math.max(.3, ((a[o] + a[o + 1] + a[o + 2]) / 3 / own - .45) / .4)); a[o] = 128 + 127 * t; a[o + 1] = 168 + 87 * t; a[o + 2] = 212 + 43 * t; a[o + 3] = own * 1.5;
  }
};
