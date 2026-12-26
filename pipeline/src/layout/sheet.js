// The output sheet and how rows flow down it, as in nhay_size.jsx: rows stack down
// from the top of a column; a row that does not fit under the previous one starts a
// new column to the right. Unlike the jsx, a column is as wide as its widest row
// (never narrower than `columnWidth`), so wide rows cannot overlap the next column.
'use strict';

const { mm, toMm } = require('../domain/units');
const { width, height } = require('../geometry/bounds');
const { translate } = require('../elements/transform');
const { layoutBounds } = require('./stack');
const { alignOffset } = require('./align');

const SHEET = Object.freeze({
    left: 0, bottom: 0, right: mm(5750), top: mm(5750),   // 575 cm, as in the jsx
    columnWidth: mm(1600),
    columnGap: mm(100),
    spacing: mm(3),       // between parts inside a row
    padding: mm(1.5),     // above and below each row: rows end up 3 mm apart
    margin: mm(10)        // around the used area when cropping
});

// For rows of the given heights (padding included): { column, top } each. A row
// that would cross the bottom starts the next column; the first row of a column
// always stays, even if it is taller than the sheet.
function stackRows(heights, sheet) {
    let column = 0, top = sheet.top;
    return heights.map(h => {
        if (top - h < sheet.bottom && top !== sheet.top) {
            column += 1;
            top = sheet.top;
        }
        const slot = { column, top };
        top -= h;
        return slot;
    });
}

// Each column's width: its widest row, but at least `columnWidth`.
function columnWidths(rowWidths, columns, sheet) {
    const widths = [];
    rowWidths.forEach((w, i) => {
        widths[columns[i]] = Math.max(widths[columns[i]] ?? sheet.columnWidth, w);
    });
    return widths;
}

function tooManyError(sheet) {
    const cm = v => Math.round(toMm(v) / 10);
    return new Error(`Quá nhiều size cho một file (vượt quá khổ ${cm(width(sheet))}cm × ${cm(height(sheet))}cm). `
        + 'Hãy chọn ít size hơn.');
}

// Each column's left edge, `columnGap` apart; an error if the last one ends past
// the sheet's right edge.
function columnLefts(widths, sheet) {
    let left = sheet.left;
    const lefts = widths.map(w => {
        const l = left;
        left += w + sheet.columnGap;
        return l;
    });
    if (lefts.at(-1) + widths.at(-1) > sheet.right) throw tooManyError(sheet);
    return lefts;
}

// The row moved into its slot { left, top, width }: `padding` below the slot's top,
// and either aligned in the column (center, right) or `padding` in from its left.
function placeInSlot(el, slot, sheet, align) {
    const b = layoutBounds(el);
    const left = align === 'left'
        ? slot.left + sheet.padding
        : slot.left + alignOffset(width(b), slot.width, align);
    return translate(el, left - b.left, slot.top - sheet.padding - b.top);
}

// Lays out rows [{ element, align }] (align: center or left) down the sheet; returns
// the moved elements in the same order.
function flowRows(rows, sheet = SHEET) {
    const boxes = rows.map(r => layoutBounds(r.element));
    const slots = stackRows(boxes.map(b => height(b) + 2 * sheet.padding), sheet);
    const columns = slots.map(s => s.column);
    const widths = columnWidths(boxes.map(width), columns, sheet);
    const lefts = columnLefts(widths, sheet);
    return rows.map(({ element, align = 'center' }, i) => placeInSlot(element,
        { left: lefts[columns[i]], top: slots[i].top, width: widths[columns[i]] }, sheet, align));
}

module.exports = { SHEET, stackRows, columnWidths, columnLefts, placeInSlot, flowRows };
