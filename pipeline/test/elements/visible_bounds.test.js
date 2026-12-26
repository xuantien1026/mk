'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rectPath } = require('../../src/geometry/path');
const { scaling } = require('../../src/geometry/matrix');
const { makePaint, makeShape, makeGroup, makeClip, makePlaced } = require('../../src/elements/element');
const { transform, translate } = require('../../src/elements/transform');
const { lengthScale, halfStroke, visibleBounds } = require('../../src/elements/visible_bounds');

const square = paint => makeShape(rectPath({ left: 0, bottom: 0, right: 10, top: 10 }), makePaint(paint));
const BLACK = [0, 0, 0, 1];

test('lengthScale is the square root of the area scale', () => {
    assert.equal(lengthScale([2, 0, 0, 8, 5, 5]), 4);
    assert.equal(lengthScale([-1, 0, 0, 1, 0, 0]), 1);
});

test('a stroked shape grows by half its stroke; a filled one does not', () => {
    assert.deepEqual(visibleBounds(square({ stroke: BLACK, strokeWidth: 2 })), { left: -1, bottom: -1, right: 11, top: 11 });
    assert.deepEqual(visibleBounds(square({ fill: BLACK })), { left: 0, bottom: 0, right: 10, top: 10 });
    assert.deepEqual(visibleBounds(square({ stroke: BLACK, strokeWidth: 0 })), { left: 0, bottom: 0, right: 10, top: 10 });
});

test('the stroke scales with the shape\'s own matrix and the matrices above it', () => {
    const s = transform(square({ stroke: BLACK, strokeWidth: 2 }), scaling(2, 2));
    assert.deepEqual(visibleBounds(s), { left: -2, bottom: -2, right: 22, top: 22 });
    assert.deepEqual(visibleBounds(transform(makeGroup([s]), scaling(0.5, 0.5))), { left: -1, bottom: -1, right: 11, top: 11 });
});

test('groups union their children; clips are their mask; placed is its box', () => {
    const g = translate(makeGroup([square({ stroke: BLACK, strokeWidth: 2 }), translate(square({ fill: BLACK }), 20, 0)]), 1, 0);
    assert.deepEqual(visibleBounds(g), { left: 0, bottom: -1, right: 31, top: 11 });
    assert.deepEqual(visibleBounds(makeClip(rectPath({ left: 0, bottom: 0, right: 3, top: 4 }), [square({ stroke: BLACK, strokeWidth: 9 })])),
        { left: 0, bottom: 0, right: 3, top: 4 });
    assert.deepEqual(visibleBounds(makePlaced({}, 5, 6)), { left: 0, bottom: 0, right: 5, top: 6 });
    assert.equal(visibleBounds(makeGroup([])), null);
});

test('halfStroke: half the drawn stroke width, scaled; 0 without a stroke', () => {
    assert.equal(halfStroke(square({ stroke: BLACK, strokeWidth: 2 })), 1);
    assert.equal(halfStroke(square({ stroke: BLACK, strokeWidth: 2 }), scaling(3, 3)), 3);
    assert.equal(halfStroke(square({ fill: BLACK })), 0);
    assert.equal(halfStroke(square({ stroke: BLACK, strokeWidth: 0 })), 0);
});
