'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { NOT_IN_ILLUSTRATOR, HOST_FAILED, loadScript, commandScript, parseReply, loadHost, callHost } = require('../../src/panel/bridge');
const { FOLDER, makeFakeCep } = require('../helpers/fake_cep');

const encode = reply => encodeURIComponent(JSON.stringify(reply));

test('scripts are ASCII, whatever the path or the arguments', () => {
    assert.equal(loadScript('C:/Bù/a.jsx'), '$.evalFile(new File(decodeURIComponent("C%3A%2FB%C3%B9%2Fa.jsx")));"OK"');
    assert.equal(commandScript('scan', ['Đỏ']), 'runCommand(scan,"%5B%22%C4%90%E1%BB%8F%22%5D")');
});

test('parseReply gives the value, or throws the message', () => {
    assert.deepEqual(parseReply(encode({ ok: true, value: [1, 'Đỏ'] })), [1, 'Đỏ']);
    assert.throws(() => parseReply(encode({ ok: false, error: 'File là RGB.' })), { message: 'File là RGB.' });
    for (const raw of ['', undefined, 'EvalScript error.']) assert.throws(() => parseReply(raw), { message: HOST_FAILED });
});

test('loadHost loads the files in order from the panel folder', async () => {
    const cep = makeFakeCep();
    await loadHost(cep, ['b.jsx', 'c/a.jsx']);
    assert.deepEqual(cep.loaded, [`${FOLDER}/host/b.jsx`, `${FOLDER}/host/c/a.jsx`]);
});

test('loadHost names the file that fails, and needs Illustrator', async () => {
    await assert.rejects(loadHost(makeFakeCep({ missing: 'b.jsx' }), ['a.jsx', 'b.jsx']), { message: `${HOST_FAILED} (b.jsx)` });
    await assert.rejects(loadHost(undefined, []), { message: NOT_IN_ILLUSTRATOR });
});

test('callHost runs a command and returns its value', async () => {
    assert.equal((await callHost(makeFakeCep({ version: '29.1' }), 'hostInfo')).version, '29.1');
    await assert.rejects(callHost(makeFakeCep(), 'noSuchCommand'), { message: HOST_FAILED });
});

test('callHost outside Illustrator', async () => {
    await assert.rejects(callHost(undefined, 'hostInfo'), { message: NOT_IN_ILLUSTRATOR });
});
