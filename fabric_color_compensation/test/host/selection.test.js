'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../helpers/host_env');
const { path, layer, makeDoc } = require('../helpers/fake_doc');

const env = makeHostEnv();

test('selectedItems copies the selection, and is empty while text is edited', () => {
    const a = path(), selected = [a];
    const items = env.selectedItems({ selection: selected });
    assert.deepEqual([...items], [a]);
    assert.notEqual(items, selected);
    for (const selection of [null, { typename: 'TextRange', length: 3 }, [{ typename: 'TextRange' }]]) assert.equal(env.selectedItems({ selection }).length, 0);
});

test('restoreSelection selects the items again, or nothing', () => {
    const doc = {}, a = path();
    env.restoreSelection(doc, [a]);
    assert.deepEqual(doc.selection, [a]);
    env.restoreSelection(doc, []);
    assert.equal(doc.selection, null);
    env.restoreSelection({ set selection(_) { throw new Error('gone'); } }, []);
});

test('selectOnly selects one item, unless it is locked', () => {
    const a = path(), b = path(), locked = path({ locked: true });
    const doc = makeDoc([layer([a, b, locked])], { selected: [a, b] });
    assert.equal(env.selectOnly(doc, b), true);
    assert.deepEqual(doc.selection, [b]);
    assert.equal(env.selectOnly(doc, locked), false);
});
