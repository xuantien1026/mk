// What the controllers share: the panel's state, and running what the user asks for.
//
// platform is what is outside the page: { cep, files, storage, now, wait, reload }. The colour
// sets are kept in files, and what can be lost in storage (localStorage).
'use strict';

const { currentSet, updateCurrentSet } = require('../sets/library');
const { openStore } = require('../sets/store');
const { callHost } = require('./bridge');
const { syncSet } = require('./net');
const { loadPreferences, savePreferences } = require('./state/preferences');
const { refreshRows } = require('./state/design_colors');

const CONDITIONS = Object.freeze({
    fine: '',
    recovered: 'File bộ màu bị hỏng hoặc mất nên app dùng bản lưu ngay trước đó. Lần đổi màu cuối có thể bị thiếu.',
    lost: 'Không đọc được các bộ màu đã lưu nên app mở bộ mới. Dữ liệu cũ vẫn được giữ lại trên máy.'
});

// notices: messages by place, shown in the elements with that data-notice.
function firstState({ library, condition }, { files, storage }) {
    return {
        tab: 'design', busy: false, version: '', notices: { sets: CONDITIONS[condition] }, folder: files.folder,
        library, preferences: loadPreferences(storage),
        rows: [], leftovers: 0, picking: null, pickNote: '',               // design tab
        palette: { search: '', family: null }, wanted: null, selected: null, // palette tab; wanted: a row's index
        filter: '', confirming: null, code: null, changingToken: false      // sets tab
    };
}

// render(app) shows the state on the page.
function makeApp(page, platform, render) {
    const store = openStore(platform.files, platform.storage);
    return { page, platform, render, store, state: firstState(store, platform) };
}

// Saving comes first: when it fails, the panel does not show as saved what is not.
function saveChanges({ store, platform }, changes) {
    if (changes.library) store.save(changes.library);
    if (changes.preferences) savePreferences(platform.storage, changes.preferences);
}

function update(app, changes) {
    saveChanges(app, changes);
    app.state = { ...app.state, ...changes };
    app.render(app);
}

function setPreferences(app, changes) {
    update(app, { preferences: { ...app.state.preferences, ...changes } });
}

function setNotice(app, place, message) {
    update(app, { notices: { ...app.state.notices, [place]: message } });
}

function setInUse(app) {
    return currentSet(app.state.library);
}

// Changes the colour sets, and fills the design's rows in again from them.
function setLibrary(app, library, changes = {}) {
    const { rows, preferences } = { ...app.state, ...changes };
    update(app, { ...changes, library, rows: refreshRows(rows, currentSet(library), preferences.drafts), confirming: null, code: null });
}

// change(set) gives the set in use, changed.
function changeSet(app, change, changes) {
    setLibrary(app, updateCurrentSet(app.state.library, change), changes);
}

function call(app, command, ...args) {
    return callHost(app.platform.cep, command, ...args);
}

// Pushes/pulls one named set with the shared colour profile on printop (see panel/net.js).
function sync(app, name, entries) {
    return syncSet(app.platform.fetch, app.state.preferences.apiToken, name, entries);
}

// Runs an action. What it returns, or the error it fails with, is the notice at `place`;
// without either, the notice there stays.
async function attempt(app, place, action) {
    try {
        const message = await action();
        if (message !== undefined) setNotice(app, place, message);
    } catch (e) {
        setNotice(app, place, e.message);
    }
}

// Runs an action during which the user cannot start another.
async function whileBusy(app, action) {
    update(app, { busy: true });
    try {
        return await action();
    } finally {
        update(app, { busy: false });
    }
}

// Runs handler(app, event) for an event on the element with this id.
function on(app, id, type, place, handler) {
    app.page.getElementById(id).addEventListener(type, event => {
        if (app.state.busy) return app.render(app);   // puts back what was typed or ticked
        return attempt(app, place, () => handler(app, event));
    });
}

module.exports = {
    CONDITIONS, makeApp, update, setPreferences, setNotice, setInUse, setLibrary, changeSet, call, sync, attempt,
    whileBusy, on
};
