'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { translation, scaling } = require('../../src/geometry/matrix');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup, makeClip, makePlaced } = require('../../src/elements/element');
const { elementBounds } = require('../../src/elements/bounds');

const rect = (l, b, r, t) => makeShape(rectPath({ left: l, bottom: b, right: r, top: t }), makePaint());

test('a shape is as big as its path', () => {
    assert.deepEqual(elementBounds(rect(1, 2, 3, 4)), { left: 1, bottom: 2, right: 3, top: 4 });
});

test('a shape\'s matrix is applied', () => {
    const s = { ...rect(0, 0, 1, 1), matrix: scaling(2, 3) };
    assert.deepEqual(elementBounds(s), { left: 0, bottom: 0, right: 2, top: 3 });
});

test('an outer matrix is applied after the element\'s own', () => {
    const s = { ...rect(0, 0, 1, 1), matrix: scaling(2, 2) };
    assert.deepEqual(elementBounds(s, translation(10, 0)), { left: 10, bottom: 0, right: 12, top: 2 });
});

test('a group spans its children, through the group\'s matrix', () => {
    const g = { ...makeGroup([rect(0, 0, 1, 1), rect(2, 2, 3, 5)]), matrix: translation(1, 1) };
    assert.deepEqual(elementBounds(g), { left: 1, bottom: 1, right: 4, top: 6 });
});

test('an empty group has no bounds', () => {
    assert.equal(elementBounds(makeGroup([])), null);
});

test('a clip group is as big as its mask, whatever it contains', () => {
    const c = makeClip(rectPath({ left: 0, bottom: 0, right: 2, top: 2 }), [rect(-10, -10, 10, 10)]);
    assert.deepEqual(elementBounds(c), { left: 0, bottom: 0, right: 2, top: 2 });
});

test('a placed drawing covers (0,0)-(width,height) under its matrix', () => {
    const p = { ...makePlaced('page', 10, 20), matrix: [-1, 0, 0, 1, 5, 0] };
    assert.deepEqual(elementBounds(p), { left: -5, bottom: 0, right: 5, top: 20 });
});

test('an unknown kind is an error', () => {
    assert.throws(() => elementBounds({ kind: 'text', matrix: [1, 0, 0, 1, 0, 0] }), /Unknown element kind "text"/);
});
