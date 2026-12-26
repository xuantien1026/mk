'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makePath, makeSubpath, lineTo } = require('../../src/geometry/path');
const { subpathEndingAt, simpleGeometry, compoundGeometry, realGeometry } = require('../../src/readers/rap_geometry');

const DICT = '%_/ArtDictionary :';

test('a simple path ending before the dictionary', () => {
    const lines = ['%_0 0 m', '%_10 0 L', '%_f', DICT];
    assert.deepEqual(realGeometry(lines, 3), {
        path: makePath([makeSubpath([0, 0], [lineTo([10, 0])], true)]),
        start: 0
    });
});

test('an upper-case paint operator leaves the path open', () => {
    const geo = realGeometry(['%_0 0 m', '%_10 0 L', '%_S', DICT], 3);
    assert.equal(geo.path.subpaths[0].closed, false);
});

test('no real path when the line before the dictionary is not a paint operator', () => {
    assert.equal(realGeometry(['%_0 0 m', '%_;', DICT], 2), null);
});

test('no real path when the segments do not reach an m line', () => {
    assert.equal(simpleGeometry(['%_X', '%_10 0 L', '%_f'], 2), null);
});

test('subpathEndingAt gives the subpath and where it starts', () => {
    const found = subpathEndingAt(['junk', '%_1 1 m', '%_2 2 L', '%_n'], 3);
    assert.equal(found.start, 1);
    assert.deepEqual(found.subpath.start, [1, 1]);
});

test('a compound path collects every subpath, in order, skipping other lines', () => {
    const lines = ['%_*u', '%_0 0 m', '%_1 0 L', '%_f', '%_1 XR', '%_5 5 m', '%_6 5 L', '%_F', '%_*U', DICT];
    const geo = realGeometry(lines, 9);
    assert.equal(geo.start, 0);
    assert.deepEqual(geo.path.subpaths.map(s => [s.start, s.closed]), [[[0, 0], true], [[5, 5], false]]);
});

test('an empty compound path is no geometry', () => {
    assert.equal(compoundGeometry(['%_*u', '%_*U'], 1), null);
});

test('a compound path without its opening line runs to the top of the text', () => {
    const geo = compoundGeometry(['%_0 0 m', '%_1 0 L', '%_f', '%_*U'], 3);
    assert.equal(geo.start, -1);
    assert.equal(geo.path.subpaths.length, 1);
});
