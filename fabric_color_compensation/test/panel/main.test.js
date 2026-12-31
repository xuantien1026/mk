'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { start } = require('../../src/panel/main');
const { NOT_IN_ILLUSTRATOR } = require('../../src/panel/bridge');
const { HOST_FILES } = require('../../src/host/files');
const { makeFakeCep } = require('../helpers/fake_cep');

async function statusAfterStart(cep) {
    const status = { textContent: '' };
    await start({ getElementById: id => (id === 'status' ? status : null) }, cep);
    return status.textContent;
}

test('start loads every host file and shows which Illustrator answered', async () => {
    const cep = makeFakeCep();
    assert.equal(await statusAfterStart(cep), 'Đã kết nối Illustrator 27.0');
    assert.equal(cep.loaded.length, HOST_FILES.length);
});

test('start shows what went wrong', async () => {
    assert.equal(await statusAfterStart(undefined), NOT_IN_ILLUSTRATOR);
});
