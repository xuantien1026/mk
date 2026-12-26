'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { IDENTITY, translation, scaling, compose, about, applyToPoint } = require('../../src/geometry/matrix');

test('the identity leaves points where they are', () => {
    assert.deepEqual(applyToPoint(IDENTITY, [3, -4]), [3, -4]);
});

test('the identity cannot be changed by accident', () => {
    assert.ok(Object.isFrozen(IDENTITY));
});

test('a translation moves points', () => {
    assert.deepEqual(applyToPoint(translation(10, -2), [1, 1]), [11, -1]);
});

test('a scaling multiplies coordinates about the origin', () => {
    assert.deepEqual(applyToPoint(scaling(2, -3), [4, 5]), [8, -15]);
});

test('compose applies the inner matrix first, then the outer one', () => {
    const scaleThenMove = compose(translation(10, 0), scaling(2, 2));
    const moveThenScale = compose(scaling(2, 2), translation(10, 0));
    assert.deepEqual(applyToPoint(scaleThenMove, [1, 1]), [12, 2]);
    assert.deepEqual(applyToPoint(moveThenScale, [1, 1]), [22, 2]);
});

test('compose handles rotation and skew terms', () => {
    const rot90 = [0, 1, -1, 0, 0, 0];               // (x, y) -> (-y, x)
    const m = compose(rot90, [1, 0, 2, 1, 0, 0]);     // skew x by y, then rotate
    assert.deepEqual(applyToPoint(m, [1, 1]), [-1, 3]);
});

test('about keeps the origin fixed', () => {
    const m = about(scaling(-1, 1), [5, 0]);
    assert.deepEqual(applyToPoint(m, [5, 7]), [5, 7]);
    assert.deepEqual(applyToPoint(m, [7, 1]), [3, 1]);
});

test('invert undoes a matrix; a flat one cannot be inverted', () => {
    const { invert, compose } = require('../../src/geometry/matrix');
    const m = [2, 1, -1, 3, 5, -7];
    compose(m, invert(m)).forEach((v, i) => assert.ok(Math.abs(v - [1, 0, 0, 1, 0, 0][i]) < 1e-12));
    assert.throws(() => invert([1, 2, 2, 4, 0, 0]), /cannot be inverted/);
});
