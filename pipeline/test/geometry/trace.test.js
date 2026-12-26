'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makePath, makeSubpath, lineTo, curveTo, rectPath } = require('../../src/geometry/path');
const { chordCount, segmentPoints, traceSubpath, tracePath } = require('../../src/geometry/trace');

const arc = curveTo([0, 4], [4, 4], [4, 0]);   // control polygon 4 + 4 + 4 = 12 long

test('chordCount: the control polygon over step, rounded up, at least 1', () => {
    assert.equal(chordCount([0, 0], arc, 5), 3);
    assert.equal(chordCount([0, 0], arc, 12), 1);
    assert.equal(chordCount([0, 0], curveTo([0, 0], [0, 0], [0, 0]), 1), 1);
});

test('segmentPoints: a straight segment gives its end; a curve its chord ends, through the curve', () => {
    assert.deepEqual(segmentPoints([0, 0], lineTo([3, 4]), 1), [[3, 4]]);
    const pts = segmentPoints([0, 0], arc, 6);
    assert.deepEqual(pts, [[2, 3], [4, 0]]);   // the arc's midpoint, then its end
});

test('traceSubpath keeps the corners of straight edges and drops a last point back on the start', () => {
    assert.deepEqual(traceSubpath(rectPath({ left: 0, bottom: 0, right: 2, top: 1 }).subpaths[0], 1),
        [[0, 0], [2, 0], [2, 1], [0, 1]]);
    const explicit = makeSubpath([0, 0], [lineTo([1, 0]), lineTo([1, 1]), lineTo([0, 0])], true);
    assert.deepEqual(traceSubpath(explicit, 1), [[0, 0], [1, 0], [1, 1]]);
    assert.deepEqual(traceSubpath(makeSubpath([5, 5], [], true), 1), [[5, 5]]);
});

test('tracePath: one ring per subpath, curves cut into short chords', () => {
    const p = makePath([makeSubpath([0, 0], [arc], false), makeSubpath([9, 9], [lineTo([10, 9])], true)]);
    const rings = tracePath(p, 1);
    assert.equal(rings.length, 2);
    assert.equal(rings[0].length, 1 + 12);
    assert.deepEqual(rings[1], [[9, 9], [10, 9]]);
});
