'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { TARGETS } = require('../../../src/chart/targets');
const { makeColorSet, lockColor, setColor, addPairs, colorOf, isLocked, updatedByOf, chosenKeys } = require('../../../src/sets/color_set');
const { writeSetFile } = require('../../../src/sets/set_file');
const { cmykKey } = require('../../../src/color/cmyk');
const { NO_TOKEN } = require('../../../src/panel/net');
const { setInUse, changeSet, setPreferences } = require('../../../src/panel/app');
const { openPanel } = require('../../helpers/panel_page');
const { fakeFetch } = require('../../helpers/fake_net');

const RED = '0-100-100-0', BLUE = '100-90-0-0';
const REPLACED = { items: 3, failed: 0, leftovers: 0, notCmyk: 0, unread: 0, overlays: { covered: 0, failed: 0, skipped: 0 } };

async function openSets({ set, ...options } = {}) {
    const panel = await openPanel(options);
    if (set) changeSet(panel.app, old => ({ ...set, name: old.name }));
    await panel.click('[data-tab=sets]');
    return { ...panel, set: () => setInUse(panel.app), options: () => Array.from(panel.find('#sets').options, o => o.value) };
}
const twoColors = () => setColor(setColor(makeColorSet('x'), RED, [0, 80, 80, 0], 1), BLUE, [90, 80, 0, 0], 2);
const submitName = async (p, name) => { p.find('#set-name').value = name; await p.send('#new-set', 'submit'); };

const submitToken = async (p, token) => { p.find('#api-token').value = token; await p.send('#token-form', 'submit'); };
const tokenParts = p => ['#saved-token', '#token-form', '#keep-token'].filter(id => !p.find(id).hidden);

test('create, choose, rename', async () => {
    const p = await openSets();
    await submitName(p, 'Thun');
    assert.deepEqual([p.options(), p.find('#sets').value, p.find('#set-name').value, p.notice('sets')], [['Mặc định', 'Thun'], 'Thun', '', 'Đã tạo bộ Thun.']);
    await submitName(p, 'thun');
    assert.equal(p.notice('sets'), 'Đã có bộ màu tên này.');
    await p.change('#sets', 'Mặc định');
    assert.deepEqual([p.set().name, p.notice('sets')], ['Mặc định', '']);
    setPreferences(p.app, { drafts: { [RED]: { color: [1, 1, 1, 1], time: 1, set: 'Mặc định' } } });
    p.find('#set-name').value = 'Lụa';
    await p.click('#rename-set');
    assert.deepEqual([p.options(), p.notice('sets'), p.app.state.preferences.drafts[RED].set], [['Lụa', 'Thun'], 'Đã đổi tên bộ Mặc định thành Lụa.', 'Lụa']);
});

test('deleting a set asks first; the last one stays', async () => {
    const p = await openSets();
    assert.equal(p.find('#delete-set').disabled, true);
    await submitName(p, 'Thun');
    await p.click('#delete-set');
    assert.equal(p.text('#delete-set'), 'Bấm lần nữa để xóa "Thun" (0 màu)');
    await p.type('#filter', '');
    assert.equal(p.text('#delete-set'), 'Xóa bộ này');
    await p.click('#delete-set');
    await p.click('#delete-set');
    assert.deepEqual([p.options(), p.notice('sets')], [['Mặc định'], 'Đã xóa bộ Thun.']);
});

test('the colours of a set: newest first, found by number or as locked', async () => {
    const p = await openSets({ set: lockColor(twoColors(), RED, [0, 80, 80, 0], 1) });
    const rows = () => Array.from(p.page.querySelectorAll('#colors .row'), r => r.textContent.split(' ')[0]);
    assert.deepEqual([rows(), p.text('#count')], [[BLUE, RED], 'Màu trong bộ (2, 1 đã khóa)']);
    await p.type('#filter', 'khóa');
    assert.deepEqual(rows(), [RED]);
    await p.type('#filter', '777');
    assert.equal(p.text('#colors'), 'Không tìm thấy.');
});

test('lock, unlock, remove and restore a colour', async () => {
    const p = await openSets({ set: setColor(setColor(makeColorSet('x'), RED, [0, 80, 80, 0], 1), RED, [0, 70, 70, 0], 2) });
    const act = action => p.click(`#colors [data-action=${action}]`);
    await p.click('#colors');
    await act('restore');
    assert.deepEqual(colorOf(p.set(), RED), [0, 80, 80, 0]);
    await act('lock');
    assert.equal(isLocked(p.set(), RED), true);
    await act('unlock');
    await act('remove');
    assert.equal(p.text('#colors [data-action=remove]'), 'Bấm lần nữa để xóa');
    await act('remove');
    assert.deepEqual(chosenKeys(p.set()), []);
    assert.match(p.text('#colors'), /^Chưa có màu nào/);
});

test('backups: saved, cancelled, opened, and not one', async () => {
    let text = null, name = null;
    const p = await openSets({ set: lockColor(twoColors(), RED, [0, 80, 80, 0], 1), answers: { saveBackup: suggested => name && suggested, openBackup: () => text } });
    await p.click('#save-backup');
    await p.click('#open-backup');
    assert.equal(p.notice('backup'), '');
    name = 'x';
    await p.click('#save-backup');
    assert.equal(p.notice('backup'), 'Đã lưu Bu mau Mặc định.txt.');
    text = 'x';
    await p.click('#open-backup');
    assert.equal(p.notice('backup'), 'File này không phải file bù màu.');
    text = writeSetFile('Khác', [[[0, 100, 100, 0], [1, 1, 1, 1]], [[100, 90, 0, 0], [2, 2, 2, 2]]]);
    await p.click('#open-backup');
    assert.equal(p.notice('backup'), 'Đã đưa 1 màu vào bộ này. 1 màu đã khóa nên giữ nguyên.');
    assert.deepEqual([colorOf(p.set(), BLUE), colorOf(p.set(), RED)], [[2, 2, 2, 2], [0, 80, 80, 0]]);
    text = writeSetFile('Khác', [[[1, 1, 1, 1], [2, 2, 2, 2]]]);
    await p.click('#open-backup');
    assert.equal(p.notice('backup'), 'Đã đưa 1 màu vào bộ này.');
});

test('a saved access token is never on the page, only its last four characters', async () => {
    const p = await openSets(), token = () => p.app.state.preferences.apiToken;
    const isOnPage = text => p.page.documentElement.outerHTML.includes(text) || Array.from(p.page.querySelectorAll('input'), i => i.value).some(v => v.includes(text));
    assert.deepEqual(tokenParts(p), ['#token-form']);
    await submitToken(p, '   ');
    assert.deepEqual([p.notice('backup'), token()], ['Hãy dán mã truy cập vào ô trên.', null]);
    await submitToken(p, '  pat_secret3f9a  ');
    assert.deepEqual([p.notice('backup'), token()], ['Đã lưu mã truy cập.', 'pat_secret3f9a']);
    assert.deepEqual([tokenParts(p), p.text('#token-hint'), isOnPage('secret')], [['#saved-token'], 'Đã lưu mã truy cập ••••3f9a', false]);

    const reopened = await openSets({ stored: p.storage.stored });
    assert.deepEqual([tokenParts(reopened), reopened.text('#token-hint'), reopened.find('#api-token').value], [['#saved-token'], 'Đã lưu mã truy cập ••••3f9a', '']);
});

test('changing the access token keeps the old one until another is saved', async () => {
    const p = await openSets(), token = () => p.app.state.preferences.apiToken;
    await submitToken(p, 'pat_old1');
    await p.click('#change-token');
    assert.deepEqual([tokenParts(p), p.find('#api-token').value, p.page.activeElement.id], [['#token-form', '#keep-token'], '', 'api-token']);
    p.find('#api-token').value = 'pat_typed';
    await p.click('#keep-token');
    assert.deepEqual([tokenParts(p), p.find('#api-token').value, token()], [['#saved-token'], '', 'pat_old1']);
    await p.click('#change-token');
    await submitToken(p, 'pat_new2');
    assert.deepEqual([tokenParts(p), p.text('#token-hint'), token()], [['#saved-token'], 'Đã lưu mã truy cập ••••new2', 'pat_new2']);
});

test('removing the access token takes two clicks', async () => {
    const p = await openSets();
    await submitToken(p, 'pat_abc');
    await p.click('#remove-token');
    assert.deepEqual([p.text('#remove-token'), p.app.state.preferences.apiToken], ['Bấm lần nữa để xóa mã', 'pat_abc']);
    await p.click('#remove-token');
    assert.deepEqual([tokenParts(p), p.text('#remove-token'), p.app.state.preferences.apiToken], [['#token-form'], 'Xóa mã', null]);
    assert.match(p.notice('backup'), /^Đã xóa mã khỏi máy này/);
});

test('syncing with the shared profile: refuses without a token, then pushes and merges', async () => {
    const path = `/api/shared_color_sets/${encodeURIComponent('Mặc định')}/sync`;
    const response = { entries: [
        { design_key: RED, fabric_key: '1-1-1-1', locked: true, updated_by: 'Lan' },
        { design_key: BLUE, fabric_key: '90-80-0-0', locked: false, updated_by: null }
    ] };
    const { fetchFn, calls } = fakeFetch({ [`POST ${path}`]: { status: 200, body: response } });
    const p = await openSets({ set: twoColors(), fetch: fetchFn });

    await p.click('#sync-set');
    assert.deepEqual([p.notice('backup'), calls], [NO_TOKEN, []]);

    await submitToken(p, 'pat_abc');
    await p.click('#sync-set');

    assert.equal(p.notice('backup'), 'Đã đồng bộ 2 màu với bộ chung "Mặc định".');
    assert.deepEqual([colorOf(p.set(), RED), isLocked(p.set(), RED), updatedByOf(p.set(), RED)], [[1, 1, 1, 1], true, 'Lan']);
    assert.equal(updatedByOf(p.set(), BLUE), null);
    assert.deepEqual(JSON.parse(calls[0].options.body).entries.map(e => e.design_key).sort(), [BLUE, RED].sort());
});

const matched = () => addPairs(makeColorSet('x'), TARGETS.slice(0, 12).map(t => [t.cmyk, t.cmyk.map(v => Math.round(v * 0.9))]), 1).set;

test('compensating a whole file replaces every colour and marks the file', async () => {
    const key = cmykKey(TARGETS[0].cmyk), scan = { compensated: false, colors: [{ key, items: 1 }] };
    const p = await openSets({ set: matched(), answers: { scanColors: () => scan, replaceColors: REPLACED } });
    assert.equal(p.text('#readiness'), 'Đã so 12 màu, dùng được.');
    await p.click('#compensate');
    assert.equal(p.notice('whole'), 'Đã đổi màu 3 hình. Ctrl+Z để về màu gốc.');
    assert.deepEqual(p.calls.at(-1), ['replaceColors', [{ from: TARGETS[0].cmyk, to: colorOf(p.set(), key) }], { wholeFile: true, mark: true, overlayOpacity: 0 }]);
    scan.colors = [{ key: '0-0-0-0', items: 1 }];
    await p.click('#compensate');
    assert.equal(p.notice('whole'), 'Không có màu nào cần đổi.');
    scan.compensated = true;
    await p.click('#compensate');
    assert.match(p.notice('whole'), /^File này đã bù màu rồi/);
});

test('every change is saved at once, and the tab says where', async () => {
    const p = await openSets();
    assert.equal(p.text('#folder'), 'App tự lưu các bộ màu trong thư mục C:/Data/Bu mau vai');
    await submitName(p, 'Thun');
    assert.equal(JSON.parse(p.files.stored['bo-mau']).current, 'Thun');
    p.files.stored['bo-mau'] = 'đổi ở nơi khác';
    await submitName(p, 'Lụa');
    assert.match(p.notice('sets'), /^Bộ màu vừa được đổi/);
    assert.deepEqual(p.options(), ['Mặc định', 'Thun']);
});

test('without files, nothing is said about a folder', async () => {
    const { fakeStorage } = require('../../helpers/panel_page');
    assert.equal((await openSets({ files: fakeStorage() })).text('#folder'), '');
});

test('too few colours: no whole-file compensation', async () => {
    const p = await openSets();
    assert.equal(p.find('#compensate').disabled, true);
    assert.match(p.text('#readiness'), /^Cần so ít nhất 12 màu/);
});

test('matching the common colours one after another', async () => {
    const p = await openSets(), first = cmykKey(TARGETS[0].cmyk), title = () => p.text('#target-name').split('.')[0];
    await p.type('#code', 'không có');
    await p.send('#match', 'submit');
    assert.equal(p.notice('common'), 'Không có mã này trên bảng màu.');
    await p.type('#code', '1-2-3-4');
    assert.match(p.text('#code-message'), /^Sẽ in 1-2-3-4/);
    await p.send('#match', 'submit');
    assert.deepEqual([colorOf(p.set(), first), title(), p.notice('common'), p.page.activeElement.id], [[1, 2, 3, 4], '2', '', 'code']);
    await p.click('#same');
    await p.click('#next');
    await p.click('#previous');
    assert.deepEqual([title(), p.text('#progress')], ['3', 'Đã so 2 / 24 màu']);
    await p.click('#targets');
    await p.click('#targets button');
    assert.deepEqual([title(), p.find('#code').value], ['1', '1-2-3-4']);
    await p.click('#remove-match');
    assert.deepEqual([colorOf(p.set(), first), p.find('#code').value, p.find('#remove-match').disabled], [null, '', true]);
    await p.change('#target-count', '48');
    assert.equal(p.page.querySelectorAll('#targets button').length, 48);
});
