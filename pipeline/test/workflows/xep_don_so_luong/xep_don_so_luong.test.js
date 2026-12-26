'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadPdf } = require('../../../src/readers/pdf');
const { readNativeText } = require('../../../src/readers/ai_private');
const { readRapShapes } = require('../../../src/readers/rap');
const { rectPath } = require('../../../src/geometry/path');
const { makePaint, makeShape, makeGroup } = require('../../../src/elements/element');
const { mm } = require('../../../src/domain/units');
const { defaultNester } = require('../../../src/sheets/nest');
const { blockFont } = require('../../helpers/fonts');
const { readStep2Design } = require('../../../src/workflows/xep_don_so_luong/run');
const { countsOf, unpreparedSizes, chosenStyles, checkPartsFit, xepDonSoLuong } = require('../../../src/workflows/xep_don_so_luong/xep_don_so_luong');
const { designBytes, rapBytes, MANIFEST, fakeNest } = require('./fixtures');

const order = (size, quantity = '') => ({ size, quantity });

test('countsOf: pieces per prepared size, in size order, none-ordered sizes left out', () => {
    assert.deepEqual([...countsOf([order('M', '2'), order('S'), order('M', '1'), order('XL', '4'), order('L', '0')], ['S', 'M', 'L'])], [['S', 1], ['M', 3]]);
    assert.throws(() => countsOf([order('XL')], ['S', 'M']), /^Error: Không có đơn hàng nào khớp size đã chuẩn bị \(S, M\)\.$/);
});

test('unpreparedSizes: ordered sizes Step 1 did not prepare, once each', () => {
    assert.deepEqual(unpreparedSizes([order('XL'), order('S'), order('XL'), order('5 KID')], ['S']), ['XL', '5 KID']);
});

test('chosenStyles drops the positions without styles', () => {
    assert.deepEqual(chosenStyles({ SAU: null, TRUOC: 'TIM' }), { TRUOC: 'TIM' });
});

test('checkPartsFit checks each shape once and names a part that cannot fit', () => {
    const big = makeGroup([makeShape(rectPath({ left: 0, bottom: 0, right: mm(1600), top: 10 }), makePaint({ fill: [0, 0, 0, 1] }))]);
    checkPartsFit([]);
    assert.throws(() => checkPartsFit([{ key: 'M_FRONT', element: big, label: 'M_1_FRONT' }, { key: 'M_FRONT', element: big, label: 'M_2_FRONT' }]), /^Error: M_1_FRONT \(160cm/);
});

async function inputs(orders) {
    return {
        design: await readStep2Design(await designBytes()),
        shapes: readRapShapes(readNativeText(await loadPdf(await rapBytes()))),
        font: blockFont().font, rapName: 'R.ai', manifest: MANIFEST, orders
    };
}

test('xepDonSoLuong: the parts per piece, nested, one trimmed page per sheet', async () => {
    const r = await xepDonSoLuong(await inputs([order('M', '2'), order('S'), order('XL')]), {}, fakeNest);
    assert.deepEqual([...r.counts], [['S', 1], ['M', 2]]);
    assert.equal(r.parts.length, 4 * 3);
    assert.deepEqual(r.parts.slice(0, 4).map(p => p.label), ['S_1_FRONT', 'S_1_BACK', 'S_1_LEFT_PANT', 'S_1_RIGHT_PANT']);
    assert.equal(r.layout.sheets, 12);
    assert.deepEqual(r.pages.map(p => p.name).slice(0, 2), ['01', '02']);
    assert.ok(r.pages[0].box.bottom > 0, 'the sheet is trimmed below its part');
    assert.deepEqual(r.skipped, ['XL']);
});

test('xepDonSoLuong with the real nester: every part on one sheet', async () => {
    const r = await xepDonSoLuong(await inputs([order('M', '2')]), { timeLimit: 0.2, threads: 0 }, defaultNester());
    assert.equal(r.layout.sheets, 1);
    assert.equal(r.layout.placements.length, 8);
});

test('xepDonSoLuong prints Step 1\'s order code on the labels', async () => {
    const label = r => r.parts[0].element.children[0].children.at(-1);
    const plain = await xepDonSoLuong(await inputs([order('S')]), {}, fakeNest);
    const coded = await xepDonSoLuong({ ...(await inputs([order('S')])), manifest: { ...MANIFEST, orderCode: 'MLX' } }, {}, fakeNest);
    assert.notDeepEqual(label(coded), label(plain));
});
