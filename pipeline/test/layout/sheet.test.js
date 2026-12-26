'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { mm } = require('../../src/domain/units');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape } = require('../../src/elements/element');
const { elementBounds } = require('../../src/elements/bounds');
const { SHEET, startFlow, slotFor, placeInSlot, flowRows } = require('../../src/layout/sheet');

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

test('the flow starts at the sheet\'s top-left', () => {
    assert.deepEqual(startFlow(small), { left: 0, top: 20 });
});

test('a row that fits stays under the previous one', () => {
    assert.deepEqual(slotFor({ left: 0, top: 15 }, 15, small), { left: 0, top: 15 });
});

test('a row that would cross the bottom starts the next column', () => {
    assert.deepEqual(slotFor({ left: 0, top: 15 }, 16, small), { left: 12, top: 20 });
});

test('the first row of a column stays even when taller than the sheet', () => {
    assert.deepEqual(slotFor({ left: 0, top: 20 }, 50, small), { left: 0, top: 20 });
});

test('running out of columns is an error in Vietnamese, with the sheet size', () => {
    assert.throws(() => slotFor({ left: 12, top: 5 }, 10, small), /Quá nhiều size/);
    assert.throws(() => slotFor({ left: mm(3400), top: 5 }, 10, SHEET), /575cm × 575cm/);
});

test('placeInSlot centres the row in the column, padding below the slot top', () => {
    assert.deepEqual(elementBounds(placeInSlot(box(4, 3), { left: 12, top: 20 }, small, 'center')),
        { left: 15, bottom: 16, right: 19, top: 19 });
});

test('placeInSlot can put the row padding in from the column\'s left edge', () => {
    assert.deepEqual(elementBounds(placeInSlot(box(4, 3), { left: 12, top: 20 }, small, 'left')),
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

test('flowRows uses the real sheet by default', () => {
    const [el] = flowRows([{ element: box(mm(1000), mm(500)) }]);
    assertClose(elementBounds(el), {
        left: mm(300), right: mm(1300), top: mm(5750 - 1.5), bottom: mm(5750 - 1.5 - 500)
    }, 1e-6);
});
