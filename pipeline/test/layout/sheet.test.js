'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { mm } = require('../../src/domain/units');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape } = require('../../src/elements/element');
const { elementBounds } = require('../../src/elements/bounds');
const { SHEET, stackRows, columnWidths, columnLefts, placeInSlot, flowRows } = require('../../src/layout/sheet');

const box = (w, h) => makeShape(rectPath({ left: 7, bottom: 9, right: 7 + w, top: 9 + h }), makePaint());
// A small sheet: two columns of width 10 fit (0-10, 12-22), a third (24-34) does not.
const small = { left: 0, bottom: 0, right: 30, top: 20, columnWidth: 10, columnGap: 2, padding: 1 };

test('SHEET carries the nhay_size.jsx numbers', () => {
    assert.ok(Object.isFrozen(SHEET));
    assertClose(SHEET, {
        left: 0, bottom: 0, right: mm(5750), top: mm(5750), columnWidth: mm(1600), columnGap: mm(100),
        spacing: mm(3), padding: mm(1.5), margin: mm(10)
    });
});

test('stackRows keeps rows in a column while they fit', () => {
    assert.deepEqual(stackRows([5, 15], small), [{ column: 0, top: 20 }, { column: 0, top: 15 }]);
});

test('stackRows starts a new column for a row that would cross the bottom', () => {
    assert.deepEqual(stackRows([5, 16, 3], small),
        [{ column: 0, top: 20 }, { column: 1, top: 20 }, { column: 1, top: 4 }]);
});

test('the first row of a column stays even when taller than the sheet', () => {
    assert.deepEqual(stackRows([50, 50], small), [{ column: 0, top: 20 }, { column: 1, top: 20 }]);
});

test('columnWidths: the widest row of each column, at least the column width', () => {
    assert.deepEqual(columnWidths([4, 12, 3, 5], [0, 0, 1, 1], small), [12, 10]);
});

test('columnLefts puts columns a gap apart', () => {
    assert.deepEqual(columnLefts([12, 10], small), [0, 14]);
    assert.deepEqual(columnLefts([], small), []);
});

test('running out of sheet is an error in Vietnamese, with the sheet size', () => {
    assert.throws(() => columnLefts([10, 10, 10], small), /Quá nhiều size/);
    assert.throws(() => columnLefts([mm(3000), mm(3000)], SHEET), /575cm × 575cm/);
});

test('placeInSlot centres the row in its column, padding below the slot top', () => {
    assert.deepEqual(elementBounds(placeInSlot(box(4, 3), { left: 12, top: 20, width: 10 }, small, 'center')),
        { left: 15, bottom: 16, right: 19, top: 19 });
});

test('placeInSlot can put the row padding in from the column\'s left edge', () => {
    assert.deepEqual(elementBounds(placeInSlot(box(4, 3), { left: 12, top: 20, width: 10 }, small, 'left')),
        { left: 13, bottom: 16, right: 17, top: 19 });
});

test('flowRows stacks rows with padding around each and wraps to a new column', () => {
    const placed = flowRows([
        { element: box(4, 6) },                 // rows 8 tall with padding
        { element: box(2, 6), align: 'left' },
        { element: box(4, 6) }                  // 20 - 16 = 4 left: next column
    ], small).map(el => elementBounds(el));
    assert.deepEqual(placed, [
        { left: 3, bottom: 13, right: 7, top: 19 },
        { left: 1, bottom: 5, right: 3, top: 11 },
        { left: 15, bottom: 13, right: 19, top: 19 }
    ]);
});

test('a row wider than the column widens it and pushes the next column right', () => {
    const placed = flowRows([{ element: box(14, 6) }, { element: box(4, 6) }, { element: box(4, 16) }], small)
        .map(el => elementBounds(el));
    assert.deepEqual(placed[0], { left: 0, bottom: 13, right: 14, top: 19 });
    assert.deepEqual(placed[1], { left: 5, bottom: 5, right: 9, top: 11 });   // centred in the 14 wide column
    assert.deepEqual(placed[2], { left: 19, bottom: 3, right: 23, top: 19 }); // column 2 starts at 16
});

test('flowRows uses the real sheet by default, and of no rows gives none', () => {
    const [el] = flowRows([{ element: box(mm(1000), mm(500)) }]);
    assertClose(elementBounds(el), {
        left: mm(300), right: mm(1300), top: SHEET.top - mm(1.5), bottom: SHEET.top - mm(1.5 + 500)
    }, 1e-6);
    assert.deepEqual(flowRows([]), []);
});
