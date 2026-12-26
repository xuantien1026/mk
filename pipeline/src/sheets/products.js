// nhap_ten_so's layout: whole products (a shirt's parts, a pant's parts) stacked top
// to bottom down the sheets in print order, each product's block centred across
// the sheet.
'use strict';

const { unionBounds, width, height } = require('../geometry/bounds');
const { SHEET_SPEC, checkFits } = require('./spec');

// Where a product's parts go inside its block. boxes: the parts' Step-1 visible
// bounds (y up). When the Step-1 arrangement fits the sheet width it is kept;
// otherwise (big sizes) the parts wrap into rows, in order, `gap` apart.
// Returns { width, height, pos: [{ x, y }] }, each part's top-left from the block's
// top-left, y down.
function productLayout(boxes, spec = SHEET_SPEC) {
    const all = unionBounds(boxes);
    if (width(all) <= spec.width) {
        return { width: width(all), height: height(all), pos: boxes.map(b => ({ x: b.left - all.left, y: all.top - b.top })) };
    }
    let x = 0, y = 0, rowH = 0, w = 0;
    const pos = boxes.map(b => {
        if (x > 0 && x + width(b) > spec.width) { y += rowH + spec.gap; x = 0; rowH = 0; }
        const p = { x, y };
        w = Math.max(w, x + width(b));
        rowH = Math.max(rowH, height(b));
        x += width(b) + spec.gap;
        return p;
    });
    return { width: w, height: y + rowH, pos };
}

// Rounding slack: summed heights carry float error, and a block that exactly fills
// the rest of a sheet must still fit.
const FIT_SLACK = 1e-6;

// Blocks of the given heights stacked down sheets, `gap` apart; one that does not
// fit starts a new sheet. Returns { sheets (count), slots: [{ sheet, offset }] },
// offset from the sheet top to the block top.
function packBlocks(heights, spec = SHEET_SPEC) {
    let sheets = 0, used = 0;
    const slots = heights.map(h => {
        let gap = used > 0 ? spec.gap : 0;
        if (sheets === 0 || used + gap + h > spec.height + FIT_SLACK) {
            sheets += 1;
            used = 0;
            gap = 0;
        }
        const slot = { sheet: sheets - 1, offset: used + gap };
        used += gap + h;
        return slot;
    });
    return { sheets, slots };
}

// products: [{ parts: [{ box, label, item }] }] in print order. Every part must fit a
// sheet. Returns a layout { sheets, placements: [{ sheet, x, y, rot, item }] }.
function layoutProducts(products, spec = SHEET_SPEC) {
    for (const p of products) for (const part of p.parts) checkFits({ w: width(part.box), h: height(part.box) }, part.label, spec);
    const layouts = products.map(p => productLayout(p.parts.map(part => part.box), spec));
    const { sheets, slots } = packBlocks(layouts.map(l => l.height), spec);
    const placements = products.flatMap((p, i) => p.parts.map((part, k) => ({
        sheet: slots[i].sheet,
        x: (spec.width - layouts[i].width) / 2 + layouts[i].pos[k].x,
        y: slots[i].offset + layouts[i].pos[k].y,
        rot: 0,
        item: part.item
    })));
    return { sheets, placements };
}

module.exports = { productLayout, FIT_SLACK, packBlocks, layoutProducts };
