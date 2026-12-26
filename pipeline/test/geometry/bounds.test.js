'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { boundsOfPoints, unionBounds, width, height, center, contains, expandBounds } = require('../../src/geometry/bounds');

test('boundsOfPoints spans every point', () => {
    assert.deepEqual(boundsOfPoints([[1, 5], [-2, 3], [4, -1]]), { left: -2, bottom: -1, right: 4, top: 5 });
});

test('boundsOfPoints of nothing is null', () => {
    assert.equal(boundsOfPoints([]), null);
});

test('boundsOfPoints copes with very many points', () => {
    const pts = Array.from({ length: 300000 }, (_, i) => [i, 1 - i]);
    assert.deepEqual(boundsOfPoints(pts), { left: 0, bottom: -299998, right: 299999, top: 1 });
});

test('unionBounds spans every box and skips empty ones', () => {
    const a = { left: 0, bottom: 0, right: 1, top: 1 };
    const b = { left: -1, bottom: 2, right: 0.5, top: 3 };
    assert.deepEqual(unionBounds([a, null, b]), { left: -1, bottom: 0, right: 1, top: 3 });
});

test('unionBounds of nothing (or only empties) is null', () => {
    assert.equal(unionBounds([]), null);
    assert.equal(unionBounds([null, null]), null);
});

test('width, height and center of a box', () => {
    const b = { left: 2, bottom: 1, right: 6, top: 4 };
    assert.equal(width(b), 4);
    assert.equal(height(b), 3);
    assert.deepEqual(center(b), [4, 2.5]);
});

test('contains: inside, touching, and outside', () => {
    const outer = { left: 0, bottom: 0, right: 10, top: 10 };
    assert.equal(contains(outer, { left: 1, bottom: 1, right: 9, top: 9 }), true);
    assert.equal(contains(outer, outer), true);
    assert.equal(contains(outer, { left: -1, bottom: 1, right: 9, top: 9 }), false);
    assert.equal(contains(outer, { left: 1, bottom: 1, right: 11, top: 9 }), false);
    assert.equal(contains(outer, { left: 1, bottom: -1, right: 9, top: 9 }), false);
    assert.equal(contains(outer, { left: 1, bottom: 1, right: 9, top: 11 }), false);
});

test('contains allows a tolerance', () => {
    const outer = { left: 0, bottom: 0, right: 10, top: 10 };
    assert.equal(contains(outer, { left: -0.005, bottom: 0, right: 10.005, top: 10 }, 0.01), true);
});

test('expandBounds grows or shrinks every side', () => {
    const b = { left: 0, bottom: 0, right: 10, top: 10 };
    assert.deepEqual(expandBounds(b, 2), { left: -2, bottom: -2, right: 12, top: 12 });
    assert.deepEqual(expandBounds(b, -1), { left: 1, bottom: 1, right: 9, top: 9 });
});
