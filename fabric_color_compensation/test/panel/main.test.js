'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { browserPlatform, HOW_TO_START } = require('../../src/panel/main');
const { CONDITIONS } = require('../../src/panel/app');
const { NAME } = require('../../src/sets/store');
const { NOT_IN_ILLUSTRATOR } = require('../../src/panel/bridge');
const { HOST_FILES } = require('../../src/host/files');
const { makeFakeCep } = require('../helpers/fake_cep');
const { openPanel } = require('../helpers/panel_page');
const { cmyk, readColor, illustrator, path, layer, makeDoc } = require('../helpers/fake_doc');

test('start loads every host file and shows which Illustrator answered', async () => {
    const cep = makeFakeCep(), panel = await openPanel({ cep });
    assert.deepEqual([panel.text('#version'), panel.notice('scan')], ['Đã kết nối Illustrator 27.0', HOW_TO_START]);
    assert.equal(cep.loaded.length, HOST_FILES.length);
});

test('outside Illustrator the panel says so, and the sets still work', async () => {
    const panel = await openPanel({ cep: null });
    assert.equal(panel.notice('scan'), NOT_IN_ILLUSTRATOR);
    await panel.click('#open-common');
    assert.equal(panel.notice('chart'), NOT_IN_ILLUSTRATOR);
});

test('saved sets that cannot be read are reported', async () => {
    assert.equal((await openPanel({ saved: { [NAME]: 'x' } })).notice('sets'), CONDITIONS.lost);
});

test('sets that cannot be opened stop the panel instead of being replaced', async () => {
    const files = { getItem() { throw new Error('Không đọc được file'); }, setItem() { throw new Error('written'); } };
    const panel = await openPanel({ files });
    assert.equal(panel.app, null);
    assert.equal(panel.notice('scan'), 'Không đọc được file. Hãy bấm Tải lại app.');
    await panel.click('#reload');
    assert.equal(panel.reloads.length, 1);
});

test('in Illustrator the sets are in files of the user', () => {
    const window = { cep: { fs: {} }, __adobe_cep__: { getSystemPath: name => (name === 'userData' ? 'file:///C:/Users/B%C3%B9/AppData/Roaming' : '') } };
    assert.equal(browserPlatform(window).files.folder, 'C:/Users/Bù/AppData/Roaming/Bu mau vai');
});

test('browserPlatform takes everything from the window', async () => {
    let reloaded = 0;
    const window = {
        __adobe_cep__: 'cep', localStorage: 'storage', setTimeout: done => done(),
        location: { reload() { reloaded++; } }, fetch() { return this; }
    };
    const platform = browserPlatform(window);
    assert.deepEqual([platform.cep, platform.storage, platform.files, typeof platform.now()], ['cep', 'storage', 'storage', 'number']);
    assert.equal(platform.fetch(), window, 'fetch keeps window as this, not whatever calls it');
    await platform.wait(1);
    platform.reload();
    assert.equal(reloaded, 1);
});

test('browserPlatform outside a browser with fetch', () => {
    const window = { localStorage: 'storage', __adobe_cep__: 'cep' };
    assert.equal(browserPlatform(window).fetch, undefined);
});

test('the whole way: scan a design, type a colour, replace it', async () => {
    const red = path({ fill: cmyk(0, 100, 100, 0) }), doc = makeDoc([layer([red])], { selected: [red] });
    const { app, ...globals } = illustrator(doc);
    const panel = await openPanel({ cep: makeFakeCep({ globals: { ...globals, app: Object.assign(app, { version: '27.0' }) } }) });
    await panel.click('#scan');
    assert.equal(panel.text('.row b'), '0-100-100-0');
    await panel.type('[data-box="0"]', '0-86-56-0');
    await panel.type('[data-box="0"]', '5');
    await panel.type('[data-box="1"]', '86');
    await panel.leave();
    await panel.click('#replace-file');
    assert.equal(panel.notice('design'), 'Đã đổi màu 1 hình. Ctrl+Z để về màu gốc.');
    assert.deepEqual(readColor(red.fillColor), [5, 86, 0, 0]);
});
