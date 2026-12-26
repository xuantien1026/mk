'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { makePath, makeSubpath, lineTo, curveTo } = require('../../src/geometry/path');
const { bezierPoint } = require('../../src/geometry/bezier');
const { asCubic, warpSegment, warpSubpath, warpPath } = require('../../src/geometry/warp_path');

const identity = p => p;
const shift = ([x, y]) => [x + 10, y];
const bend = ([x, y]) => [x, y + x * x / 100];   // not affine

test('asCubic: a line gets handles on itself at thirds', () => {
    assertClose(asCubic([0, 0], lineTo([3, 6])), curveTo([1, 2], [2, 4], [3, 6]));
});

test('asCubic: a curve is kept', () => {
    const c = curveTo([1, 1], [2, 1], [3, 0]);
    assert.equal(asCubic([0, 0], c), c);
});

test('warpSegment: cut into pieces no longer than step, joined end to end', () => {
    const pieces = warpSegment([0, 0], lineTo([10, 0]), identity, 3);
    assert.equal(pieces.length, 4);
    assertClose(pieces.map(p => p.to), [[2.5, 0], [5, 0], [7.5, 0], [10, 0]]);
});

test('warpSegment: an affine map is exact', () => {
    const c = curveTo([0, 4], [4, 4], [4, 0]);
    const [piece] = warpSegment([0, 0], c, shift, 100);
    assertClose(piece, curveTo([10, 4], [14, 4], [14, 0]));
});

test('warpSegment: a bent line follows the mapped line closely (control points mapped: second-order error)', () => {
    const pieces = warpSegment([0, 0], lineTo([100, 0]), bend, 5);
    let from = [0, 0];
    for (const p of pieces) {
        const mid = bezierPoint(from, p.c1, p.c2, p.to, 0.5);
        assertClose(mid[1], mid[0] * mid[0] / 100, 0.025);
        from = p.to;
    }
});

test('warpSubpath: the closing line is warped as a segment and the start mapped', () => {
    const sp = makeSubpath([0, 0], [lineTo([4, 0]), lineTo([4, 4])], true);
    const out = warpSubpath(sp, shift, 100);
    assertClose(out.start, [10, 0]);
    assert.equal(out.segments.length, 3);
    assertClose(out.segments[2].to, [10, 0]);
    assert.equal(out.closed, true);
});

test('warpSubpath: an open subpath gets no closing segment', () => {
    const out = warpSubpath(makeSubpath([0, 0], [lineTo([4, 0])], false), shift, 100);
    assert.equal(out.segments.length, 1);
    assert.equal(out.closed, false);
});

test('warpPath: every subpath', () => {
    const path = makePath([makeSubpath([0, 0], [lineTo([1, 0])], false), makeSubpath([5, 5], [lineTo([6, 5])], false)]);
    const out = warpPath(path, shift, 100);
    assertClose(out.subpaths.map(sp => sp.start), [[10, 0], [15, 5]]);
});
