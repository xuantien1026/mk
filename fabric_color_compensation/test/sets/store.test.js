'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { NAME, PREVIOUS, DAMAGED, OLD_KEY, CHANGED_ELSEWHERE, parseLibrary, writeLibrary, openStore } = require('../../src/sets/store');
const { makeLibrary, addSet } = require('../../src/sets/library');
const { fakeStorage } = require('../helpers/panel_page');

const A = addSet(makeLibrary(), 'A'), B = addSet(A, 'B');
const open = (files, old = fakeStorage()) => openStore(files, old);

test('the first time there is a new library, in its file at once', () => {
    const files = fakeStorage(), { library, condition } = open(files);
    assert.deepEqual([library, condition], [makeLibrary(), 'fine']);
    assert.deepEqual(files.stored, { [NAME]: writeLibrary(makeLibrary()) });
});

test('a saved library opens as it was, with the one before it kept', () => {
    const files = fakeStorage(), store = open(files);
    store.save(A);
    store.save(B);
    assert.deepEqual([open(files).library, parseLibrary(files.stored[PREVIOUS])], [B, A]);
});

test('colours from the first betas are moved to the file', () => {
    const files = fakeStorage(), old = fakeStorage({ [OLD_KEY]: JSON.stringify({ version: 1, ...A }) });
    assert.deepEqual([open(files, old).library, parseLibrary(files.stored[NAME])], [A, A]);
    open(files, old).save(B);
    assert.deepEqual(open(files, old).library, B, 'only once');
});

test('a damaged or missing file gives the previous library, which is not lost by saving', () => {
    for (const text of ['{broken', '', undefined]) {
        const files = fakeStorage({ [NAME]: text, [PREVIOUS]: writeLibrary(A) }), { library, condition } = open(files);
        assert.deepEqual([library, condition, files.stored[PREVIOUS]], [A, 'recovered', writeLibrary(A)]);
        assert.equal(files.stored[DAMAGED], text);
        assert.equal(open(files).condition, 'fine');
    }
});

test('a damaged file without a previous one is put aside', () => {
    const files = fakeStorage({ [NAME]: '{broken' });
    assert.deepEqual([open(files).condition, files.stored[DAMAGED]], ['lost', '{broken']);
});

test('one panel does not overwrite what another has saved', () => {
    const files = fakeStorage(), one = open(files), two = open(files);
    one.save(A);
    assert.throws(() => two.save(B), { message: CHANGED_ELSEWHERE });
    assert.deepEqual(open(files).library, A);
});

test('parseLibrary refuses anything that is not a whole library', () => {
    const set = { name: 'A', entries: {} };
    for (const data of [null, {}, { version: 2, current: 'A', sets: [set] }, { version: 1, current: 'A', sets: 'A' }, { version: 1, current: 'B', sets: [set] },
        { version: 1, current: 'A', sets: [set, null] }, { version: 1, current: 'A', sets: [{ name: 'A' }] }, { version: 1, current: 'A', sets: [{ name: 'A', entries: null }] }]) {
        assert.equal(parseLibrary(JSON.stringify(data)), null, JSON.stringify(data));
    }
    assert.equal(parseLibrary('{'), null);
});
