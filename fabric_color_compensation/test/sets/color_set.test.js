'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
    LOCKED, makeColorSet, entryOf, colorOf, isLocked, updatedByOf, setColor, removeColor, lockColor, unlockColor,
    receiveColor, addPairs, chosenKeys, pairsOf, previousColors
} = require('../../src/sets/color_set');

const KEY = '0-100-100-0';
const A = [5, 100, 90, 0], B = [6, 100, 90, 0], C = [7, 100, 90, 0];
const empty = makeColorSet('Thun lạnh');
const chosen = (...colors) => colors.reduce((set, c, i) => setColor(set, KEY, c, i + 1), empty);

test('a new set has no colours', () => {
    assert.deepEqual([empty.name, chosenKeys(empty), colorOf(empty, KEY), isLocked(empty, KEY)], ['Thun lạnh', [], null, false]);
});

test('setColor chooses a colour and remembers the one before', () => {
    const set = chosen(A, B);
    assert.deepEqual(entryOf(set, KEY), { color: B, time: 2, locked: false, updatedBy: null, history: [{ color: A, time: 1 }] });
    assert.equal(colorOf(empty, KEY), null, 'the old set is unchanged');
});

test('setColor: the same colour again changes nothing', () => {
    const set = chosen(A);
    assert.equal(setColor(set, KEY, [...A], 9), set);
});

test('removeColor keeps the history', () => {
    const set = removeColor(chosen(A), KEY, 5);
    assert.deepEqual([colorOf(set, KEY), chosenKeys(set)], [null, []]);
    assert.deepEqual(previousColors(set, KEY), [{ color: A, time: 1 }]);
    assert.deepEqual(entryOf(setColor(set, KEY, B, 6), KEY).history, [{ color: A, time: 1 }]);
    assert.equal(removeColor(empty, KEY, 1), empty);
});

test('a locked colour cannot be changed, removed or locked again until it is unlocked', () => {
    const set = lockColor(chosen(A), KEY, B, 5);
    assert.deepEqual(entryOf(set, KEY), { color: B, time: 5, locked: true, updatedBy: null, history: [{ color: A, time: 1 }] });
    for (const change of [setColor, lockColor]) assert.throws(() => change(set, KEY, B, 6), { message: LOCKED });
    assert.throws(() => removeColor(set, KEY, 6), { message: LOCKED });
    assert.deepEqual(colorOf(setColor(unlockColor(set, KEY), KEY, C, 7), KEY), C);
});

test('locking the chosen colour adds no history', () => {
    assert.deepEqual(entryOf(lockColor(chosen(A), KEY, A, 5), KEY).history, []);
});

test('only the last 5 colours are remembered', () => {
    const colors = [1, 2, 3, 4, 5, 6, 7].map(n => [n, 0, 0, 0]);
    assert.deepEqual(entryOf(chosen(...colors), KEY).history.map(h => h.time), [6, 5, 4, 3, 2]);
});

test('previousColors: up to 3 different ones, without the current', () => {
    assert.deepEqual(previousColors(chosen(A, B, A, B, C, A), KEY).map(h => h.color), [C, B]);
    assert.equal(previousColors(chosen([1, 0, 0, 0], [2, 0, 0, 0], [3, 0, 0, 0], [4, 0, 0, 0], [5, 0, 0, 0]), KEY).length, 3);
});

test('addPairs adds colours, and keeps and counts the locked ones; pairsOf reads them back', () => {
    const locked = lockColor(empty, KEY, A, 1);
    const { set, kept } = addPairs(locked, [[[0, 100, 100, 0], B], [[50, 0, 0, 0], C]], 2);
    assert.equal(kept, 1);
    assert.deepEqual(pairsOf(set), [[[0, 100, 100, 0], A], [[50, 0, 0, 0], C]]);
});

test('a new entry has no updatedBy', () => {
    assert.equal(updatedByOf(empty, KEY), null);
});

test('receiveColor applies a colour from the shared profile, with who set it', () => {
    const set = receiveColor(empty, KEY, A, false, 'Lan', 1);
    assert.deepEqual(entryOf(set, KEY), { color: A, time: 1, locked: false, updatedBy: 'Lan', history: [] });
});

test('receiveColor can lock an entry, unlike a local edit', () => {
    const set = receiveColor(empty, KEY, A, true, 'Lan', 1);
    assert.deepEqual([colorOf(set, KEY), isLocked(set, KEY)], [A, true]);
});

test('receiveColor never overwrites a locally locked entry', () => {
    const set = lockColor(chosen(A), KEY, A, 1);
    assert.equal(receiveColor(set, KEY, B, false, 'Lan', 2), set);
});

test('a local edit clears updatedBy, even on an entry the shared profile last set', () => {
    const shared = receiveColor(empty, KEY, A, false, 'Lan', 1);
    assert.equal(updatedByOf(setColor(shared, KEY, B, 2), KEY), null);
});
