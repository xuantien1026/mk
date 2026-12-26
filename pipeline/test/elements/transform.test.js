'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { scaling } = require('../../src/geometry/matrix');
const { rectPath, makePath, makeSubpath, lineTo } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup, makePlaced } = require('../../src/elements/element');
const { elementBounds } = require('../../src/elements/bounds');
const { transform, translate, scale, mirrorHorizontal, rotate180, moveTo, fitMatrix, fitTo, bakeShape } = require('../../src/elements/transform');

const rect = (l, b, r, t) => makeShape(rectPath({ left: l, bottom: b, right: r, top: t }), makePaint());
// A right triangle with its corner at bottom-left: mirroring moves the corner.
const triangle = () => makeShape(makePath([makeSubpath([0, 0], [lineTo([4, 0]), lineTo([0, 2])], true)]), makePaint());

test('transform stacks a matrix on top of the element\'s own', () => {
    const s = transform(transform(rect(0, 0, 1, 1), scaling(2, 2)), [1, 0, 0, 1, 5, 0]);
    assert.deepEqual(s.matrix, [2, 0, 0, 2, 5, 0]);
});

test('primitives do not change the element they are given', () => {
    const s = rect(0, 0, 1, 1);
    translate(s, 3, 3);
    assert.deepEqual(elementBounds(s), { left: 0, bottom: 0, right: 1, top: 1 });
});

test('translate moves the bounds', () => {
    assert.deepEqual(elementBounds(translate(rect(0, 0, 1, 1), 3, -2)), { left: 3, bottom: -2, right: 4, top: -1 });
});

test('scale defaults to the element\'s centre', () => {
    assert.deepEqual(elementBounds(scale(rect(0, 0, 2, 2), 2, 3)), { left: -1, bottom: -2, right: 3, top: 4 });
});

test('scale about a given origin', () => {
    assert.deepEqual(elementBounds(scale(rect(1, 1, 2, 2), 2, 2, [0, 0])), { left: 2, bottom: 2, right: 4, top: 4 });
});

test('mirrorHorizontal keeps the bounds and flips the content', () => {
    const t = mirrorHorizontal(triangle());
    assert.deepEqual(elementBounds(t), { left: 0, bottom: 0, right: 4, top: 2 });
    // the right angle was at x = 0; it is now at x = 4
    assert.deepEqual(t.matrix, [-1, 0, 0, 1, 4, 0]);
});

test('rotate180 keeps the bounds and turns the content half a turn', () => {
    const t = rotate180(translate(triangle(), 1, 0));
    assert.deepEqual(elementBounds(t), { left: 1, bottom: 0, right: 5, top: 2 });
    // the right angle was at the bottom-left (1, 0); it is now at the top-right (5, 2)
    assert.deepEqual(t.matrix, [-1, 0, 0, -1, 5, 2]);   // on top of the translation by 1
});

test('mirroring twice gives back the original placement', () => {
    const t = mirrorHorizontal(mirrorHorizontal(translate(triangle(), 7, 1)));
    assert.deepEqual(t.matrix, [1, 0, 0, 1, 7, 1]);
});

test('primitives work on groups and placed drawings', () => {
    const g = makeGroup([rect(0, 0, 1, 1), makePlaced('p', 2, 2)]);
    assert.deepEqual(elementBounds(moveTo(g, 10, 50)), { left: 10, bottom: 48, right: 12, top: 50 });
});

test('moveTo puts the top-left corner on the given point', () => {
    assert.deepEqual(elementBounds(moveTo(rect(3, 3, 5, 4), 0, 10)), { left: 0, bottom: 9, right: 2, top: 10 });
});

test('fitMatrix is the matrix fitTo applies', () => {
    const box = { left: 10, bottom: 20, right: 30, top: 60 };
    assert.deepEqual(fitTo(rect(0, 0, 10, 10), box).matrix, fitMatrix(rect(0, 0, 10, 10), box));
    assert.deepEqual(fitMatrix(rect(0, 0, 10, 10), box), [2, 0, 0, 4, 10, 20]);
});

test('fitTo stretches the bounds onto the box', () => {
    const box = { left: 100, bottom: 50, right: 130, top: 60 };
    assertClose(elementBounds(fitTo(rect(0, 0, 10, 10), box)), box);
});

test('fitTo keeps a mirrored element mirrored', () => {
    const fitted = fitTo(mirrorHorizontal(triangle()), { left: 0, bottom: 0, right: 8, top: 2 });
    assertClose(fitted.matrix, [-2, 0, 0, 1, 8, 0]);
});

test('fitTo refuses an empty box', () => {
    assert.throws(() => fitTo(rect(0, 0, 1, 1), { left: 0, bottom: 0, right: 0, top: 5 }), /Cannot fit a 1 x 1 element into a 0 x 5 box/);
});

test('fitTo refuses a flat element', () => {
    assert.throws(() => fitTo(rect(0, 0, 0, 1), { left: 0, bottom: 0, right: 1, top: 1 }), /Cannot fit a 0 x 1 element/);
});

test('bakeShape moves the matrix into the path: same bounds, identity matrix', () => {
    const s = translate(scale(rect(0, 0, 1, 1), 20, 20, [0, 0]), 5, 5);
    const baked = bakeShape(s);
    assert.deepEqual(baked.matrix, [1, 0, 0, 1, 0, 0]);
    assert.deepEqual(elementBounds(baked), elementBounds(s));
    assert.equal(baked.paint, s.paint);
});

test('bakeShape only bakes shapes', () => {
    assert.throws(() => bakeShape(makeGroup([])), /Only shapes can be baked, not "group"/);
});
