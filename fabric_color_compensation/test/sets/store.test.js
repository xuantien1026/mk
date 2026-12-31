'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { KEY, DAMAGED_KEY, parseLibrary, loadLibrary, saveLibrary } = require('../../src/sets/store');
const { makeLibrary, addSet } = require('../../src/sets/library');

function fakeStorage(items = {}) {
    return { items, getItem: k => items[k] ?? null, setItem: (k, v) => { items[k] = String(v); } };
}

test('the first time there is a new library', () => {
    assert.deepEqual(loadLibrary(fakeStorage()), { library: makeLibrary(), damaged: false });
});

test('a saved library loads as it was', () => {
    const storage = fakeStorage(), library = addSet(makeLibrary(), 'Thun lạnh');
    saveLibrary(storage, library);
    assert.deepEqual(loadLibrary(storage), { library, damaged: false });
});

test('parseLibrary refuses anything that is not a whole library', () => {
    const set = { name: 'A', entries: {} };
    for (const data of [null, {}, { version: 2, current: 'A', sets: [set] }, { version: 1, current: 'A', sets: 'A' }, { version: 1, current: 'B', sets: [set] },
        { version: 1, current: 'A', sets: [set, null] }, { version: 1, current: 'A', sets: [{ name: 'A' }] }, { version: 1, current: 'A', sets: [{ name: 'A', entries: null }] }]) {
        assert.equal(parseLibrary(JSON.stringify(data)), null, JSON.stringify(data));
    }
    assert.equal(parseLibrary('{'), null);
});

test('data that cannot be read is put aside, not lost', () => {
    const storage = fakeStorage({ [KEY]: '{broken' });
    assert.deepEqual(loadLibrary(storage), { library: makeLibrary(), damaged: true });
    assert.equal(storage.items[DAMAGED_KEY], '{broken');
});
