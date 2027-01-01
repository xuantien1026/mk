// The sets tab: the sets and their colours, backups, and compensating a whole file.
'use strict';

const { parseKey } = require('../../color/cmyk');
const { replacementsFor } = require('../../compensation/compensate');
const { colorOf, setColor, removeColor, lockColor, unlockColor, addPairs, pairsOf } = require('../../sets/color_set');
const { selectSet, addSet, renameSet, removeSet, updateCurrentSet } = require('../../sets/library');
const { setFileName, writeSetFile, readSetFile } = require('../../sets/set_file');
const { syncPayload, applySyncResult } = require('../../sets/shared_sync');
const { renameDraftSet } = require('../state/drafts');
const { replaceMessage } = require('../messages');
const { WHOLE_SET, TOKEN } = require('../screens/sets_screen');
const { update, setPreferences, setNotice, setInUse, setLibrary, changeSet, call, sync, whileBusy, on } = require('../app');

const ALREADY_DONE = 'File này đã bù màu rồi, bù lần nữa sẽ sai màu. Hãy bấm Ctrl+Z về màu gốc hoặc mở file gốc.';

function nameBox(app) {
    return app.page.getElementById('set-name');
}

function createSet(app, event) {
    event.preventDefault();
    setLibrary(app, addSet(app.state.library, nameBox(app).value));
    nameBox(app).value = '';
    return `Đã tạo bộ ${setInUse(app).name}.`;
}

function renameCurrentSet(app) {
    const { library, preferences } = app.state, renamed = renameSet(library, nameBox(app).value);
    const drafts = renameDraftSet(preferences.drafts, library.current, renamed.current);
    setLibrary(app, renamed, { preferences: { ...preferences, drafts } });
    nameBox(app).value = '';
    return `Đã đổi tên bộ ${library.current} thành ${renamed.current}.`;
}

// The first click asks to click again.
function deleteCurrentSet(app) {
    const { library, confirming } = app.state;
    if (confirming !== WHOLE_SET) return update(app, { confirming: WHOLE_SET });
    setLibrary(app, removeSet(library));
    return `Đã xóa bộ ${library.current}.`;
}

function removeListed(app, key) {
    if (app.state.confirming !== key) update(app, { confirming: key });
    else changeSet(app, set => removeColor(set, key, app.platform.now()));
}

const COLOR_ACTIONS = {
    lock: (app, key) => changeSet(app, set => lockColor(set, key, colorOf(set, key), app.platform.now())),
    unlock: (app, key) => changeSet(app, set => unlockColor(set, key)),
    remove: removeListed,
    restore: (app, key, color) => changeSet(app, set => setColor(set, key, parseKey(color), app.platform.now()))
};

function onColorClick(app, { target }) {
    const link = target.closest('[data-action]');
    if (link) COLOR_ACTIONS[link.dataset.action](app, link.dataset.key, link.dataset.color);
}

async function saveBackup(app) {
    const set = setInUse(app);
    const name = await whileBusy(app, () => call(app, 'saveBackup', setFileName(set.name), writeSetFile(set.name, pairsOf(set))));
    return name ? `Đã lưu ${name}.` : undefined;
}

async function openBackup(app) {
    const text = await whileBusy(app, () => call(app, 'openBackup'));
    if (text === null) return undefined;
    const file = readSetFile(text);
    if (!file) throw new Error('File này không phải file bù màu.');
    const { set, kept } = addPairs(setInUse(app), file.pairs, app.platform.now());
    setLibrary(app, updateCurrentSet(app.state.library, () => set));
    return `Đã đưa ${file.pairs.length - kept} màu vào bộ này.${kept ? ` ${kept} màu đã khóa nên giữ nguyên.` : ''}`;
}

// Pushes this set's colours to the shared profile on printop and applies what comes back —
// see docs/fabric-color-shared-profile-plan.md (Phase 1) in the repo root.
async function syncWithServer(app) {
    const set = setInUse(app);
    const response = await whileBusy(app, () => sync(app, set.name, syncPayload(set)));
    setLibrary(app, updateCurrentSet(app.state.library, current => applySyncResult(current, response, app.platform.now())));
    return `Đã đồng bộ ${response.entries.length} màu với bộ chung "${set.name}".`;
}

function tokenBox(app) {
    return app.page.getElementById('api-token');
}

// Shows the box for a token, or the saved one's hint; what was typed does not stay behind.
function showTokenBox(app, changingToken) {
    tokenBox(app).value = '';
    update(app, { changingToken, confirming: null });
    if (changingToken) tokenBox(app).focus();
}

function saveToken(app, event) {
    event.preventDefault();
    const apiToken = tokenBox(app).value.trim();
    if (!apiToken) throw new Error('Hãy dán mã truy cập vào ô trên.');
    setPreferences(app, { apiToken });
    showTokenBox(app, false);
    return 'Đã lưu mã truy cập.';
}

// The first click asks to click again: printop never shows a token twice.
function removeToken(app) {
    if (app.state.confirming !== TOKEN) return update(app, { confirming: TOKEN });
    setPreferences(app, { apiToken: null });
    showTokenBox(app, false);
    return 'Đã xóa mã khỏi máy này. Nếu không dùng mã nữa, hãy thu hồi mã trên printop.';
}

async function compensateFile(app) {
    const found = await call(app, 'scanColors', true);
    if (found.compensated) throw new Error(ALREADY_DONE);
    const changes = replacementsFor(found.colors.map(color => parseKey(color.key)), pairsOf(setInUse(app)));
    if (!changes.length) throw new Error('Không có màu nào cần đổi.');
    return replaceMessage(await call(app, 'replaceColors', changes, { wholeFile: true, mark: true, overlayOpacity: 0 }), 0);
}

function compensate(app) {
    setNotice(app, 'whole', 'Đang bù màu…');
    return whileBusy(app, () => compensateFile(app));
}

function bindSets(app) {
    on(app, 'sets', 'change', 'sets', (_, { target }) => { setLibrary(app, selectSet(app.state.library, target.value)); return ''; });
    on(app, 'new-set', 'submit', 'sets', createSet);
    on(app, 'rename-set', 'click', 'sets', renameCurrentSet);
    on(app, 'delete-set', 'click', 'sets', deleteCurrentSet);
    on(app, 'filter', 'input', 'sets', (_, { target }) => update(app, { filter: target.value, confirming: null }));
    on(app, 'colors', 'click', 'sets', onColorClick);
    on(app, 'compensate', 'click', 'whole', compensate);
    on(app, 'save-backup', 'click', 'backup', saveBackup);
    on(app, 'open-backup', 'click', 'backup', openBackup);
    on(app, 'sync-set', 'click', 'backup', syncWithServer);
    on(app, 'token-form', 'submit', 'backup', saveToken);
    on(app, 'change-token', 'click', 'backup', () => showTokenBox(app, true));
    on(app, 'keep-token', 'click', 'backup', () => showTokenBox(app, false));
    on(app, 'remove-token', 'click', 'backup', removeToken);
}

module.exports = { bindSets };
