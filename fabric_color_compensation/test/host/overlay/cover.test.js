'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { assertSame } = require('../../helpers/same');
const { cmyk, pattern, readColor } = require('../../helpers/fake_doc');
const { art, piece, tracingEnv } = require('../../helpers/fake_tracing');

const WHITE = cmyk(0, 0, 0, 0), BLACK = cmyk(0, 0, 0, 100);
const NAME = 'BU MAU - PHU TRANG';

function cover(items, traces, options, { wholeFile = true, locked = [] } = {}) {
    const fake = tracingEnv(items, traces, options);
    const leftovers = items.map(item => ({ item, locked: locked.includes(item) }));
    return { ...fake, counts: makeHostEnv(fake.globals).coverLeftovers(fake.doc, leftovers, 60, wholeFile) };
}
const describe = it => [it.typename, it.name, it.blendingMode, it.opacity];

test('a path is covered by a white copy of itself', () => {
    const tiled = art('PathItem', { filled: true, fillColor: pattern(), stroked: true });
    const { layer, counts } = cover([tiled], []);
    assert.deepEqual(layer.pageItems.map(describe), [['PathItem', NAME, 'overlay', 60], ['PathItem', '', undefined, 50]]);
    assertSame([readColor(layer.pageItems[0].fillColor), layer.pageItems[0].stroked, counts], [[0, 0, 0, 0], false, { covered: 1, failed: 0, skipped: 0 }]);
});

test('an image is covered by its traced light and dark parts, merged, just above it', () => {
    const image = art('RasterItem');
    const { layer, doc, commands, counts } = cover([image], [[piece(WHITE)], [piece(BLACK)]]);
    assert.deepEqual(layer.pageItems.map(describe), [['GroupItem', NAME, 'overlay', 60], ['RasterItem', '', undefined, 50]]);
    assert.equal(layer.pageItems[0].pageItems.length, 2);
    assert.deepEqual(commands, ['Live Pathfinder Add', 'expandStyle']);
    assert.deepEqual([doc.layers[1].removed, counts.covered], [true, 1]);
});

test('pieces that do not merge, or fail to, stay a group', () => {
    for (const merge of [() => null, () => [1, 2], () => { throw new Error('no'); }]) {
        const { layer } = cover([art('RasterItem')], [[piece(WHITE)], []], { merge });
        assert.deepEqual(layer.pageItems.map(i => i.name), [NAME, '']);
    }
});

test('one that has no shape fails, its layer goes, and the others are covered', () => {
    const { layer, doc, counts } = cover([art('RasterItem'), art('PathItem')], []);
    assertSame(counts, { covered: 1, failed: 1, skipped: 0 });
    assert.deepEqual([layer.pageItems.length, doc.layers[1].removed], [3, true]);
});

test('in a whole file, locked artwork is skipped; selected, it is not', () => {
    const locked = art('PathItem');
    assertSame(cover([locked], [], {}, { locked: [locked] }).counts, { covered: 0, failed: 0, skipped: 1 });
    const other = art('PathItem');
    assertSame(cover([other], [], {}, { locked: [other], wholeFile: false }).counts, { covered: 1, failed: 0, skipped: 0 });
});
