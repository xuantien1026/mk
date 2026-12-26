// The print sheet (tấm in): every sheet is a fixed 159 × 500 cm, parts at least
// `gap` apart (lib/sheet_layout.jsx). Layouts measure from a sheet's top-left
// corner, y growing downward, in points; a placement's (x, y) is where the top-left
// of the part's visible box goes.
'use strict';

const { mm, toMm } = require('../domain/units');

const SHEET_SPEC = Object.freeze({
    width: mm(1590),
    height: mm(5000),
    gap: mm(4)          // between products / parts on a sheet
});

// An error when a w × h block (a part or a product) can never fit on a sheet.
function checkFits({ w, h }, label, spec = SHEET_SPEC) {
    if (w <= spec.width && h <= spec.height) return;
    const cm = v => Math.round(toMm(v) / 10);
    throw new Error(`${label} (${cm(w)}cm × ${cm(h)}cm) không vừa tấm in ${cm(spec.width)}cm × ${cm(spec.height)}cm.`);
}

module.exports = { SHEET_SPEC, checkFits };
