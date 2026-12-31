// The workshop's printed Pantone chart (PANTONE 8D-27), without repeats and sorted by hue:
//   { id: "P0001", cmyk, family, muted, rank, cells: [{ block, name, cmyk }] }
// cells: where the colour is on the older charts, and the exact mix printed there (written
// in palette.json only when it differs from cmyk). rank: its place in the short overview,
// 0 when it is not in it. muted: the duller half of its family.
'use strict';

const { families, colors } = require('./palette.json');

function withCellColors(color) {
    return { ...color, cells: color.cells.map(cell => ({ cmyk: color.cmyk, ...cell })) };
}

const PALETTE_FAMILIES = families;
const PALETTE = colors.map(withCellColors);

module.exports = { PALETTE_FAMILIES, PALETTE };
