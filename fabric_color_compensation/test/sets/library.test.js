'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { FIRST_SET, makeLibrary, cleanSetName, currentSet, setNames, selectSet, addSet, updateCurrentSet } = require('../../src/sets/library');
const { setColor, colorOf } = require('../../src/sets/color_set');

test('a new library has one empty set, in use', () => {
    assert.deepEqual(currentSet(makeLibrary()), { name: FIRST_SET, entries: {} });
});

test('cleanSetName drops what a Windows file name cannot have', () => {
    assert.equal(cleanSetName('  Thun: lạnh/máy\t1 . '), 'Thun lạnh máy 1');
    assert.equal(cleanSetName('a'.repeat(70)).length, 60);
});

test('addSet adds a set and uses it; selectSet goes back', () => {
    const library = addSet(makeLibrary(), 'Áo 1');
    assert.equal(currentSet(library).name, 'Áo 1');
    assert.deepEqual(setNames(library), ['Áo 1', FIRST_SET]);
    assert.equal(currentSet(selectSet(library, FIRST_SET)).name, FIRST_SET);
});

test('addSet refuses an empty name and one that is taken, whatever its case', () => {
    assert.throws(() => addSet(makeLibrary(), ' ? '), { message: 'Hãy đặt tên bộ màu.' });
    assert.throws(() => addSet(makeLibrary(), FIRST_SET.toUpperCase()), { message: 'Đã có bộ màu tên này.' });
});

test('updateCurrentSet changes only the set in use', () => {
    const library = updateCurrentSet(addSet(makeLibrary(), 'Áo 1'), set => setColor(set, '1-0-0-0', [2, 0, 0, 0], 1));
    assert.deepEqual(colorOf(currentSet(library), '1-0-0-0'), [2, 0, 0, 0]);
    assert.equal(colorOf(currentSet(selectSet(library, FIRST_SET)), '1-0-0-0'), null);
});
