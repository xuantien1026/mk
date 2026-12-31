'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../helpers/host_env');
const { illustrator, path, layer, makeDoc } = require('../helpers/fake_doc');

test('requireCmykDocument wants an open CMYK document', () => {
    assert.throws(() => makeHostEnv(illustrator()).requireCmykDocument(), { message: 'Hãy mở file thiết kế trước.' });
    assert.throws(() => makeHostEnv(illustrator(makeDoc([], { colorSpace: 'rgb' }))).requireCmykDocument(), /File là RGB/);
    const doc = makeDoc([]);
    assert.equal(makeHostEnv(illustrator(doc)).requireCmykDocument(), doc);
});

test('itemsToRead: the whole file is every visible layer and sublayer', () => {
    const [a, b, c, hidden] = ['a', 'b', 'c', 'hidden'].map(name => path({ name }));
    const doc = makeDoc([layer([a], { layers: [layer([b])] }), layer([hidden], { visible: false }), layer([c])]);
    const names = Array.from(makeHostEnv(illustrator(doc)).itemsToRead(doc, true, ''), i => i.name);
    assert.deepEqual(names, ['a', 'b', 'c']);
});

test('itemsToRead: the selection, or an error without one', () => {
    const a = path(), env = makeHostEnv();
    assert.deepEqual([...env.itemsToRead(makeDoc([layer([a])], { selected: [a] }), false, 'none')], [a]);
    assert.throws(() => env.itemsToRead(makeDoc([]), false, 'none'), { message: 'none' });
});
