'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPanel } = require('../../helpers/panel_page');

const SCAN = { compensated: false, colors: [{ key: '0-100-100-0', items: 2 }], leftovers: 0, covered: 0, notCmyk: 0, unread: 0 };

async function open() {
    const panel = await openPanel({ answers: { scanColors: SCAN, openChart: (folder, name) => ({ pages: name.startsWith('PANTONE') ? 14 : 1 }) } });
    await panel.click('#scan');
    return panel;
}

test('families: one, and all again', async () => {
    const p = await open();
    await p.click('[data-tab=palette]');
    await p.click('#families [data-family="2"]');
    assert.equal(p.find('#families [data-family="2"]').getAttribute('aria-pressed'), 'true');
    await p.click('#families [data-family="-1"]');
    await p.click('#grid [data-family="3"]');
    assert.equal(p.app.state.palette.family, 3);
    await p.click('#grid');
});

test('search, select a cell, and see it with its neighbours', async () => {
    const p = await open();
    await p.click('[data-tab=palette]');
    assert.equal(p.find('#selected').hidden, true);
    await p.type('#search', 'P0036');
    await p.click('[data-cell="0"]');
    assert.equal(p.text('#selected b'), 'P0036');
    assert.deepEqual([p.find('#use').hidden, p.find('#selected-color [data-color=P0036]').className], [true, 'on']);
    await p.type('#search', 'DDTR3');
    await p.click('[data-cell="0"]');
    assert.match(p.text('#selected b'), / DDTR3$/);
    await p.send('#selected-color .colors button', 'dblclick');
    assert.equal(p.find('#palette').hidden, false, 'no row wants it');
});

test('choosing for a row: by the button or a double click, or not after all', async () => {
    const p = await open(), values = () => Array.from(p.page.querySelectorAll('.row input'), b => b.value).join('-');
    await p.click('[data-action=palette]');
    assert.match(p.text('#wanted'), /^Chọn màu vải cho 0-100-100-0/);
    await p.click('#wanted');
    await p.click('#wanted [data-action]');
    assert.deepEqual([p.app.state.wanted, p.find('#design').hidden], [null, false]);
    await p.click('[data-action=palette]');
    await p.send('#grid .colors', 'dblclick');
    await p.click('#grid [data-color]');
    await p.send('#grid', 'dblclick');
    await p.click('#use');
    const { cmyk } = p.app.state.selected;
    assert.deepEqual([values(), p.page.activeElement.dataset.box], [cmyk.join('-'), '0']);
});

test('the printable charts open in Illustrator', async () => {
    const p = await open();
    await p.click('#open-pantone');
    await p.click('#open-common');
    assert.deepEqual([p.notice('palette'), p.notice('chart')], ['Đã mở bảng màu, 14 trang. File nằm trên Desktop.', 'Đã mở bảng màu. File nằm trên Desktop.']);
    assert.deepEqual(p.calls.at(-1), ['openChart', 'file:///C:/panel/charts', 'Mau chuan 48 mau.pdf']);
});

test('tabs, and starting again', async () => {
    const p = await open();
    await p.click('#tabs');
    await p.click('#reload');
    assert.deepEqual([p.find('#design').hidden, p.reloads.length], [false, 1]);
});
