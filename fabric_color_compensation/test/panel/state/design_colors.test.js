'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeColorSet, setColor, lockColor } = require('../../../src/sets/color_set');
const { addDraft } = require('../../../src/panel/state/drafts');
const {
    startColor, makeRows, editRow, rowChanges, unsavedRows, hasUnfinished, rowPairs, refreshRows, settledRows
} = require('../../../src/panel/state/design_colors');

const RED = '0-100-100-0', BLUE = '100-90-0-0', NEW_RED = [0, 86, 56, 0];
const SET = setColor(makeColorSet('A'), RED, NEW_RED, 10);
const LOCKED = lockColor(SET, RED, NEW_RED, 10);
const scan = (keys, compensated = false) => ({ compensated, colors: keys.map((key, i) => ({ key, items: i + 1 })) });
const boxes = rows => rows.map(row => row.boxes.join('-'));

test('startColor: a newer draft goes before the chosen colour, but not before a locked one', () => {
    const drafts = addDraft({}, RED, [1, 1, 1, 1], 'A', 20);
    assert.deepEqual([startColor(SET, {}, RED), startColor(SET, drafts, RED), startColor(LOCKED, drafts, RED), startColor(SET, {}, BLUE)],
        [NEW_RED, [1, 1, 1, 1], NEW_RED, null]);
});

test('makeRows fills in the chosen colours', () => {
    const rows = makeRows(scan([RED, BLUE]), SET, {});
    assert.deepEqual(boxes(rows), ['0-86-56-0', '---']);
    assert.deepEqual([rows[1].cmyk, rows[1].items], [[100, 90, 0, 0], 2]);
});

test('makeRows only offers a colour when the design seems compensated already', () => {
    assert.deepEqual(makeRows(scan([RED], true), SET, {}).map(r => [r.earlier, r.edited, ...r.boxes]), [[NEW_RED, true, '', '', '', '']]);
    const chain = setColor(SET, BLUE, [0, 100, 100, 0], 10);   // red is what blue becomes
    assert.deepEqual(makeRows(scan([RED]), chain, {})[0].earlier, NEW_RED);
});

test('rowChanges leaves out what stays the same or is not filled in', () => {
    const rows = editRow(makeRows(scan([RED, BLUE]), SET, {}), 1, ['100', '90', '0', '0']);
    assert.deepEqual(rowChanges(rows), [{ from: [0, 100, 100, 0], to: NEW_RED }]);
    assert.deepEqual(rowPairs(rows)[1], [[100, 90, 0, 0], [100, 90, 0, 0]]);
});

test('unsavedRows, hasUnfinished', () => {
    const rows = editRow(makeRows(scan([RED, BLUE]), SET, {}), 1, ['1', '2', '3', '4']);
    assert.deepEqual(unsavedRows(rows, SET).map(r => r.key), [BLUE]);
    assert.deepEqual(unsavedRows(editRow(rows, 0, ['9', '9', '9', '9']), LOCKED).map(r => r.key), [BLUE]);
    assert.deepEqual([hasUnfinished(rows), hasUnfinished(editRow(rows, 0, ['1', '', '', '']))], [false, true]);
});

test('refreshRows fills in again what the user has not touched', () => {
    const other = setColor(makeColorSet('B'), RED, [5, 5, 5, 5], 10), rows = makeRows(scan([RED]), SET, {});
    const typed = editRow(rows, 0, ['1', '1', '1', '1']), leftOut = editRow(rows, 0, ['', '', '', '']);
    assert.deepEqual([rows, typed].flatMap(r => boxes(refreshRows(r, other, {}))), ['5-5-5-5', '1-1-1-1']);
    assert.deepEqual([typed, leftOut].flatMap(r => boxes(refreshRows(r, LOCKED, {}))), ['0-86-56-0', '---']);
});

test('settledRows: the colours after replacing, joined, and not filled in again', () => {
    const set = setColor(SET, '0-86-56-0', [7, 7, 7, 7], 10);
    const rows = settledRows(makeRows(scan([RED, '0-86-56-0', BLUE]), SET, {}), set);
    assert.deepEqual(rows.map(r => [r.key, r.items, r.earlier, r.done]), [['0-86-56-0', 3, [7, 7, 7, 7], true], [BLUE, 3, null, true]]);
    assert.deepEqual(boxes(refreshRows(rows, set, {})), ['---', '---']);
});
