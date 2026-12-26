// The output sheet and how rows flow down it, as in nhay_size.jsx: rows stack down
// from the top in columns `columnWidth` wide; a row that does not fit under the
// previous one starts a new column to the right.
'use strict';

const { mm, toMm } = require('../domain/units');
const { width, height } = require('../geometry/bounds');
const { translate } = require('../elements/transform');
const { layoutBounds } = require('./stack');
const { alignOffset } = require('./align');

const SHEET = Object.freeze({
    left: 0, bottom: 0, right: mm(5750), top: mm(5750),   // 575 cm, Illustrator's limit
    columnWidth: mm(1600),
    columnGap: mm(100),
    spacing: mm(3),       // between parts inside a row
    padding: mm(1.5),     // above and below each row: rows end up 3 mm apart
    margin: mm(10)        // around the used area when cropping
});

function startFlow(sheet) {
    return { left: sheet.left, top: sheet.top };
}

function tooManyError(sheet) {
    const cm = v => Math.round(toMm(v) / 10);
    return new Error(`Quá nhiều size cho một file (vượt quá khổ ${cm(width(sheet))}cm × ${cm(height(sheet))}cm). `
        + 'Hãy chọn ít size hơn.');
}

// Where a row `rowHeight` tall goes, given the cursor after the previous row. The
// first row of a column always stays, even if it is taller than the sheet.
function slotFor(cursor, rowHeight, sheet) {
    if (cursor.top - rowHeight >= sheet.bottom || cursor.top === sheet.top) return cursor;
    const left = cursor.left + sheet.columnWidth + sheet.columnGap;
    if (left + sheet.columnWidth > sheet.right) throw tooManyError(sheet);
    return { left, top: sheet.top };
}

// The row moved into `slot`: `padding` below the slot's top, and either centred in
// the column or `padding` in from its left edge.
function placeInSlot(el, slot, sheet, align) {
    const b = layoutBounds(el);
    const left = align === 'left'
        ? slot.left + sheet.padding
        : slot.left + alignOffset(width(b), sheet.columnWidth, align);
    return translate(el, left - b.left, slot.top - sheet.padding - b.top);
}

// Lays out rows [{ element, align }] (align: center or left) down the sheet; returns
// the moved elements in the same order.
function flowRows(rows, sheet = SHEET) {
    let cursor = startFlow(sheet);
    return rows.map(({ element, align = 'center' }) => {
        const rowHeight = height(layoutBounds(element)) + 2 * sheet.padding;
        const slot = slotFor(cursor, rowHeight, sheet);
        cursor = { left: slot.left, top: slot.top - rowHeight };
        return placeInSlot(element, slot, sheet, align);
    });
}

module.exports = { SHEET, startFlow, slotFor, placeInSlot, flowRows };
