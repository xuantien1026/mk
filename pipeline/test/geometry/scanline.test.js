'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makePath, makeSubpath, lineTo, rectPath, flattenPath } = require('../../src/geometry/path');
const { intervalsAtY, intervalContaining, roomAround, bottomCenterX } = require('../../src/geometry/scanline');

// A "U" shape: two 2-wide columns (x 0..2 and 8..10) joined by a base (y 0..2).
const U = () => flattenPath(makePath([makeSubpath([0, 0], [
    lineTo([10, 0]), lineTo([10, 10]), lineTo([8, 10]), lineTo([8, 2]),
    lineTo([2, 2]), lineTo([2, 10]), lineTo([0, 10])
], true)]), 1);

test('intervalsAtY finds one interval across the base', () => {
    assert.deepEqual(intervalsAtY(U(), 1), [[0, 10]]);
});

test('intervalsAtY finds the two columns above the base', () => {
    assert.deepEqual(intervalsAtY(U(), 5), [[0, 2], [8, 10]]);
});

test('intervalsAtY is empty outside the shape', () => {
    assert.deepEqual(intervalsAtY(U(), 11), []);
});

test('intervalsAtY interpolates along slanted edges', () => {
    const tri = flattenPath(makePath([makeSubpath([0, 0], [lineTo([4, 0]), lineTo([2, 4])], true)]), 1);
    assert.deepEqual(intervalsAtY(tri, 2), [[1, 3]]);
});

test('intervalContaining picks the interval around x, if any', () => {
    assert.deepEqual(intervalContaining(U(), 9, 5), [8, 10]);
    assert.equal(intervalContaining(U(), 5, 5), undefined);
});

test('roomAround is the narrowest interval over the band', () => {
    assert.deepEqual(roomAround(U(), 1, 1, 5, 4), { left: 0, right: 2 });
});

test('roomAround is null when x leaves the shape inside the band', () => {
    assert.equal(roomAround(U(), 5, 1, 5, 4), null);
});

test('bottomCenterX is the middle of the points on the bottom edge', () => {
    const pieces = flattenPath(rectPath({ left: 2, bottom: 0, right: 6, top: 3 }), 4);
    assert.equal(bottomCenterX(pieces, 0, 0.1), 4);
});

test('bottomCenterX is null when nothing is near the bottom line', () => {
    assert.equal(bottomCenterX(U(), -5, 1), null);
});
