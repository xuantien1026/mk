// xep_don_so_luong (quantity orders: no names or numbers, only how many of each size),
// composed: counts per size -> the parts, rebuilt -> nested sheets -> one page per
// sheet. No files are read or written here (see run.js).
'use strict';

const { requireGarment } = require('../../domain/garment');
const { width, height } = require('../../geometry/bounds');
const { visibleBounds } = require('../../elements/visible_bounds');
const { quantityBySize } = require('../../orders/filters');
const { checkFits } = require('../../sheets/spec');
const { layoutNest } = require('../../sheets/nest');
const { sheetPages } = require('../../sheets/pages');
const { variantsOf } = require('../nhay_size/variants');
const { sizeParts, quantityParts } = require('./pieces');

// size -> pieces, for the sizes prepared in Step 1 that have any.
function countsOf(orders, sizes) {
    const counts = new Map([...quantityBySize(orders, sizes)].filter(([, n]) => n > 0));
    if (!counts.size) throw new Error(`Không có đơn hàng nào khớp size đã chuẩn bị (${sizes.join(', ')}).`);
    return counts;
}

// The sizes ordered but not prepared in Step 1, which are skipped (as the jsx did).
function unpreparedSizes(orders, sizes) {
    return [...new Set(orders.map(o => o.size))].filter(size => !sizes.includes(size));
}

// The styles nhay_size used, as choices: the manifest has null for a position
// without styles.
function chosenStyles(variants) {
    return Object.fromEntries(Object.entries(variants).filter(([, style]) => style !== null));
}

// Each shape (one per key) must fit a sheet, or the nester could never place it.
function checkPartsFit(parts) {
    const seen = new Set();
    for (const p of parts) {
        if (seen.has(p.key)) continue;
        seen.add(p.key);
        const b = visibleBounds(p.element);
        checkFits({ w: width(b), h: height(b) }, p.label);
    }
}

// inputs: { design, shapes, font, rapName, manifest (nhay_size's), orders }.
// options: layoutNest's. nest: the nester, for tests. Returns { counts, parts, layout,
// pages, skipped } (pages for writePdf; skipped: the unprepared sizes).
async function xepDonSoLuong({ design, shapes, font, rapName, manifest, orders }, options = {}, nest = undefined) {
    const counts = countsOf(orders, manifest.sizes);
    const garment = requireGarment([...design.keys()]);
    const context = { design, shapes, variants: variantsOf(shapes.keys(), chosenStyles(manifest.variants)), font, rapName, orderCode: manifest.orderCode ?? '' };
    const partsBySize = new Map([...counts.keys()].map(size => [size, sizeParts(context, garment, size)]));
    const parts = quantityParts(partsBySize, counts);
    checkPartsFit(parts);
    const layout = await layoutNest(parts, options, nest);
    const pages = sheetPages(layout, item => item.element, { trim: true });
    return { counts, parts, layout, pages, skipped: unpreparedSizes(orders, manifest.sizes) };
}

module.exports = { countsOf, unpreparedSizes, chosenStyles, checkPartsFit, xepDonSoLuong };
