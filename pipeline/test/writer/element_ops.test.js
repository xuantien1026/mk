'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makePath, makeSubpath, lineTo, rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup, makeClip, makePlaced } = require('../../src/elements/element');
const { translate, scale } = require('../../src/elements/transform');
const { matrixOps, shapeBody, elementOps } = require('../../src/writer/element_ops');

const line = makePath([makeSubpath([0, 0], [lineTo([1, 0])], false)]);
const stroked = makeShape(line, makePaint({ stroke: [0, 0, 0, 1], strokeWidth: 1 }));
const noName = () => assert.fail('no placed element here');

test('matrixOps leaves the identity out', () => {
    assert.deepEqual(matrixOps([1, 0, 0, 1, 0, 0]), []);
    assert.deepEqual(matrixOps([2, 0, 0, 2, 5, -1]), ['2 0 0 2 5 -1 cm']);
});

test('a shape: colours, then path, then the painting operator', () => {
    assert.deepEqual(elementOps(stroked, noName), ['q', '0 0 0 1 K', '1 w', '0 0 m', '1 0 l', 'S', 'Q']);
});

test('a shape with an empty path draws nothing', () => {
    assert.deepEqual(shapeBody(makeShape(makePath([]), makePaint({ fill: [0, 0, 0, 1] }))), []);
});

test('an element\'s matrix comes right after q', () => {
    assert.deepEqual(elementOps(translate(stroked, 10, 20), noName).slice(0, 2), ['q', '1 0 0 1 10 20 cm']);
});

test('a group nests its children inside its own q ... Q', () => {
    const g = translate(makeGroup([stroked, stroked]), 5, 0);
    const ops = elementOps(g, noName);
    assert.deepEqual(ops.slice(0, 3), ['q', '1 0 0 1 5 0 cm', 'q']);
    assert.equal(ops.filter(o => o === 'q').length, 3);
    assert.equal(ops.at(-1), 'Q');
});

test('a clip group sets the clip path, then draws its children', () => {
    const c = makeClip(rectPath({ left: 0, bottom: 0, right: 2, top: 2 }), [stroked]);
    const ops = elementOps(c, noName);
    assert.deepEqual(ops.slice(0, 8), ['q', '0 0 m', '2 0 l', '2 2 l', '0 2 l', 'h', 'W', 'n']);
    assert.deepEqual(ops.slice(8), [...elementOps(stroked, noName), 'Q']);
});

test('a placed element draws its embedded form', () => {
    const source = { doc: {}, pageIndex: 0 };
    const p = scale(makePlaced(source, 10, 10), 2, 1, [0, 0]);
    assert.deepEqual(elementOps(p, s => (s === source ? 'Fm1' : 'wrong')), ['q', '2 0 0 1 0 0 cm', '/Fm1 Do', 'Q']);
});

test('an unknown kind is an error', () => {
    assert.throws(() => elementOps({ kind: 'text', matrix: [1, 0, 0, 1, 0, 0] }, noName), /Unknown element kind "text"/);
});
