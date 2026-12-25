'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { translation, scaling, compose } = require('../../src/geometry/matrix');
const {
    makePath, makeSubpath, lineTo, curveTo, isCurve, rectPath,
    transformPath, segmentsWithStart, pathBounds, flattenPath
} = require('../../src/geometry/path');

const unitSquare = () => rectPath({ left: 0, bottom: 0, right: 1, top: 1 });
const arch = () => makePath([makeSubpath([0, 0], [curveTo([0, 4], [4, 4], [4, 0])], false)]);

test('lineTo and curveTo build the two segment kinds', () => {
    assert.equal(isCurve(lineTo([1, 2])), false);
    assert.equal(isCurve(curveTo([0, 1], [1, 1], [1, 0])), true);
});

test('rectPath is a closed rectangle over the box', () => {
    const p = rectPath({ left: 1, bottom: 2, right: 4, top: 6 });
    assert.equal(p.subpaths.length, 1);
    assert.equal(p.subpaths[0].closed, true);
    assert.deepEqual(p.subpaths[0].start, [1, 2]);
    assert.deepEqual(p.subpaths[0].segments.map(s => s.to), [[4, 2], [4, 6], [1, 6]]);
});

test('segmentsWithStart pairs each segment with where it starts', () => {
    const sp = makeSubpath([0, 0], [lineTo([1, 0]), lineTo([1, 1])], false);
    assert.deepEqual(segmentsWithStart(sp), [[[0, 0], { to: [1, 0] }], [[1, 0], { to: [1, 1] }]]);
});

test('segmentsWithStart adds the closing line of a closed subpath', () => {
    const pairs = segmentsWithStart(unitSquare().subpaths[0]);
    assert.equal(pairs.length, 4);
    assert.deepEqual(pairs[3], [[0, 1], { to: [0, 0] }]);
});

test('transformPath moves lines and every curve point', () => {
    const p = makePath([makeSubpath([0, 0], [lineTo([1, 0]), curveTo([1, 1], [2, 1], [2, 0])], true)]);
    const q = transformPath(p, compose(translation(10, 0), scaling(2, -1)));
    assert.deepEqual(q, makePath([makeSubpath([10, 0], [lineTo([12, 0]), curveTo([12, -1], [14, -1], [14, 0])], true)]));
});

test('transformPath does not change the original path', () => {
    const p = unitSquare();
    const before = JSON.stringify(p);
    transformPath(p, translation(5, 5));
    assert.equal(JSON.stringify(p), before);
});

test('pathBounds of straight lines', () => {
    assert.deepEqual(pathBounds(rectPath({ left: -1, bottom: 2, right: 3, top: 5 })), { left: -1, bottom: 2, right: 3, top: 5 });
});

test('pathBounds follows the curve, not its control points', () => {
    assertClose(pathBounds(arch()), { left: 0, bottom: 0, right: 4, top: 3 });
});

test('pathBounds spans several subpaths', () => {
    const p = makePath([unitSquare().subpaths[0], makeSubpath([5, 5], [lineTo([6, 7])], false)]);
    assert.deepEqual(pathBounds(p), { left: 0, bottom: 0, right: 6, top: 7 });
});

test('pathBounds of a lone point', () => {
    assert.deepEqual(pathBounds(makePath([makeSubpath([2, 3], [], false)])), { left: 2, bottom: 3, right: 2, top: 3 });
});

test('pathBounds of an empty path is null', () => {
    assert.equal(pathBounds(makePath([])), null);
});

test('flattenPath cuts straight segments into `steps` pieces too, spaced like nhay_size.jsx', () => {
    // nhay_size.jsx samples a straight line as a curve with its handles on the anchors,
    // so the points bunch up at the ends instead of being evenly spaced.
    const p = makePath([makeSubpath([0, 0], [lineTo([4, 0])], false)]);
    assert.deepEqual(flattenPath(p, 4), [[[0, 0], [0.625, 0]], [[0.625, 0], [2, 0]], [[2, 0], [3.375, 0]], [[3.375, 0], [4, 0]]]);
});

test('flattenPath samples curves and joins the pieces end to end', () => {
    const pieces = flattenPath(arch(), 2);
    assert.equal(pieces.length, 2);
    assertClose(pieces, [[[0, 0], [2, 3]], [[2, 3], [4, 0]]]);
});

test('flattenPath includes the closing segment', () => {
    const pieces = flattenPath(unitSquare(), 1);
    assert.equal(pieces.length, 4);
    assert.deepEqual(pieces[3], [[0, 1], [0, 0]]);
});
