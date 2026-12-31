// The colours found in the design, as the rows the user fills in:
//   { key, cmyk, items, boxes, earlier, edited, done }
// boxes: the new colour as typed. earlier: a fabric colour that is not filled in, because
// the design seems to have been compensated already. edited: the user has touched the row,
// so it is not filled in again. done: the row shows a colour after replacing.
'use strict';

const { cmykKey, parseKey } = require('../../color/cmyk');
const { entryOf, colorOf, isLocked, pairsOf } = require('../../sets/color_set');
const { draftColor } = require('./drafts');
const { isBlank, readBoxes, writeBoxes } = require('./boxes');

// What to fill in for a colour: the locked colour, a newer draft, or the chosen one.
function startColor(set, drafts, key) {
    const { color, time, locked } = entryOf(set, key);
    return !locked && draftColor(drafts, key, set.name, time) || color;
}

// The colours that replacing with this set leads to.
function producedKeys(set) {
    return pairsOf(set).filter(([design, fabric]) => cmykKey(design) !== cmykKey(fabric)).map(([, fabric]) => cmykKey(fabric));
}

function makeRow({ key, items }, start, seemsDone) {
    const isHeld = Boolean(start) && cmykKey(start) !== key && seemsDone;
    return { key, cmyk: parseKey(key), items, boxes: writeBoxes(isHeld ? null : start), earlier: isHeld ? start : null, edited: isHeld, done: false };
}

// scan: what scanColors gives.
function makeRows(scan, set, drafts) {
    const produced = producedKeys(set);
    return scan.colors.map(color => makeRow(color, startColor(set, drafts, color.key), scan.compensated || produced.includes(color.key)));
}

function rowColor(row) {
    return readBoxes(row.boxes);
}

function isRowLocked(row, set) {
    return !row.done && isLocked(set, row.key);
}

function changeRow(rows, index, change) {
    return rows.map((row, i) => (i === index ? { ...row, ...change } : row));
}

function editRow(rows, index, boxes) {
    return changeRow(rows, index, { boxes, edited: true });
}

function isChanged(row) {
    const color = rowColor(row);
    return color !== null && cmykKey(color) !== row.key;
}

// What to replace: [{ from, to }].
function rowChanges(rows) {
    return rows.filter(isChanged).map(row => ({ from: row.cmyk, to: rowColor(row) }));
}

function isSaved(row, set) {
    const chosen = colorOf(set, row.key), color = rowColor(row);
    return Boolean(chosen && color) && cmykKey(chosen) === cmykKey(color);
}

// The rows whose colour the set does not have yet.
function unsavedRows(rows, set) {
    return rows.filter(row => rowColor(row) && !isRowLocked(row, set) && !isSaved(row, set));
}

function hasUnfinished(rows) {
    return rows.some(row => !isBlank(row.boxes) && !rowColor(row));
}

function rowPairs(rows) {
    return rows.map(row => [row.cmyk, rowColor(row)]);
}

// The rows once the set has changed: those the user has not touched are filled in again. A
// locked colour is shown unless the user chose not to use it here.
function refreshRow(row, set, drafts) {
    const keeps = isRowLocked(row, set) ? row.edited && isBlank(row.boxes) : row.edited;
    return row.done || keeps ? row : { ...row, boxes: writeBoxes(startColor(set, drafts, row.key)) };
}

function refreshRows(rows, set, drafts) {
    return rows.map(row => refreshRow(row, set, drafts));
}

function afterReplacing(key, items, set) {
    const chosen = colorOf(set, key);
    return { key, cmyk: parseKey(key), items, boxes: writeBoxes(null), earlier: chosen && cmykKey(chosen) !== key ? chosen : null, edited: false, done: true };
}

// The rows after replacing: the colours the design has now. It is not scanned again, so
// that one Ctrl+Z brings the old colours back.
function settledRows(rows, set) {
    const items = new Map();
    for (const row of rows) {
        const key = cmykKey(rowColor(row) || row.cmyk);
        items.set(key, (items.get(key) || 0) + row.items);
    }
    return [...items].map(([key, count]) => afterReplacing(key, count, set));
}

module.exports = {
    startColor, makeRows, rowColor, isRowLocked, changeRow, editRow, rowChanges, isSaved, unsavedRows,
    hasUnfinished, rowPairs, refreshRows, settledRows
};
