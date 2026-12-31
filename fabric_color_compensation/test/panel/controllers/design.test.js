'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPanel } = require('../../helpers/panel_page');
const { setInUse } = require('../../../src/panel/app');
const { colorOf, isLocked } = require('../../../src/sets/color_set');

const RED = '0-100-100-0', BLUE = '100-90-0-0';
const SCAN = { compensated: false, colors: [{ key: RED, items: 2 }, { key: BLUE, items: 1 }], leftovers: 0, covered: 0, notCmyk: 0, unread: 0 };
const REPLACED = { items: 3, failed: 0, leftovers: 0, notCmyk: 0, unread: 0, overlays: { covered: 0, failed: 0, skipped: 0 } };

async function scanned(answers) {
    const panel = await openPanel({ answers: { scanColors: SCAN, replaceColors: REPLACED, ...answers } });
    await panel.click('#scan');
    const row = i => panel.page.querySelectorAll('.row')[i], box = (i, n) => row(i).querySelectorAll('input')[n];
    return {
        ...panel, row, box, values: i => Array.from(row(i).querySelectorAll('input'), b => b.value).join('-'),
        link: (i, action) => row(i).querySelector(`[data-action=${action}]`), status: i => row(i).querySelector('.status').textContent,
        fill: async (i, values) => { for (const [n, v] of values.entries()) await panel.type(box(i, n), v); },
        chosen: key => colorOf(setInUse(panel.app), key)
    };
}
const NEW = ['0', '86', '56', '0'];

test('scan lists the colours and goes to the first box', async () => {
    const p = await scanned();
    assert.deepEqual([p.notice('scan'), p.page.activeElement === p.box(0, 0), p.status(0)], ['Có 2 màu trong vùng chọn.', true, '2 hình']);
    assert.deepEqual([p.find('#replace-file').disabled, p.text('#save'), p.find('#clear').hidden], [true, 'Lưu màu', true]);
});

test('scan shows what went wrong, or that there is nothing', async () => {
    const p = await scanned({ scanColors: () => { throw new Error('Hãy chọn thiết kế.'); } });
    assert.deepEqual([p.notice('scan'), p.find('#design-controls').hidden], ['Hãy chọn thiết kế.', true]);
    assert.equal((await scanned({ scanColors: { ...SCAN, colors: [] } })).notice('scan'), 'Có 0 màu trong vùng chọn.');
});

test('typing a colour: says what changes, and a new scan still has it', async () => {
    const p = await scanned();
    await p.fill(0, NEW);
    assert.match(p.status(0), /^Đổi: M .14, Y .44$/);
    assert.equal(p.text('#summary'), 'Sẽ đổi 1 / 2 màu. Để trống thì giữ nguyên. Bù màu lần này không lưu.');
    await p.click('#scan');
    assert.equal(p.values(0), '0-86-56-0');
    await p.fill(0, ['0', '100', '100', '0']);
    assert.equal(p.status(0), 'Giữ nguyên');
});

test('leaving a row completes it with zeros, but not within the row', async () => {
    const p = await scanned();
    await p.type(p.box(0, 1), '50');
    p.box(0, 2).focus();
    assert.equal(p.values(0), '-50--');
    assert.equal(p.text('#summary'), 'Có màu chưa nhập đủ 4 ô C M Y K.');
    await p.leave();
    assert.equal(p.values(0), '0-50-0-0');
});

test('a wrong number is marked, and stays', async () => {
    const p = await scanned();
    await p.type(p.box(0, 1), '500');
    await p.leave();
    assert.deepEqual([p.status(0), p.row(0).classList.contains('problem'), p.values(0)], ['Mỗi ô từ 0 đến 100.', true, '-500--']);
});

test('a code fills the four boxes; an unknown one is marked once left', async () => {
    const p = await scanned();
    await p.type(p.box(0, 2), 'P0036');
    assert.equal(p.status(0), '2 hình');
    await p.leave();
    assert.match(p.values(0), /^\d+-\d+-\d+-\d+$/);
    await p.type(p.box(1, 0), 'XYZW');
    await p.leave();
    assert.equal(p.status(1), 'Không có mã này trên bảng.');
});

test('a code that several colours have opens the palette on it', async () => {
    const { PALETTE } = require('../../../src/chart/palette'), { findCells, distinctCells } = require('../../../src/chart/lookup');
    const { name } = PALETTE.flatMap(c => c.cells).find(c => /^[A-Z]/.test(c.name) && distinctCells(findCells(c.name)).length > 1);
    const p = await scanned();
    await p.type(p.box(0, 0), name);
    await p.leave();
    assert.deepEqual([p.find('#palette').hidden, p.find('#search').value, p.app.state.wanted, p.app.state.rows[0].boxes[0]], [false, name, 0, '']);
});

test('Enter goes to the next row, and out of the last', async () => {
    const p = await scanned(), key = (el, name) => { const e = new p.window.KeyboardEvent('keydown', { key: name, bubbles: true }); el.dispatchEvent(e); };
    key(p.box(0, 2), 'a');
    key(p.box(0, 2), 'Enter');
    assert.equal(p.page.activeElement, p.box(1, 0));
    key(p.box(1, 0), 'Enter');
    assert.equal(p.page.activeElement, p.page.body);
    key(p.link(0, 'palette'), 'Enter');
    p.link(0, 'palette').focus();
    p.link(0, 'palette').blur();
});

test('save keeps the new colours in the set', async () => {
    const p = await scanned();
    await p.fill(0, NEW);
    assert.equal(p.text('#save'), 'Lưu 1 màu');
    await p.click('#save');
    assert.equal(p.notice('design'), 'Đã lưu 1 màu vào bộ Mặc định. File thiết kế chưa đổi.');
    assert.deepEqual([p.chosen(RED), p.app.state.preferences.drafts], [[0, 86, 56, 0], {}]);
    assert.match(p.row(0).querySelector('.actions').textContent, /^Chọn 31\/12 09:05\./);
    await p.fill(0, ['1']);
    assert.match(p.row(0).querySelector('.actions').textContent, /^Chưa lưu\./);
});

test('lock, leave out, use after all, unlock', async () => {
    const p = await scanned();
    await p.fill(0, NEW);
    await p.click(p.link(0, 'lock'));
    assert.deepEqual([isLocked(setInUse(p.app), RED), p.box(0, 0).readOnly, p.row(0).querySelector('.pen').hidden], [true, true, true]);
    await p.click(p.link(0, 'skip'));
    assert.deepEqual([p.values(0), p.text('[data-action=skip]')], ['---', 'Dùng màu đã khóa']);
    await p.click(p.link(0, 'skip'));
    assert.equal(p.values(0), '0-86-56-0');
    p.app.state.rows[0].boxes = ['', '', '', ''];
    await p.click(p.link(0, 'unlock'));
    assert.equal(isLocked(setInUse(p.app), RED), false);
});

test('a locked row does not take a colour from the palette', async () => {
    const { setRowColor } = require('../../../src/panel/controllers/rows'), p = await scanned();
    await p.fill(0, NEW);
    await p.click(p.link(0, 'lock'));
    setRowColor(p.app, 0, [1, 1, 1, 1]);
    assert.equal(p.values(0), '0-86-56-0');
});

test('replace sends the changes and shows the new colours without scanning again', async () => {
    const p = await scanned();
    await p.fill(0, NEW);
    await p.click('#replace-selection');
    assert.deepEqual(p.calls.at(-1), ['replaceColors', [{ from: [0, 100, 100, 0], to: [0, 86, 56, 0] }], { wholeFile: false, mark: false, overlayOpacity: 60 }]);
    assert.deepEqual([p.text('.row b'), p.notice('design'), p.chosen(RED)], ['0-86-56-0', 'Đã đổi màu 3 hình. Ctrl+Z để về màu gốc.', null]);
    assert.match(p.notice('scan'), /^Đây là màu sau khi bù/);
    assert.equal(p.row(0).querySelector('.actions').textContent, '');
});

test('replace saves the colours when the user wants that; afterwards they are offered, not filled in', async () => {
    const p = await scanned({ scanColors: { ...SCAN, compensated: true } });
    await p.change('#save-on-replace', true);
    await p.fill(0, NEW);
    await p.click('#replace-file');
    assert.deepEqual(p.chosen(RED), [0, 86, 56, 0]);
    assert.match(p.notice('design'), / Đã lưu màu\.$/);
    await p.click('#scan');
    assert.match(p.status(0), /^Có thể đã bù rồi\./);
    await p.click(p.link(0, 'earlier'));
    assert.equal(p.values(0), '0-86-56-0');
});

test('when only saving the colours fails, the user knows the design was changed', async () => {
    const p = await scanned();
    await p.change('#save-on-replace', true);
    await p.fill(0, NEW);
    p.files.setItem('bo-mau', 'đổi ở nơi khác');
    await p.click('#replace-file');
    assert.match(p.notice('design'), /^Đã đổi màu 3 hình\..* CHƯA lưu màu vào bộ: Bộ màu vừa được đổi/);
    assert.deepEqual([p.text('.row b'), p.chosen(RED)], ['0-86-56-0', null]);
});

test('when replacing fails, the rows stay and the panel works again', async () => {
    const p = await scanned({ replaceColors: () => { throw new Error('Lỗi.'); } });
    await p.fill(0, NEW);
    await p.click('#replace-file');
    assert.deepEqual([p.notice('design'), p.values(0), p.find('#replace-file').disabled], ['Lỗi.', '0-86-56-0', false]);
});

test('clear empties every row and forgets what was typed', async () => {
    const p = await scanned();
    await p.fill(0, NEW);
    await p.click('#clear');
    assert.deepEqual([p.values(0), p.app.state.preferences.drafts], ['---', {}]);
    await p.type(p.box(0, 0), '');
    assert.equal(p.values(0), '---');
});

test('overlays: offered for leftovers, with their opacity', async () => {
    const p = await scanned({ scanColors: { ...SCAN, leftovers: 4 } });
    assert.match(p.text('#overlay-label'), /lên 4 chi tiết/);
    await p.change('#opacity', '45');
    assert.equal(p.find('#opacity').value, '45');
    await p.change('#overlay', false);
    assert.equal(p.find('#replace-file').disabled, true);
    await p.fill(0, NEW);
    await p.click('#replace-file');
    assert.deepEqual([p.calls.at(-1)[2].overlayOpacity, p.app.state.leftovers], [0, 4]);
    await p.change('#overlay', true);
    await p.click('#replace-file');
    assert.deepEqual([p.calls.at(-1)[2].overlayOpacity, p.app.state.leftovers, p.find('#overlay-options').hidden], [45, 0, true]);
});

test('while Illustrator works, nothing else starts', async () => {
    let finish;
    const p = await openPanel(), { evalScript } = p.app.platform.cep;
    p.app.platform.cep.evalScript = (script, done) => { finish = () => evalScript(script, done); };
    await p.click('#open-common');
    assert.equal(p.page.body.classList.contains('busy'), true);
    await p.change('#overlay', false);
    assert.equal(p.find('#overlay').checked, true);
    finish();
});

test('the set bar opens the sets', async () => {
    const p = await scanned();
    await p.click('#set-bar');
    assert.equal(p.find('#design').hidden, false);
    await p.click('#set-bar [data-action]');
    assert.equal(p.find('#sets-tab').hidden, false);
});

const waiting = { state: 'waiting' };

test('picking: waits, then fills in the row', async () => {
    const polls = [waiting, { state: 'none', message: 'chỗ khác' }, { state: 'picked', cmyk: [1, 2, 3, 4] }], summaries = [];
    const p = await scanned({ pollPicking: () => { summaries.push(p.text('#summary')); return polls.shift(); } });
    await p.click(p.row(1).querySelector('.pen'));
    assert.equal(p.values(1), '1-2-3-4');
    assert.match(summaries[0], /^Đang hút màu/);
    assert.deepEqual([p.calls.at(-1)[0], p.app.state.picking], ['stopPicking', null]);
});

test('picking stops by itself, on an error, and after two minutes', async () => {
    for (const [answer, note] of [[{ state: 'stopped', message: 'file khác' }, 'file khác'], [waiting, 'Đã dừng hút màu.'], [() => { throw new Error('hỏng'); }, 'hỏng']]) {
        const p = await scanned({ pollPicking: answer });
        await p.click('.pen');
        assert.deepEqual([p.text('#summary'), p.calls.at(-1)[0]], [note, 'stopPicking']);
    }
});

test('picking that cannot start says why', async () => {
    const p = await scanned({ startPicking: () => { throw new Error('không bật được'); } });
    await p.click('.pen');
    assert.deepEqual([p.notice('design'), p.app.state.picking], ['không bật được', null]);
});

// A panel whose picking waits until tick().
async function picking() {
    const p = await scanned({ pollPicking: waiting }), waits = [];
    p.app.platform.wait = () => new Promise(resolve => { waits.push(resolve); });
    await p.click('.pen');
    return { ...p, tick: async () => { waits.shift()(); await new Promise(setImmediate); } };
}

test('the pen stops it, another pen moves it, and a scan ends it', async () => {
    const p = await picking(), pens = p.page.querySelectorAll('.pen');
    assert.equal(pens[0].classList.contains('on'), true);
    await p.click(pens[1]);
    await p.tick();
    assert.equal(p.app.state.picking.row, 1);
    await p.click(pens[1]);
    assert.equal(p.app.state.picking, null);
    await p.click(pens[0]);
    await p.click('#scan');
    assert.equal(p.app.state.picking, null);
    await p.click(p.row(0));
});
