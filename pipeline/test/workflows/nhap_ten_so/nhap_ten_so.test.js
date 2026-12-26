'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadPdf } = require('../../../src/readers/pdf');
const { readNativeText } = require('../../../src/readers/ai_private');
const { readRapShapes } = require('../../../src/readers/rap');
const { findElements } = require('../../../src/elements/walk');
const { blockFont } = require('../../helpers/fonts');
const { rapBytes, MANIFEST } = require('../xep_don_so_luong/fixtures');
const { readNamedDesign } = require('../../../src/workflows/nhap_ten_so/run');
const { rowsOf, nhapTenSo } = require('../../../src/workflows/nhap_ten_so/nhap_ten_so');
const { designBytes, digitFont, fakeNest } = require('./fixtures');

const row = (size, number = '') => ({ size, number, nameAbove: '', form: '' });

test('rowsOf: the rows of each prepared size, in size order; an error when none is', () => {
    const a = row('M'), b = row('S'), c = row('M');
    assert.deepEqual([...rowsOf([a, b, c, row('XL')], ['S', 'M'])], [['S', [b]], ['M', [a, c]]]);
    assert.throws(() => rowsOf([row('XL')], ['S', 'M']), /^Error: Không có đơn hàng nào khớp size đã chuẩn bị \(S, M\)\.$/);
});

async function inputs(orders) {
    const { design, fields } = await readNamedDesign(await designBytes());
    const digits = digitFont().font;
    return {
        design, fields, fontOf: () => digits,
        shapes: readRapShapes(readNativeText(await loadPdf(await rapBytes()))),
        font: blockFont().font, rapName: 'R.ai', manifest: MANIFEST, orders
    };
}

test('nhapTenSo: one garment per row with its number, laid out, one trimmed page per sheet', async () => {
    const r = await nhapTenSo(await inputs([row('M', '10'), row('S', '7'), row('XL', '9'), row('M', '2')]), {}, fakeNest);
    assert.deepEqual([...r.counts], [['S', 1], ['M', 2]]);
    assert.deepEqual(r.parts.map(p => p.label), [
        'S_1_FRONT', 'S_1_BACK', 'S_1_LEFT_PANT', 'S_1_RIGHT_PANT',
        'M_1_FRONT', 'M_1_BACK', 'M_2_FRONT', 'M_2_BACK', 'M_1_LEFT_PANT', 'M_1_RIGHT_PANT', 'M_2_LEFT_PANT', 'M_2_RIGHT_PANT'
    ]);
    assert.deepEqual(r.parts.map(p => findElements(p.element, el => el.name === 'SO').length), [0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0]);
    assert.equal(r.parts[1].item.order.number, '7');
    assert.equal(r.parts[0].item.numbered, false);
    assert.equal(r.layout.sheets, 12);
    assert.ok(r.pages[0].box.bottom > 0, 'the sheet is trimmed below its part');
    assert.deepEqual(r.skipped, ['XL']);
});

test('nhapTenSo with the in-order layout: the garments down one sheet', async () => {
    const r = await nhapTenSo(await inputs([row('M', '10'), row('S', '7')]), { layout: 'thu-tu' });
    assert.equal(r.layout.sheets, 1);
    assert.equal(r.pages.length, 1);
});
