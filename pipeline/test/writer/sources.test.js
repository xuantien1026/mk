'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup, makeClip, makePlaced } = require('../../src/elements/element');
const { placedSources, groupByDoc } = require('../../src/writer/sources');

const docA = { name: 'A' }, docB = { name: 'B' };

test('placedSources finds placed elements anywhere in the tree', () => {
    const s1 = { doc: docA, pageIndex: 0 }, s2 = { doc: docB, pageIndex: 3 };
    const box = rectPath({ left: 0, bottom: 0, right: 1, top: 1 });
    const tree = makeGroup([
        makeShape(box, makePaint()),
        makeClip(box, [makePlaced(s1, 1, 1)]),
        makeGroup([makePlaced(s2, 1, 1)])
    ]);
    assert.deepEqual(placedSources(tree), [s1, s2]);
});

test('placedSources of a lone shape is empty', () => {
    assert.deepEqual(placedSources(makeShape(rectPath({ left: 0, bottom: 0, right: 1, top: 1 }), makePaint())), []);
});

test('groupByDoc keeps each page of each document once, grouped by document', () => {
    const a0 = { doc: docA, pageIndex: 0 }, a1 = { doc: docA, pageIndex: 1 }, b0 = { doc: docB, pageIndex: 0 };
    assert.deepEqual(groupByDoc([a0, b0, { doc: docA, pageIndex: 0 }, a1]), [
        { doc: docA, sources: [a0, a1] },
        { doc: docB, sources: [b0] }
    ]);
});
