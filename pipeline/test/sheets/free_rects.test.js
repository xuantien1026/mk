'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { FIT_TOLERANCE, rectInside, overlaps, piecesAround, dropContained, occupy, topLeftSpot } = require('../../src/sheets/free_rects');

const r = (x, y, w, h) => ({ x, y, w, h });

test('rectInside: edges may touch', () => {
    assert.equal(rectInside(r(0, 0, 5, 5), r(0, 0, 5, 5)), true);
    assert.equal(rectInside(r(1, 1, 5, 5), r(0, 0, 5, 5)), false);
});

test('overlaps: touching edges do not overlap', () => {
    assert.equal(overlaps(r(0, 0, 5, 5), r(4, 4, 5, 5)), true);
    assert.equal(overlaps(r(0, 0, 5, 5), r(5, 0, 5, 5)), false);
    assert.equal(overlaps(r(0, 0, 5, 5), r(0, 5, 5, 5)), false);
});

test('piecesAround: the free space left, right, above and below the used rect', () => {
    assert.deepEqual(piecesAround(r(0, 0, 10, 10), r(2, 3, 4, 5)), [r(0, 0, 2, 10), r(6, 0, 4, 10), r(0, 0, 10, 3), r(0, 8, 10, 2)]);
    assert.deepEqual(piecesAround(r(0, 0, 10, 10), r(0, 0, 10, 10)), []);
});

test('dropContained drops rects inside others, keeping the first of two equal ones', () => {
    assert.deepEqual(dropContained([r(0, 0, 2, 2), r(0, 0, 5, 5), r(0, 0, 5, 5), r(6, 0, 1, 1)]), [r(0, 0, 5, 5), r(6, 0, 1, 1)]);
});

test('occupy splits only the free rects the used rect overlaps', () => {
    assert.deepEqual(occupy([r(0, 0, 10, 10), r(20, 0, 5, 5)], r(0, 0, 4, 10)), [r(4, 0, 6, 10), r(20, 0, 5, 5)]);
});

test('topLeftSpot: the topmost, then leftmost, rect that holds the part', () => {
    const free = [r(5, 0, 2, 2), r(0, 3, 9, 9), r(1, 0, 3, 3), r(0, 3, 9, 9)];
    assert.deepEqual(topLeftSpot(free, 2, 2), r(1, 0, 3, 3));
    assert.deepEqual(topLeftSpot(free, 5, 5), r(0, 3, 9, 9));
    assert.equal(topLeftSpot(free, 10, 1), null);
    assert.deepEqual(topLeftSpot([r(0, 0, 3, 3)], 3 + FIT_TOLERANCE, 3), r(0, 0, 3, 3));
});
