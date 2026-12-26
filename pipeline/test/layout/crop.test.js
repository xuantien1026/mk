'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup } = require('../../src/elements/element');
const { VIEWER_PAGE_LIMIT, LARGE_PAGE_USER_UNIT, usedBox, exceedsViewerLimit, userUnitFor } = require('../../src/layout/crop');

const rect = (l, b, r, t) => makeShape(rectPath({ left: l, bottom: b, right: r, top: t }), makePaint());

test('usedBox is the union of the elements, grown by the margin', () => {
    assert.deepEqual(usedBox([rect(0, 0, 1, 1), rect(5, 2, 6, 8)], 2), { left: -2, bottom: -2, right: 8, top: 10 });
});

test('usedBox has no margin by default and skips empty groups', () => {
    assert.deepEqual(usedBox([rect(0, 0, 1, 1), makeGroup([])]), { left: 0, bottom: 0, right: 1, top: 1 });
});

test('usedBox of nothing is an error', () => {
    assert.throws(() => usedBox([makeGroup([])]), /Nothing to crop to/);
});

test('the viewer limit is 200 inches', () => {
    assert.equal(VIEWER_PAGE_LIMIT, 14400);
});

test('exceedsViewerLimit checks each side against the limit', () => {
    assert.equal(exceedsViewerLimit({ left: 0, bottom: 0, right: 14400, top: 14400 }), false);
    assert.equal(exceedsViewerLimit({ left: 0, bottom: 0, right: 14401, top: 1 }), true);
    assert.equal(exceedsViewerLimit({ left: 0, bottom: 0, right: 1, top: 14401 }), true);
    assert.equal(exceedsViewerLimit({ left: 0, bottom: 0, right: 11, top: 1 }, 10), true);
});

test('userUnitFor is 1 for pages within the limit and Illustrator\'s 10 beyond it', () => {
    assert.equal(LARGE_PAGE_USER_UNIT, 10);
    assert.equal(userUnitFor({ left: 0, bottom: 0, right: 14400, top: 14400 }), 1);
    assert.equal(userUnitFor({ left: 0, bottom: 0, right: 100, top: 16300 }), 10);
});
