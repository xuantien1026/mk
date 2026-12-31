// The design tab: scanning, replacing and saving colours.
'use strict';

const { addPairs } = require('../../sets/color_set');
const { updateCurrentSet } = require('../../sets/library');
const { makeRows, rowChanges, unsavedRows, rowPairs, settledRows } = require('../state/design_colors');
const { dropDrafts } = require('../state/drafts');
const { parseOpacity } = require('../state/preferences');
const { scanMessage, replaceMessage } = require('../messages');
const { update, setPreferences, setNotice, setInUse, changeSet, call, whileBusy, on } = require('../app');
const { scrollToTop, openTab } = require('./tabs');
const { rowBoxes, bindRows } = require('./rows');
const { endPicking } = require('./picking');

const AFTER_REPLACING = 'Đây là màu sau khi bù. Nếu Ctrl+Z, hãy quét chọn lại toàn bộ thiết kế rồi bấm quét màu, vì Illustrator có thể bỏ sót vài hình khỏi vùng chọn.';

function withoutDrafts(preferences, rows) {
    return { ...preferences, drafts: dropDrafts(preferences.drafts, rows.map(row => row.key)) };
}

async function scan(app) {
    await endPicking(app);
    update(app, { rows: [], leftovers: 0, pickNote: '' });
    setNotice(app, 'design', '');
    const found = await whileBusy(app, () => call(app, 'scanColors', false));
    update(app, { rows: makeRows(found, setInUse(app), app.state.preferences.drafts), leftovers: found.leftovers });
    if (app.state.rows.length) rowBoxes(app, 0)[0].focus();
    return scanMessage(found);
}

// The library with the colours of these rows in the set in use.
function withSavedRows(app, rows) {
    return updateCurrentSet(app.state.library, set => addPairs(set, rowPairs(rows), app.platform.now()).set);
}

// Saves the new colours if the user wants that. What to tell about it: the design is changed
// already, so failing to save must not hide that.
function saveReplaced(app, changed) {
    if (!app.state.preferences.saveOnReplace || !changed.length) return '';
    try {
        update(app, { library: withSavedRows(app, changed) });
        return ' Đã lưu màu.';
    } catch (e) {
        return ` CHƯA lưu màu vào bộ: ${e.message}`;
    }
}

// Shows the colours the design has now.
function showReplaced(app, rows, changed) {
    const { preferences, leftovers } = app.state;
    update(app, {
        preferences: withoutDrafts(preferences, changed), rows: settledRows(rows, setInUse(app)),
        leftovers: preferences.overlay ? 0 : leftovers
    });
    setNotice(app, 'scan', AFTER_REPLACING);
}

async function replace(app, wholeFile) {
    const { rows, preferences } = app.state, changed = rows.filter(row => rowChanges([row]).length);
    const overlayOpacity = preferences.overlay ? preferences.opacity : 0;
    setNotice(app, 'design', 'Đang đổi màu…');
    scrollToTop(app.page);
    const result = await whileBusy(app, () => call(app, 'replaceColors', rowChanges(rows), { wholeFile, mark: false, overlayOpacity }));
    const saved = saveReplaced(app, changed);
    showReplaced(app, rows, changed);
    return replaceMessage(result, overlayOpacity) + saved;
}

// Saves the chosen colours, without changing the design.
function save(app) {
    const { rows, preferences } = app.state, set = setInUse(app), unsaved = unsavedRows(rows, set);
    changeSet(app, old => addPairs(old, rowPairs(unsaved), app.platform.now()).set, {
        rows: rows.map(row => (unsaved.includes(row) ? { ...row, edited: false } : row)), preferences: withoutDrafts(preferences, unsaved)
    });
    scrollToTop(app.page);
    return `Đã lưu ${unsaved.length} màu vào bộ ${set.name}. File thiết kế chưa đổi.`;
}

function bindOptions(app) {
    on(app, 'overlay', 'change', 'design', (_, { target }) => setPreferences(app, { overlay: target.checked }));
    on(app, 'save-on-replace', 'change', 'design', (_, { target }) => setPreferences(app, { saveOnReplace: target.checked }));
    on(app, 'opacity', 'change', 'design', (_, { target }) => {
        setPreferences(app, { opacity: parseOpacity(target.value) });
        target.value = app.state.preferences.opacity;
    });
}

function bindDesign(app) {
    bindRows(app);
    bindOptions(app);
    on(app, 'set-bar', 'click', 'design', (_, { target }) => { if (target.closest('[data-action]')) openTab(app, 'sets'); });
    on(app, 'scan', 'click', 'scan', scan);
    on(app, 'save', 'click', 'design', save);
    on(app, 'replace-file', 'click', 'design', () => replace(app, true));
    on(app, 'replace-selection', 'click', 'design', () => replace(app, false));
}

module.exports = { bindDesign };
