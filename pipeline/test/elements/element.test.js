'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { IDENTITY } = require('../../src/geometry/matrix');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup, makeClip, makePlaced, withName } = require('../../src/elements/element');

const box = rectPath({ left: 0, bottom: 0, right: 1, top: 1 });

test('makePaint defaults to no fill, no stroke, nonzero winding', () => {
    assert.deepEqual(makePaint(), { fill: null, stroke: null, strokeWidth: 0, evenOdd: false });
});

test('makePaint keeps what it is given', () => {
    const p = makePaint({ fill: [0, 0, 0, 1], stroke: [1, 0, 0, 0], strokeWidth: 2, evenOdd: true });
    assert.deepEqual(p, { fill: [0, 0, 0, 1], stroke: [1, 0, 0, 0], strokeWidth: 2, evenOdd: true });
});

test('every element starts untransformed', () => {
    const els = [makeShape(box, makePaint()), makeGroup([]), makeClip(box, []), makePlaced('p', 1, 1)];
    for (const el of els) assert.equal(el.matrix, IDENTITY);
});

test('the constructors set their kind and fields', () => {
    const s = makeShape(box, makePaint(), 'outline');
    assert.deepEqual([s.kind, s.name, s.path], ['shape', 'outline', box]);
    const g = makeGroup([s], 'g');
    assert.deepEqual([g.kind, g.name, g.children], ['group', 'g', [s]]);
    const c = makeClip(box, [s], 'c');
    assert.deepEqual([c.kind, c.name, c.mask, c.children], ['clip', 'c', box, [s]]);
    const p = makePlaced({ page: 3 }, 10, 20, 'THAN_SAU');
    assert.deepEqual([p.kind, p.name, p.source, p.width, p.height], ['placed', 'THAN_SAU', { page: 3 }, 10, 20]);
});

test('withName returns a renamed copy', () => {
    const g = makeGroup([], 'old');
    const r = withName(g, 'new');
    assert.equal(r.name, 'new');
    assert.equal(g.name, 'old');
});
