// Changing the design's rows: typing colours, codes, and the links in a row.
'use strict';

const { colorOf, lockColor, unlockColor } = require('../../sets/color_set');
const { findCells, distinctCells, resolveColor } = require('../../chart/lookup');
const { isBlank, isCode, readBoxes, writeBoxes, completeBoxes } = require('../state/boxes');
const { addDraft, dropDrafts } = require('../state/drafts');
const { rowColor, isRowLocked, changeRow, editRow } = require('../state/design_colors');
const { update, setInUse, changeSet, on } = require('../app');
const { openTab } = require('./tabs');
const { togglePicking } = require('./picking');

const NO_COLOR = Object.freeze(writeBoxes(null));

const rowIndex = element => Number(element.closest('.row').dataset.row);
const rowBoxes = (app, index) => app.page.getElementById('rows').children[index].querySelectorAll('input');

// The preferences with a row's colour as a draft: dropped when the row is blank, and left as
// it is while the colour is incomplete.
function withDraft(app, key, boxes) {
    const { preferences } = app.state, color = readBoxes(boxes);
    if (color) return { ...preferences, drafts: addDraft(preferences.drafts, key, color, setInUse(app).name, app.platform.now()) };
    return isBlank(boxes) ? { ...preferences, drafts: dropDrafts(preferences.drafts, [key]) } : preferences;
}

function typeInRow(app, index, boxes) {
    const { rows } = app.state;
    update(app, { rows: editRow(rows, index, boxes), preferences: withDraft(app, rows[index].key, boxes), pickNote: '' });
}

function setRowColor(app, index, cmyk) {
    if (!isRowLocked(app.state.rows[index], setInUse(app))) typeInRow(app, index, writeBoxes(cmyk));
}

function withBox(boxes, box, text) {
    return boxes.map((old, i) => (i === box ? text : old));
}

function onType(app, { target }) {
    const index = rowIndex(target);
    typeInRow(app, index, withBox(app.state.rows[index].boxes, Number(target.dataset.box), target.value));
}

// Opens the palette to choose a colour for a row.
function chooseInPalette(app, index, search = '') {
    update(app, { wanted: index, selected: null, palette: { ...app.state.palette, search } });
    openTab(app, 'palette');
}

// A code typed in a box fills all four, or opens the palette when several colours have it.
function finishCode(app, index, box, code) {
    const color = resolveColor(code);
    if (color) return setRowColor(app, index, color);
    if (distinctCells(findCells(code)).length < 2) return update(app, {});   // shows the problem
    typeInRow(app, index, withBox(app.state.rows[index].boxes, box, ''));
    return chooseInPalette(app, index, code);
}

// Leaving a row: the inks left empty are 0.
function finishRow(app, index) {
    const { boxes } = app.state.rows[index], color = completeBoxes(boxes);
    if (color && !isBlank(boxes) && !readBoxes(boxes)) setRowColor(app, index, color);
    else update(app, {});
}

function onLeaveBox(app, { target, relatedTarget }) {
    if (target.dataset.box === undefined) return;
    const index = rowIndex(target);
    if (isCode(target.value)) finishCode(app, index, Number(target.dataset.box), target.value.trim());
    else if (!target.closest('.row').contains(relatedTarget)) finishRow(app, index);
}

function onEnterBox(app, { target }) {
    if (target.dataset.box !== undefined) target.select();
}

// Enter goes to the next row.
function onKey(app, event) {
    if (event.key !== 'Enter' || event.target.dataset.box === undefined) return;
    event.preventDefault();
    const next = event.target.closest('.row').nextElementSibling;
    if (next) next.querySelector('input').focus(); else event.target.blur();
}

// Uses the colour that was not filled in because the design seemed to have it already.
function useEarlier(app, index) {
    const { earlier } = app.state.rows[index];
    const rows = changeRow(app.state.rows, index, { earlier: null, done: false, edited: false, boxes: writeBoxes(earlier) });
    update(app, { rows });
    setRowColor(app, index, earlier);
}

// A locked colour: leaves it out of this file, or uses it after all.
function toggleLocked(app, index) {
    const row = app.state.rows[index], wasLeftOut = isBlank(row.boxes);
    const boxes = wasLeftOut ? writeBoxes(colorOf(setInUse(app), row.key)) : NO_COLOR;
    update(app, { rows: editRow(app.state.rows, index, boxes) });
}

function lockRow(app, index) {
    const row = app.state.rows[index], { preferences } = app.state;
    changeSet(app, set => lockColor(set, row.key, rowColor(row), app.platform.now()), {
        rows: changeRow(app.state.rows, index, { edited: false }),
        preferences: { ...preferences, drafts: dropDrafts(preferences.drafts, [row.key]) }
    });
}

function unlockRow(app, index) {
    changeSet(app, set => unlockColor(set, app.state.rows[index].key));
}

const ACTIONS = { palette: chooseInPalette, earlier: useEarlier, skip: toggleLocked, lock: lockRow, unlock: unlockRow };

function onRowClick(app, { target }) {
    const link = target.closest('[data-action]');
    if (link) return ACTIONS[link.dataset.action](app, rowIndex(link));
    return target.closest('.pen') ? togglePicking(app, rowIndex(target), setRowColor) : undefined;
}

// Empties every row; the locked ones are then left out of this file.
function clearRows(app) {
    const { rows, preferences } = app.state;
    update(app, {
        rows: rows.map(row => ({ ...row, boxes: NO_COLOR, edited: true })), pickNote: '',
        preferences: { ...preferences, drafts: dropDrafts(preferences.drafts, rows.map(row => row.key)) }
    });
}

function bindRows(app) {
    on(app, 'rows', 'input', 'design', onType);
    on(app, 'rows', 'focusin', 'design', onEnterBox);
    on(app, 'rows', 'focusout', 'design', onLeaveBox);
    on(app, 'rows', 'keydown', 'design', onKey);
    on(app, 'rows', 'click', 'design', onRowClick);
    on(app, 'clear', 'click', 'design', clearRows);
}

module.exports = { rowBoxes, setRowColor, bindRows };
