'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape } = require('../../src/elements/element');
const { visibleBounds } = require('../../src/elements/visible_bounds');
const { translate } = require('../../src/elements/transform');
const { placeOnSheet, sheetName, sheetBox, sheetPages } = require('../../src/sheets/pages');

const spec = { width: 100, height: 200, gap: 2 };
// A 10 × 20 part with a 2 pt stroke, somewhere arbitrary.
const part = () => translate(makeShape(rectPath({ left: 0, bottom: 0, right: 10, top: 20 }), makePaint({ stroke: [0, 0, 0, 1], strokeWidth: 2 })), 500, 500);

test('placeOnSheet puts the visible top-left at (x, y) from the sheet\'s top-left', () => {
    assert.deepEqual(visibleBounds(placeOnSheet(part(), { x: 5, y: 7 }, spec)), { left: 5, bottom: 200 - 7 - 22, right: 17, top: 193 });
});

test('placeOnSheet turns the part half a turn first when rot is 180', () => {
    const tri = makeShape({ subpaths: [{ start: [0, 0], segments: [{ to: [10, 0] }, { to: [0, 5] }], closed: true }] }, makePaint());
    const placed = placeOnSheet(tri, { x: 0, y: 0, rot: 180 }, spec);
    assert.deepEqual(visibleBounds(placed), { left: 0, bottom: 195, right: 10, top: 200 });
    assert.equal(placed.matrix[0], -1);
    assert.equal(placeOnSheet(tri, { x: 0, y: 0, rot: 0 }, spec).matrix[0], 1);
});

test('sheetName zero-pads to at least two digits and to the count\'s width', () => {
    assert.equal(sheetName(3, 9), '03');
    assert.equal(sheetName(3, 120), '003');
    assert.equal(sheetName(120, 120), '120');
});

test('sheetBox: the whole sheet, or trimmed just below the lowest part', () => {
    const placed = [placeOnSheet(part(), { x: 0, y: 0 }, spec), placeOnSheet(part(), { x: 0, y: 50 }, spec)];
    assert.deepEqual(sheetBox(placed, spec, false), { left: 0, bottom: 0, right: 100, top: 200 });
    assert.deepEqual(sheetBox(placed, spec, true), { left: 0, bottom: 200 - 50 - 22, right: 100, top: 200 });
    assert.deepEqual(sheetBox([], spec, true), { left: 0, bottom: 0, right: 100, top: 200 });
});

test('sheetPages: one named page per sheet holding its placed parts', () => {
    const layout = { sheets: 2, placements: [{ sheet: 1, x: 0, y: 0, rot: 0, item: 'a' }, { sheet: 0, x: 3, y: 4, rot: 0, item: 'b' }] };
    const pages = sheetPages(layout, () => part(), { spec, trim: true });
    assert.deepEqual(pages.map(p => [p.name, p.element.name, p.element.children.length]), [['01', '01', 1], ['02', '02', 1]]);
    assert.equal(pages[0].box.bottom, 200 - 4 - 22);
    assert.equal(sheetPages({ sheets: 1, placements: [] }, () => part())[0].box.top, 5000 * 2.83465);
});
