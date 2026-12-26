// A layout on PDF pages: one page per sheet, the sheet's top-left at (0, height) of
// its page (y up), each placed part moved there.
'use strict';

const { translate, rotate180 } = require('../elements/transform');
const { makeGroup } = require('../elements/element');
const { visibleBounds } = require('../elements/visible_bounds');
const { SHEET_SPEC } = require('./spec');

// The part element moved (turned first when rot is 180) so its visible box's
// top-left lands at the placement's (x, y) on its sheet's page.
function placeOnSheet(el, { x, y, rot = 0 }, spec = SHEET_SPEC) {
    const turned = rot === 180 ? rotate180(el) : el;
    const b = visibleBounds(turned);
    return translate(turned, x - b.left, spec.height - y - b.top);
}

// Sheet names: zero-padded to at least 2 digits and to the count's width, so files
// named after them sort in order.
function sheetName(n, total) {
    return String(n).padStart(Math.max(2, String(total).length), '0');
}

// The page box of a sheet: the whole sheet, or (trim) cut off just below its lowest
// part, as xep_toi_uu does. An empty sheet keeps its full height.
function sheetBox(parts, spec, trim) {
    const lowest = Math.min(...parts.map(p => visibleBounds(p).bottom));
    const bottom = trim && parts.length ? Math.max(0, lowest) : 0;
    return { left: 0, bottom, right: spec.width, top: spec.height };
}

// layout: { sheets, placements: [{ sheet, x, y, rot, item }] }; elementOf(item) gives
// the part's element. Returns [{ name, element, box }], one per sheet, for writePdf.
function sheetPages(layout, elementOf, { spec = SHEET_SPEC, trim = false } = {}) {
    const bySheet = Array.from({ length: layout.sheets }, () => []);
    for (const p of layout.placements) bySheet[p.sheet].push(placeOnSheet(elementOf(p.item), p, spec));
    return bySheet.map((parts, i) => ({
        name: sheetName(i + 1, layout.sheets),
        element: makeGroup(parts, sheetName(i + 1, layout.sheets)),
        box: sheetBox(parts, spec, trim)
    }));
}

module.exports = { placeOnSheet, sheetName, sheetBox, sheetPages };
