'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { bezierPoint, quadraticRoots, extremaOnAxis, bezierBoundPoints, splitBezier, bezierPiece } = require('../../src/geometry/bezier');

test('bezierPoint is at the ends for t = 0 and t = 1', () => {
    const p = [[0, 0], [1, 2], [3, 2], [4, 0]];
    assert.deepEqual(bezierPoint(...p, 0), [0, 0]);
    assert.deepEqual(bezierPoint(...p, 1), [4, 0]);
});

test('bezierPoint at t = 0.5 of a symmetric arch', () => {
    assertClose(bezierPoint([0, 0], [0, 4], [4, 4], [4, 0], 0.5), [2, 3]);
});

test('quadraticRoots: two roots, in ascending order for a > 0', () => {
    assert.deepEqual(quadraticRoots(1, -3, 2), [1, 2]);
});

test('quadraticRoots: no real roots', () => {
    assert.deepEqual(quadraticRoots(1, 0, 1), []);
});

test('quadraticRoots: falls back to linear when a is zero', () => {
    assert.deepEqual(quadraticRoots(0, 2, -1), [0.5]);
});

test('quadraticRoots: constant equation has no roots', () => {
    assert.deepEqual(quadraticRoots(0, 0, 5), []);
});

test('extremaOnAxis finds the turning point inside (0, 1)', () => {
    assertClose(extremaOnAxis(0, 4, 4, 0), [0.5]);
});

test('extremaOnAxis ignores monotonic curves', () => {
    assert.deepEqual(extremaOnAxis(0, 1, 2, 3), []);
});

test('bezierBoundPoints includes the ends and the peak of an arch', () => {
    const pts = bezierBoundPoints([0, 0], [0, 4], [4, 4], [4, 0]);
    assertClose(pts, [[0, 0], [4, 0], [2, 3]]);
});

test('bezierBoundPoints finds an x overshoot too', () => {
    const pts = bezierBoundPoints([0, 0], [6, 0], [6, 3], [0, 3]);
    assert.equal(pts.length, 3);
    assertClose(pts[2], [4.5, 1.5]);
});

const ARCH = [[0, 0], [0, 4], [4, 4], [4, 0]];

test('splitBezier: both halves meet at the curve point and follow the curve', () => {
    const [left, right] = splitBezier(...ARCH, 0.25);
    const at = bezierPoint(...ARCH, 0.25);
    assertClose(left[3], at);
    assertClose(right[0], at);
    assertClose(bezierPoint(...left, 0.5), bezierPoint(...ARCH, 0.125));
    assertClose(bezierPoint(...right, 0.5), bezierPoint(...ARCH, 0.625));
});

test('bezierPiece: the curve between t0 and t1, reparameterised to 0..1', () => {
    const piece = bezierPiece(...ARCH, 0.2, 0.6);
    assertClose(piece[0], bezierPoint(...ARCH, 0.2));
    assertClose(piece[3], bezierPoint(...ARCH, 0.6));
    assertClose(bezierPoint(...piece, 0.5), bezierPoint(...ARCH, 0.4));
});

test('bezierPiece: the whole curve is itself', () => {
    assertClose(bezierPiece(...ARCH, 0, 1), ARCH);
});
